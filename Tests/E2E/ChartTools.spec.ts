import { test, expect, Download, Page } from "@playwright/test";
import {
	CollectPageErrors,
	ExpectNotification,
	ImportFiles,
	IsChartDrawn,
	PageUrl,
	THREE_TRACES
} from "./Helpers";

/**
 * Opens a plot page with the three traces, and shows the chart.
 */
async function ShowChart(page: Page, file: string): Promise<void> {
	await page.goto(PageUrl(file));
	await ImportFiles(page, THREE_TRACES);
	await ExpectNotification(page, "Benchmarks loaded with following files");
	await page.locator("#viewPlotsButton").click();
	await expect.poll(() => IsChartDrawn(page)).toBe(true);
}

/**
 * The bytes of a file that was downloaded.
 */
async function DownloadedBytes(download: Download): Promise<Buffer> {
	const chunks: Buffer[] = [];
	for await (const chunk of await download.createReadStream()) {
		chunks.push(chunk as Buffer);
	}
	return Buffer.concat(chunks);
}

/**
 * Uses the button that downloads the image of the chart.
 */
async function DownloadImage(page: Page): Promise<Buffer> {
	const [download] = await Promise.all([
		page.waitForEvent("download"),
		page.locator("#downloadChartImageButton").click()
	]);
	return DownloadedBytes(download);
}

/**
 * Opens the menu next to the button that downloads the image, where the size and the background are chosen.
 */
async function OpenImageOptions(page: Page): Promise<void> {
	await page.locator("#chartImageOptionsButton").click();
	await expect(page.locator("#chartImageOptions")).toBeVisible();
}

/**
 * The size of a PNG image, and how transparent its first pixel is.
 */
async function ImageOf(
	page: Page,
	bytes: Buffer
): Promise<{ width: number; height: number; cornerAlpha: number }> {
	return page.evaluate(
		async (data) => {
			const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)]));
			const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
			const context = canvas.getContext("2d");
			if (!context) {
				throw new Error("No canvas context.");
			}
			context.drawImage(bitmap, 0, 0);
			return {
				width: bitmap.width,
				height: bitmap.height,
				cornerAlpha: context.getImageData(0, 0, 1, 1).data[3] ?? -1
			};
		},
		[...bytes]
	);
}

