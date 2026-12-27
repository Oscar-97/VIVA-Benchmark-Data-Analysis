<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/images/banner-dark.png">
    <img alt="VIVA Banner" src="Docs/Images/VIVA_BANNER.png">
  </picture>
</h1>

<p align="center">
<a href="https://github.com/Oscar-97/VIVA-Benchmark-Data-Analysis/releases">
    <img alt="Releases" src="https://img.shields.io/github/v/release/Oscar-97/VIVA-Benchmark-Data-Analysis?style=flat"/>
</a>
<a href="https://github.com/Oscar-97/VIVA-Benchmark-Data-Analysis?tab=MIT-1-ov-file#readme">
    <img alt="License" src="https://img.shields.io/badge/License-MIT-brightgreen?style=flat"/>
</a>
<a href="https://github.com/Oscar-97/VIVA-Benchmark-Data-Analysis/actions/workflows/ci.yml">
    <img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Oscar-97/VIVA-Benchmark-Data-Analysis/ci.yml?style=flat&label=CI"/>
</a>
<img alt="TypeScript" src="https://img.shields.io/badge/typescript-%23007ACC.svg?style=flat&logo=typescript&logoColor=white"/>
<img alt="Webpack" src="https://img.shields.io/badge/webpack-%238DD6F9.svg?style=flat&logo=webpack&logoColor=black"/>
<img alt="Bootstrap" src="https://img.shields.io/badge/bootstrap-%23563D7C.svg?style=flat&logo=bootstrap&logoColor=white"/>
<img alt="Chart.js" src="https://img.shields.io/badge/chart.js-F5788D.svg?style=flat&logo=chart.js&logoColor=white"/>
<img alt="DataTables" src="https://img.shields.io/badge/DataTables-1F6FB2.svg?style=flat"/>
<img alt="jQuery" src="https://img.shields.io/badge/jquery-0769AD.svg?style=flat&logo=jquery&logoColor=white"/>
<img alt="mathjs" src="https://img.shields.io/badge/mathjs-B5390F.svg?style=flat"/>
</p>

# VIVA – Benchmark Data Analysis

A browser app (PWA) for analyzing benchmark data of optimization solvers. Import trace files (`.trc`, `.solu`, and the other supported formats), then look at the results as tables and charts: performance profiles, solver times, number of nodes and iterations, solution quality and time, termination statuses, and a comparison of two solvers. The demo data and the MIPLIB and MINLPLib libraries can be loaded without files of your own.

The app also runs offline once it has been opened from a web server: a service worker caches the pages and scripts.

The usage guide (buttons, supported file formats) is in [`Src/Docs/README.md`](Src/Docs/README.md), and the API documentation is published from `Docs/`.

VIVA builds on the concept of [PAVER 2.0](https://github.com/coin-or/paver). The demo data comes from the [miplib2010 examples](https://github.com/coin-or/Paver/tree/master/examples/miplib2010); the `.solu` files of [MINLPLib](https://www.minlplib.org/minlplib.solu), [MIPLIB 2017](https://miplib.zib.de/downloads/miplib2017-v26.solu) and [MIPLIB 2010](https://miplib2010.zib.de/download/miplib2010_all.solu) can be loaded from the navigation menu.

Built with TypeScript, Chart.js, DataTables, jQuery, mathjs, Webpack and Bootstrap.

## Screenshots

The pages with the three trace files of `Tests/TestData/`, in the theme that GitHub shows you.

### Performance profile

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/performance-profile-dark.png">
  <img alt="The absolute performance profile of three solvers, with the tools above the chart" src=".github/images/performance-profile-light.png">
</picture>

### Table

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/table-dark.png">
  <img alt="The table of the results, with its buttons and the search" src=".github/images/table-light.png">
</picture>

### Solver time

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/solver-time-dark.png">
  <img alt="The average, minimum, maximum and standard deviation of the solver time of each solver" src=".github/images/solver-time-light.png">
</picture>

### Termination status

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/termination-status-dark.png">
  <img alt="The number of instances of each termination status, per solver" src=".github/images/termination-status-light.png">
</picture>

### Compare solvers

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/images/compare-solvers-dark.png">
  <img alt="Two solvers compared on how many instances each is better, worse or equal" src=".github/images/compare-solvers-light.png">
</picture>

## Requirements

- Node.js `^20.19.0 || ^22.13.0 || >=24` and npm, to build and test.
- To only use the app, open `report.html` in a browser. The built files in `Dist/` are committed, so no build is needed for that.

## Scripts

| Command                            | What it does                                                             |
| ---------------------------------- | ------------------------------------------------------------------------ |
| `npm install`                      | Installs the dependencies                                                |
| `npm start`                        | Webpack dev server                                                       |
| `npm run build`                    | Builds `Dist/` and regenerates the cache list of `service-worker.js`     |
| `npm run build:pages`              | Regenerates `report.html` and `Src/Pages/*.html` from `Src/Templates`    |
| `npm run readme:images`            | Makes the README images in `.github/images`; build first                 |
| `npm run check:pages` / `check:sw` | Fail if the generated pages or the service worker are out of date        |
| `npm run lint` / `lint:fix`        | ESLint and Prettier                                                      |
| `npx tsc --noEmit`                 | Type check                                                               |
| `npm run test:functions`           | Unit tests (jest); also run by the pre-commit hook                       |
| `npm run test:ui`                  | Browser tests (Playwright, headless Chromium); run `npm run build` first |
| `npm run release` / `release:web`  | Packages the app into `Release/`                                         |

## Structure

- `Src/Scripts/` – the TypeScript source. `Main.ts` only starts the app; `App/` holds the startup, `Pages/` the handlers of each page, `DataProcessing/` the parsing and the calculations, `Chart/` the charts and `Elements/` the lazy lookups of page elements.
- `Src/Templates/` – the source of the HTML pages. Edit these, not the pages.
- `Src/CSS/` – styles and icons.
- `Tests/` – unit tests and browser tests, with test data in `Tests/TestData/`.
- `scripts/` – generators for the pages and the service worker.

Generated and committed, so the app opens from the file system and from a plain web server: `report.html`, `Src/Pages/*.html`, `Dist/` and the marked block of `service-worker.js`. Regenerate them with the scripts above instead of editing them. CI checks that they are up to date.

## License

MIT
