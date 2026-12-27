import js from "@eslint/js";
import tseslint from "typescript-eslint";
import html from "eslint-plugin-html";
import prettierRecommended from "eslint-plugin-prettier/recommended";
import globals from "globals";

export default tseslint.config(
	{
		ignores: [
			"Docs/",
			"Dist/",
			"Release/",
			"coverage/",
			"TestData/",
			"TestData*.txt/",
			"node_modules/",
			"report.html",
			"Src/Pages/",
			".claude/",
			"*.js",
			"*.mjs"
		]
	},
	js.configs.recommended,
	tseslint.configs.recommended,
	prettierRecommended,
	{
		// The page generator and its templates run in Node.
		files: ["scripts/**/*.mjs", "Src/Templates/**/*.mjs"],
		languageOptions: { globals: { ...globals.node } },
		// The files are LF in the repository and CRLF in a Windows checkout, as the TypeScript files are.
		rules: { "prettier/prettier": ["error", { endOfLine: "auto" }] }
	},
	{
		files: ["**/*.ts", "**/*.tsx", "**/*.html"],
		plugins: { html },
		languageOptions: {
			globals: { ...globals.browser, ...globals.node, ...globals.jest }
		},
		rules: {
			"@typescript-eslint/explicit-function-return-type": "error",
			"@typescript-eslint/naming-convention": [
				"error",
				{
					selector: "variable",
					format: ["camelCase", "UPPER_CASE"]
				},
				{
					selector: "function",
					format: ["PascalCase"]
				},
				{
					selector: "parameter",
					format: ["camelCase"],
					leadingUnderscore: "allow"
				},
				{
					selector: "class",
					format: ["PascalCase"]
				}
			],
			complexity: ["warn", { max: 10 }],
			"max-lines": ["warn", { max: 500, skipComments: true }],
			"prettier/prettier": [
				"error",
				{
					endOfLine: "auto",
					printWidth: 80,
					useTabs: true,
					semi: true,
					singleQuote: false,
					trailingComma: "none"
				}
			]
		}
	}
);