test.describe("Chart tools", () => {
	let errors: string[];

	test.beforeEach(({ page }) => {
		errors = CollectPageErrors(page);
	});

	test.afterEach(() => {
		expect(errors).toEqual([]);
	});

	test("are hidden until a chart is drawn", async ({ page }) => {
		await page.goto(PageUrl("Src/Pages/solver_time.html"));

		await expect(page.locator("#chartTools")).toBeHidden();
	});

	test("describe the chart for a screen reader", async ({ page }) => {
		await ShowChart(page, "Src/Pages/solver_time.html");

		const canvas = page.locator("#myChart");
		await expect(canvas).toHaveAttribute("role", "img");
		await expect(canvas).toHaveAttribute(
			"aria-label",
			/^Line chart: Solver time per Instance\. .*Data sets: .*shot/
		);
	});

	test("show and hide the data sets, and count the ones that are shown", async ({
		page
	}) => {
		await ShowChart(page, "Src/Pages/solver_time.html");
		const status = page.locator("#chartToolsStatus");
		await expect(status).toContainText("Scroll or pinch to zoom.");
		await expect(status).toContainText(/(\d+) of \1 data sets shown\./);
		await expect(page.locator("#showAllSeriesButton")).toBeDisabled();

		await page.locator("#hideAllSeriesButton").click();

		await expect(status).toContainText(/0 of \d+ data sets shown\./);
		await expect(page.locator("#hideAllSeriesButton")).toBeDisabled();
		await expect(page.locator("#showAllSeriesButton")).toBeEnabled();

		await page.locator("#showAllSeriesButton").click();

		await expect(status).toContainText(/(\d+) of \1 data sets shown\./);
		await expect(page.locator("#hideAllSeriesButton")).toBeEnabled();
	});

	test("keep count when a data set is hidden with the legend", async ({
		page
	}) => {
		await ShowChart(page, "Src/Pages/solver_time.html");
		const chart = page.locator("#myChart");
		const box = await chart.boundingBox();
		if (!box) throw new Error("The chart has no size.");

		// The legend is centered below the title, and its first entry is left of the middle.
		await page.mouse.click(box.x + box.width / 2 - 60, box.y + 60);

		await expect(page.locator("#chartToolsStatus")).toContainText(
			/\d+ of \d+ data sets shown\./
		);
		await expect(page.locator("#showAllSeriesButton")).toBeEnabled();
	});

	test("reset the zoom, and only offer to when the chart is zoomed", async ({
		page
	}) => {
		await ShowChart(page, "Src/Pages/solver_time.html");
		const reset = page.locator("#resetZoomButton");
		await expect(reset).toBeDisabled();
		const box = await page.locator("#myChart").boundingBox();
		if (!box) throw new Error("The chart has no size.");

		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.wheel(0, -400);

		await expect(reset).toBeEnabled();

		await reset.click();

		await expect(reset).toBeDisabled();
	});

	test("keep the zoom and the hidden data sets when the theme changes", async ({
		page
	}) => {
		await ShowChart(page, "Src/Pages/solver_time.html");
		const reset = page.locator("#resetZoomButton");
		const box = await page.locator("#myChart").boundingBox();
		if (!box) throw new Error("The chart has no size.");
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.wheel(0, -400);
		await expect(reset).toBeEnabled();
		await page.locator("#hideAllSeriesButton").click();

		await page.locator("#themeToggleButton").click();

		await expect(reset).toBeEnabled();
		await expect(page.locator("#chartToolsStatus")).toContainText(
			/0 of \d+ data sets shown\./
		);
	});

	test("download the chart as an image", async ({ page }) => {
		await ShowChart(page, "Src/Pages/solver_time.html");

		const [download] = await Promise.all([
			page.waitForEvent("download"),
			page.locator("#downloadChartImageButton").click()
		]);

		expect(download.suggestedFilename()).toMatch(
			/^viva_solver_time_per_instance_\d{4}-\d{2}-\d{2}\.png$/
		);
		const bytes = await DownloadedBytes(download);
		// The first bytes of every PNG file.
		expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
	});

	test("download the chart image at a larger size, and the chart stays as it was", async ({
		page
	}) => {
		await ShowChart(page, "Src/Pages/solver_time.html");
		const canvasWidth = (): Promise<number> =>
			page.evaluate(
				() => (document.getElementById("myChart") as HTMLCanvasElement).width
			);
		const before = await canvasWidth();

		const standard = await ImageOf(page, await DownloadImage(page));
		await OpenImageOptions(page);
		await page.locator("#chartImageResolution2").check();
		const larger = await ImageOf(page, await DownloadImage(page));

		expect(standard.width).toBe(before);
		expect(larger.width).toBe(before * 2);
		expect(larger.height).toBe(standard.height * 2);
		expect(await canvasWidth()).toBe(before);
		await expect.poll(() => IsChartDrawn(page)).toBe(true);
	});

	test("download the chart image with the background of the page, or a transparent one", async ({
		page
	}) => {
		await ShowChart(page, "Src/Pages/solver_time.html");

		const withBackground = await ImageOf(page, await DownloadImage(page));
		await OpenImageOptions(page);
		await page.locator("#chartImageBackgroundTransparent").check();
		const transparent = await ImageOf(page, await DownloadImage(page));

		expect(withBackground.cornerAlpha).toBe(255);
		expect(transparent.cornerAlpha).toBe(0);
	});

	test("choose the size of the image in the menu with the keyboard", async ({
		page
	}) => {
		await ShowChart(page, "Src/Pages/solver_time.html");
		await OpenImageOptions(page);

		// The menu has radio buttons, so the arrow keys move between them and do not move out of the menu.
		await page.locator("#chartImageResolution1").focus();
		await page.keyboard.press("ArrowDown");

		await expect(page.locator("#chartImageResolution2")).toBeChecked();
		await expect(page.locator("#chartImageOptions")).toBeVisible();

		await page.keyboard.press("Escape");

		await expect(page.locator("#chartImageOptions")).toBeHidden();
		await expect(page.locator("#chartImageOptionsButton")).toBeFocused();
	});

	test("leave out the zoom on a chart that cannot be zoomed", async ({
		page
	}) => {
		await ShowChart(page, "Src/Pages/termination_status.html");
		await page.selectOption("#chartTypeSelector", "Radar");
		await page.locator("#viewPlotsButton").click();

		await expect(page.locator("#resetZoomButton")).toBeHidden();
		await expect(page.locator("#downloadChartImageButton")).toBeVisible();
	});
});
