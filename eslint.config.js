// ESLint "flat" configuration (ESLint 10+).
//
// ESLint 10 removed support for the legacy .eslintrc.json format, so the
// equivalent settings now live here. This lints the TypeScript/React source
// under src/ only; build output and vendored Cockpit files are ignored.

import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
    // Files ESLint should never look at.
    { ignores: ['dist/', 'pkg/', 'test/', 'node_modules/'] },

    // Baseline recommended rules for JavaScript and TypeScript.
    js.configs.recommended,
    ...tseslint.configs.recommended,

    // Project source.
    {
        files: ['src/**/*.{ts,tsx}'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: { ...globals.browser },
            parserOptions: {
                ecmaFeatures: { jsx: true },
            },
        },
        plugins: {
            'react-hooks': reactHooks,
        },
        rules: {
            // Catch misuse of React Hooks.
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',

            // House style, carried over from the previous .eslintrc.json.
            indent: ['error', 4, { SwitchCase: 1 }],
            semi: ['error', 'always'],
        },
    },
);
