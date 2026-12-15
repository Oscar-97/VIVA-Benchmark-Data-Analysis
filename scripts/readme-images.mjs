// Makes the images of the README: screenshots of the application, in the light and in the dark theme, and the
// dark variant of the banner. The light banner is the one that was drawn by hand, Docs/Images/VIVA_BANNER.png.
//
// The pages are opened from the file system, with the benchmark files of Tests/TestData, and Dist/ as it is
// committed, so run `npm run build` first when the source has changed.
//
// Usage: node scripts/readme-images.mjs [--out <folder>] [--only banner|screenshots] [--themes light,dark]
// Without --themes, the screenshots are made in both themes and the banner in the dark one.

// The callbacks of page.evaluate and page.waitForFunction run in the browser, not in Node.
/* global document, window, requestAnimationFrame */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const THEMES = ["light", "dark"];

/**
 * The size of the window. The navigation bar of the application is expanded from 1470 pixels.
 */
const VIEWPORT = { width: 1500, height: 880 };

const TRACES = ["shotALL.trc", "scipALL.trc", "pavitoALL.trc"].map((name) =>
  path.join(ROOT, "Tests", "TestData", name),
);

function ReadOptions(argv) {
  const options = { out: ".github/images", only: null, themes: null };
  for (let index = 0; index < argv.length; index += 2) {
    const [name, value] = [argv[index], argv[index + 1]];
    if (name === "--out" && value) options.out = value;
    else if (name === "--only" && ["banner", "screenshots"].includes(value))
      options.only = value;
    else if (name === "--themes" && value)
      options.themes = value
        .split(",")
        .filter((theme) => THEMES.includes(theme));
    else throw new Error(`Unknown or incomplete option: ${name ?? ""}`);
  }
  if (options.themes?.length === 0) throw new Error("No theme to make.");
  return options;
}

/**
 * Lets the browser draw a few frames, so a transition or an animation can move on.
 */
