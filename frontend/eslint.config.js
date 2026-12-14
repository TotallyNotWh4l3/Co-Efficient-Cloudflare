import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
    { ignores: ["dist"] },
    js.configs.recommended,
    {
        files: ["**/*.{js,jsx}"],
        languageOptions: {
            globals: { ...globals.browser },
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
        plugins: { "react-hooks": reactHooks },
        rules: {
            ...reactHooks.configs.recommended.rules,
            "no-unused-vars": ["warn", { varsIgnorePattern: "^[A-Z]" }],
        },
    },
    { files: ["scripts/**", "*.config.js"], languageOptions: { globals: { ...globals.node } } },
];
