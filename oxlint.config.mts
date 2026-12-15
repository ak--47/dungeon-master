import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

// Added by sync_hooks --setup (ak-scripts) on 2026-12-14. Rules marked "baseline" had findings when
// oxlint arrived, so they run as warnings and the edit hook flags only new problems. A lint pass fixes a
// rule's findings and deletes its line, or turns the rule off with the reason beside it.
export default defineConfig({
	extends: [cloudflare],
	env: cloudflare.env,
	// baseline: oxlint cannot parse these files, so it skips them. Fix each one, then delete it from ignorePatterns.
	//   tests/integration/orchestrators.test.js: Identifier `validateDungeonConfig` has already been declared
	ignorePatterns: [...cloudflare.ignorePatterns, 'dist/**', 'build/**', 'coverage/**', 'tmp/**', '**/*.min.js', 'tests/integration/orchestrators.test.js'],
	// baseline: 2 unused eslint-disable comments at setup, so they warn. Delete them, then delete this setting.
	// baseline: type-aware rules start off. tsgolint rejects the repo's config: tsconfig.json: Invalid tsconfig. Option 'moduleResolution=node10' has been removed. Please remove it from your configuration. See https://github.com/oxc-project/tsgolint/issues/351 for more information.
	// Fix that config, then set typeAware: true, typeCheck: true.
	options: { typeAware: false, reportUnusedDisableDirectives: 'warn' },
	rules: {
		'curly': 'warn', // baseline: 3238 findings
		'unicorn/numeric-separators-style': 'warn', // baseline: 634 findings
		'no-console': 'warn', // baseline: 423 findings
		'typescript/array-type': 'warn', // baseline: 229 findings
		'no-undef': 'warn', // baseline: 162 findings
		'unicorn/prefer-node-protocol': 'warn', // baseline: 139 findings
		'no-unused-vars': 'warn', // baseline: 111 findings
		'unicorn/prefer-at': 'warn', // baseline: 104 findings
		'unicorn/consistent-function-scoping': 'warn', // baseline: 97 findings
		'object-shorthand': 'warn', // baseline: 78 findings
		'prefer-const': 'warn', // baseline: 61 findings
		'unicorn/catch-error-name': 'warn', // baseline: 48 findings
		'unicorn/prefer-single-call': 'warn', // baseline: 48 findings
		'unicorn/prefer-string-replace-all': 'warn', // baseline: 47 findings
		'import/no-namespace': 'warn', // baseline: 45 findings
		'quality/no-unsafe-dictionary-type': 'warn', // baseline: 43 findings
		'eqeqeq': 'warn', // baseline: 40 findings
		'unicorn/prefer-number-properties': 'warn', // baseline: 37 findings
		'unicorn/prefer-import-meta-properties': 'warn', // baseline: 26 findings
		'quality/no-array-filter-map': 'warn', // baseline: 23 findings
		'typescript/no-explicit-any': 'warn', // baseline: 23 findings
		'typescript/require-array-sort-compare': 'warn', // baseline: 23 findings
		'unicorn/prefer-set-has': 'warn', // baseline: 23 findings
		'unicorn/text-encoding-identifier-case': 'warn', // baseline: 21 findings
		'quality/no-conditional-empty-object-spread': 'warn', // baseline: 19 findings
		'unicorn/prefer-optional-catch-binding': 'warn', // baseline: 13 findings
		'@nkzw/no-instanceof': 'warn', // baseline: 11 findings
		'no-useless-assignment': 'warn', // baseline: 10 findings
		'unicorn/no-useless-spread': 'warn', // baseline: 6 findings
		'unicorn/prefer-native-coercion-functions': 'warn', // baseline: 6 findings
		'preserve-caught-error': 'warn', // baseline: 5 findings
		'no-promise-executor-return': 'warn', // baseline: 4 findings
		'no-useless-escape': 'warn', // baseline: 4 findings
		'prefer-object-has-own': 'warn', // baseline: 4 findings
		'typescript/await-thenable': 'warn', // baseline: 4 findings
		'unicorn/prefer-structured-clone': 'warn', // baseline: 4 findings
		'quality/no-unknown-returns': 'warn', // baseline: 3 findings
		'typescript/use-unknown-in-catch-callback-variable': 'warn', // baseline: 3 findings
		'unicorn/no-useless-promise-resolve-reject': 'warn', // baseline: 3 findings
		'unicorn/prefer-string-slice': 'warn', // baseline: 3 findings
		'unicorn/prefer-top-level-await': 'warn', // baseline: 3 findings
		'no-case-declarations': 'warn', // baseline: 2 findings
		'no-debugger': 'warn', // baseline: 2 findings
		'no-unused-expressions': 'warn', // baseline: 2 findings
		'no-var': 'warn', // baseline: 2 findings
		'typescript/no-misused-spread': 'warn', // baseline: 2 findings
		'no-empty': 'warn', // baseline: 1 findings
		'no-prototype-builtins': 'warn', // baseline: 1 findings
		'no-sparse-arrays': 'warn', // baseline: 1 findings
		'quality/no-object-parameters': 'warn', // baseline: 1 findings
		'typescript/consistent-type-imports': 'warn', // baseline: 1 findings
		'typescript/no-floating-promises': 'warn', // baseline: 1 findings
		'typescript/no-misused-promises': 'warn', // baseline: 1 findings
		'typescript/no-require-imports': 'warn', // baseline: 1 findings
		'typescript/no-unsafe-type-assertion': 'warn', // baseline: 1 findings
		'unicorn/prefer-array-flat-map': 'warn', // baseline: 1 findings
		'unicorn/prefer-string-raw': 'warn', // baseline: 1 findings
	},
});