async function NextFrames(page, count = 6) {
  await page.evaluate(async (frames) => {
    for (let index = 0; index < frames; index++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }, count);
}

/**
 * Selects the files and imports them, when the application has read them.
 */
async function ImportTraces(page) {
  await page.setInputFiles('input[type="file"]', TRACES);
  await page.waitForFunction(
    () => !document.querySelector("#importDataButton")?.disabled,
  );
  // The button is enabled before the files are read. Reading them here as well lets the browser finish first.
  await page.evaluate(async () => {
    const input = document.querySelector('input[type="file"]');
    await Promise.all([...(input.files ?? [])].map((file) => file.text()));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  await page.locator("#importDataButton").click();
  await page.waitForFunction(() =>
    document
      .querySelector("#alertNotification")
      ?.textContent?.includes("Benchmarks loaded"),
  );
}

async function ShowTable(page) {
  const button = page.locator("#viewTableButton");
  if (await button.isEnabled()) {
    // The application can show the table, and disable the button, just after this check.
    await button.click({ timeout: 2000 }).catch(() => undefined);
  }
  await page
    .locator("#dataTableGenerated_wrapper")
    .waitFor({ state: "visible", timeout: 60_000 });
}

/**
 * Draws the chart and waits until its animation is over: the canvas is the same in two readings.
 */
async function ShowChart(page) {
  await page.locator("#viewPlotsButton").click();
  let previous = "";
  for (let attempt = 0; attempt < 100; attempt++) {
    const current = await page.evaluate(() => {
      const canvas = document.getElementById("myChart");
      const context = canvas.getContext("2d");
      if (!context || canvas.width === 0) return "";
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      const drawn = data.some((value, index) => index % 4 === 3 && value > 0);
      return drawn ? canvas.toDataURL() : "";
    });
    if (current !== "" && current === previous) return;
    previous = current;
    await NextFrames(page);
  }
  throw new Error("The chart was not drawn, or it kept changing.");
}

async function ShowComparison(page) {
  await page.locator("#scip").check();
  await page.locator("#shot").check();
  await page.locator("#compareSolversButton").click();
  await page.locator("#comparisonTable").waitFor({ state: "visible" });
}

/**
 * The space below the element a screenshot is cropped to, in pixels.
 */
const CROP_MARGIN = 24;

/**
 * The part of the page from the top to just below the element, which can be taller than the window: the chart of
 * the page is 616 pixels high and starts at 382, so the window of 880 pixels cuts off its axis.
 */
async function ClipBelow(page, selector) {
  const height = await page.locator(selector).evaluate((element, margin) => {
    const bottom = element.getBoundingClientRect().bottom + window.scrollY;
    return Math.min(
      Math.ceil(bottom + margin),
      document.documentElement.scrollHeight,
    );
  }, CROP_MARGIN);
  return { x: 0, y: 0, width: VIEWPORT.width, height };
}

/**
 * The screenshots, in the order in which the README shows them. A screenshot is cropped to just below the element
 * `cropTo`, and has the size of the window without it.
 */
const SCREENSHOTS = [
  {
    name: "performance-profile",
    page: "Src/Pages/performance_profile.html",
    show: ShowChart,
    cropTo: "#myChart",
  },
  { name: "table", page: "report.html", show: ShowTable },
  {
    name: "solver-time",
    page: "Src/Pages/solver_time_all.html",
    show: ShowChart,
    cropTo: "#myChart",
  },
  {
    name: "termination-status",
    page: "Src/Pages/termination_status.html",
    show: ShowChart,
    cropTo: "#myChart",
  },
  {
    name: "compare-solvers",
    page: "Src/Pages/compare_solvers.html",
    show: ShowComparison,
    cropTo: "#comparisonTable",
  },
];

async function MakeScreenshots(browser, themes, out) {
  for (const theme of themes) {
    // The application takes its theme from the system, when no theme is chosen.
    const context = await browser.newContext({
      colorScheme: theme,
      viewport: VIEWPORT,
    });
    for (const shot of SCREENSHOTS) {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(pathToFileURL(path.join(ROOT, shot.page)).href);
      await ImportTraces(page);
      await shot.show(page);
      if (errors.length > 0) {
        throw new Error(`${shot.page} threw: ${errors.join("; ")}`);
      }
      const file = path.join(out, `${shot.name}-${theme}.png`);
      const clip = shot.cropTo ? await ClipBelow(page, shot.cropTo) : undefined;
      await page.screenshot({
        path: file,
        animations: "disabled",
        fullPage: clip !== undefined,
        clip,
      });
      console.log(`Wrote ${path.relative(ROOT, file)}`);
      await page.close();
    }
    await context.close();
  }
}

/**
 * The colors of the banner. The light ones are those of Docs/Images/VIVA_BANNER.png, the dark ones those of the
 * dark theme of GitHub, with a border, as a shadow cannot be seen on a dark page.
 */
const BANNER_COLORS = {
  light: {
    card: "#f8f9fa",
    border: "transparent",
    shadow: "0 6px 8px rgba(0, 0, 0, 0.45)",
    text: "#000000",
  },
  dark: {
    card: "#161b22",
    border: "#30363d",
    shadow: "0 6px 14px rgba(0, 0, 0, 0.6)",
    text: "#f0f6fc",
  },
};

function BannerHtml(theme, logo) {
  const colors = BANNER_COLORS[theme];
  return `<!DOCTYPE html>
<html>
  <head>
    <style>
      html, body { margin: 0; background: transparent; }
      .banner {
        position: absolute;
        left: 14px;
        top: 14px;
        width: 1352px;
        height: 82px;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        padding: 0 20px 0 9px;
        border: 1px solid ${colors.border};
        border-radius: 12px;
        background: ${colors.card};
        box-shadow: ${colors.shadow};
        color: ${colors.text};
        font-family: "Trebuchet MS", "Lucida Grande", "Lucida Sans Unicode", "Lucida Sans", sans-serif;
      }
      img { width: 56px; height: 56px; margin-right: 14px; }
      .name { font-size: 40px; font-weight: bold; }
      .tagline { margin-left: auto; font-size: 24px; font-style: italic; letter-spacing: 0.5px; }
    </style>
  </head>
  <body>
    <div class="banner">
      <img src="${logo}" alt="" />
      <span class="name">VIVA</span>
      <span class="tagline">Visualize, Interact, Verify, and Analyze Benchmarking Data for Optimization Solvers</span>
    </div>
  </body>
</html>`;
}

async function MakeBanner(browser, themes, out) {
  const logo = `data:image/png;base64,${fs
    .readFileSync(path.join(ROOT, "Src", "CSS", "tab_icon.png"))
    .toString("base64")}`;
  // The size of Docs/Images/VIVA_BANNER.png.
  const page = await browser.newPage({
    viewport: { width: 1390, height: 120 },
  });
  for (const theme of themes) {
    await page.setContent(BannerHtml(theme, logo));
    await page.evaluate(() => document.fonts.ready);
    const file = path.join(out, `banner-${theme}.png`);
    await page.screenshot({ path: file, omitBackground: true });
    console.log(`Wrote ${path.relative(ROOT, file)}`);
  }
  await page.close();
}

const options = ReadOptions(process.argv.slice(2));
const out = path.resolve(ROOT, options.out);
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
try {
  // Without --themes the banner is made for the dark theme only: the light one is the one made by hand.
  if (options.only !== "screenshots")
    await MakeBanner(browser, options.themes ?? ["dark"], out);
  if (options.only !== "banner")
    await MakeScreenshots(browser, options.themes ?? THEMES, out);
} finally {
  await browser.close();
}
