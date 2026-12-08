import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

function normalizeBasePath(rawPath?: string): '' | `/${string}` {
	if (!rawPath) {
		return '';
	}
	const trimmed = rawPath.trim().replace(/\/+$/, '');
	if (!trimmed || trimmed === '/') {
		return '';
	}
	return trimmed.startsWith('/') ? (trimmed as `/${string}`) : (`/${trimmed}` as `/${string}`);
}

export default defineConfig(({ command }) => ({
	plugins: [
		sveltekit({
			adapter: adapter({
				pages: 'build',
				assets: 'build',
				fallback: '404.html',
				precompress: false,
				strict: true
			}),
			paths: {
				base: command === 'serve' ? '' : normalizeBasePath(process.env.BASE_PATH)
			}
		})
	]
}));
