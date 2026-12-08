import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
	{
		ignores: [
			'.references/**',
			'**/node_modules/**',
			'**/.svelte-kit/**',
			'**/build/**',
			'**/dist/**',
			'bun.lock'
		]
	},
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs['flat/recommended'],
	{
		languageOptions: {
			globals: {
				...globals.browser,
				...globals.node
			}
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				parser: ts.parser,
				extraFileExtensions: ['.svelte']
			}
		}
	},
	{
		files: ['packages/core/src/**/*.ts'],
		ignores: ['packages/core/src/**/*.test.ts'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['svelte', 'svelte/*', '@sveltejs/*', 'bun', 'bun:*'],
							message: '@radiovia/core must stay pure TypeScript with zero UI or Bun lock-in.'
						}
					]
				}
			],
			'no-restricted-globals': [
				'error',
				{
					name: 'window',
					message: '@radiovia/core must not access browser globals directly.'
				},
				{
					name: 'document',
					message: '@radiovia/core must not access DOM globals directly.'
				},
				{
					name: 'indexedDB',
					message: '@radiovia/core must use StorageAdapter instead of IndexedDB.'
				},
				{
					name: 'localStorage',
					message: '@radiovia/core must use StorageAdapter instead of localStorage.'
				},
				{
					name: 'sessionStorage',
					message: '@radiovia/core must use StorageAdapter instead of sessionStorage.'
				},
				{
					name: 'navigator',
					message: '@radiovia/core must not access navigator directly.'
				},
				{
					name: 'Bun',
					message: '@radiovia/core must not depend on Bun-only globals.'
				}
			]
		}
	}
);
