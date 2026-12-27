import { expect, Locator, Page } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

/**
 * The folder of the repository. The tests open the pages from there, through file://.
 */
export const ROOT = path.resolve(__dirname, "../..");

export const TEST_DATA = path.join(ROOT, "Tests", "TestData");

/**
 * The path of a file in Tests/TestData.
 */
export function TestFile(name: string): string {
	return path.join(TEST_DATA, name);
}

/**
 * The three benchmark files that most of the tests use.
 */
export const THREE_TRACES = ["shotALL.trc", "scipALL.trc", "pavitoALL.trc"].map(
	TestFile
);

/**
 * The URL of a page of the application, from its path in the repository, for example "Src/Pages/solver_time.html".
 */
export function PageUrl(file: string): string {
	return `file://${path.join(ROOT, file)}`;
}

/**
 * The plot pages, and whether they show a table with statistics below the chart.
 */
export const PLOT_PAGES: {
	name: string;
	title: string;
	statistics: boolean;
}[] = [
	{
		name: "performance_profile",
		title: "Performance Profile",
		statistics: false
	},
	{
		name: "solver_time_all",
		title: "Solver Time per Solver",
		statistics: true
	},
	{
		name: "solver_time",
		title: "Solver Time per Instance",
		statistics: false
	},
	{ name: "number_of_nodes", title: "Number of Nodes", statistics: true },
	{
		name: "number_of_iterations",
		title: "Number of Iterations",
		statistics: true
	},
	{
		name: "termination_status",
		title: "Termination Status",
		statistics: false
	},
	{ name: "solution_quality", title: "Solution Quality", statistics: true },
	{ name: "solution_time", title: "Solution Time", statistics: false }
];

/**
 * Collects the errors that the page throws, to be checked at the end of a test.
 */
export function CollectPageErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	return errors;
}

/**
 * Selects the files to import and imports them, when the application has read them.
 */
export async function ImportFiles(
	page: Page,
	files: string[],
	library?: string
): Promise<void> {
	await page.setInputFiles('input[type="file"]', files);
	if (library) {
		await page.selectOption("#librarySelector", library);
	}
	const importButton = page.locator("#importDataButton");
	await expect(importButton).toBeEnabled();
	// The application enables the button before it has read the files, and adds the lines of a file to the data
	// when it is read. Reading the files here as well, and then letting the browser finish the tasks that are
	// waiting, makes sure that the data is complete when the button is used.
	await page.evaluate(async () => {
		const input = document.querySelector(
			'input[type="file"]'
		) as HTMLInputElement;
		await Promise.all(Array.from(input.files ?? []).map((file) => file.text()));
		await new Promise((resolve) => setTimeout(resolve, 0));
	});
	// On a narrow screen the navigation is collapsed, and the button is in it: the click is sent to the button.
	if (await importButton.isVisible()) {
		await importButton.click();
	} else {
		await importButton.dispatchEvent("click");
	}
}

/**
 * The header of a column of the table, by its title, as the user sees it. A hidden column has no header.
 *
 * DataTables also keeps a copy of every header in the body of the table, with no height, to size the columns. A test
 * that asks for the headers that are visible gets that copy as well when the browser gives it a box of a pixel or two,
 * as Chromium can on Linux, so the locator names the part of the table that has the headers that are shown.
 */
export function ColumnHeader(page: Page, title: string): Locator {
	return page.locator(
		`.dt-scroll-head th:has(.dt-column-title:text-is("${title}"))`
	);
}

/**
 * Checks that the notification is shown and has the text. Whitespace is ignored.
 */
export async function ExpectNotification(
	page: Page,
	text: string
): Promise<void> {
	const notification = page.locator("#alertNotification");
	await expect(notification).toBeVisible();
	await expect(notification).toContainText(text.replace(/\s+/g, " "));
}

/**
 * Waits for the table of the imported data. The table is shown when the data is loaded, so the button
 * is only used when it is still enabled, for example for a large data set.
 */
export async function ViewTable(page: Page): Promise<void> {
	const button = page.locator("#viewTableButton");
	if (await button.isEnabled()) {
		// The application can show the table, and disable the button, just after this check.
		await button.click({ timeout: 2000 }).catch(() => undefined);
	}
	await expect(page.locator("#dataTableGenerated_wrapper")).toBeVisible({
		timeout: 60_000
	});
}

/**
 * Whether the chart on the page has been drawn: the canvas has at least one pixel that is not transparent.
 */
export async function IsChartDrawn(page: Page): Promise<boolean> {
	return page.evaluate(() => {
		const canvas = document.getElementById("myChart") as HTMLCanvasElement;
		const context = canvas.getContext("2d");
		if (!context || canvas.width === 0) return false;
		const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
		return pixels.data.some((value, index) => index % 4 === 3 && value > 0);
	});
}

/**
 * The data of the chart that is shown, in the form that the page offers for download.
 * The file is read from the download, as the Content-Security-Policy of the pages does not let them
 * fetch a blob: address.
 */
export async function ReadChartData(
	page: Page
): Promise<{ label: string; data: number[] }[]> {
	const download = page.waitForEvent("download");
	await page.evaluate(() => {
		const link = document.getElementById(
			"downloadChartDataButton"
		) as HTMLAnchorElement;
		link.click();
	});
	const file = await (await download).path();
	return JSON.parse(fs.readFileSync(file, "utf8"));
}

/**
 * Opens the Data menu, if it is not open yet, and uses the action with the id, for example "#saveLocalStorageButton".
 */
export async function ClickDataMenuItem(
	page: Page,
	selector: string
): Promise<void> {
	const item = page.locator(selector);
	if (!(await item.isVisible())) {
		await page.locator("#dataMenuButton").click();
	}
	await item.click();
}

/**
 * Opens the Help menu, if it is not open yet, and uses the item with the id, for example "#demoMipMenuItem".
 */
export async function ClickHelpMenuItem(
	page: Page,
	selector: string
): Promise<void> {
	const item = page.locator(selector);
	if (!(await item.isVisible())) {
		await page.locator("#helpMenuButton").click();
	}
	await item.click();
}
