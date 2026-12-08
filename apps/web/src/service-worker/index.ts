/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { asset, resolve } from '$app/paths';
import { self } from '$app/service-worker';

// Namespace cache keys by registration scope so subpath deployments (e.g. /radiovia/ vs /radiovia/dev/)
// sharing the same origin never collide or delete each other's offline shells (ADR-06).
const scopePrefix = `radiovia-shell:${self.registration.scope}:`;
const CACHE_NAME = `${scopePrefix}${version}`;

const SHELL_URLS: string[] = Array.from(
	new Set([
		...immutable.map(
			(entry) => new URL(entry.path.replace(/^\/+/, ''), self.registration.scope).pathname
		),
		...assets
			.filter((entry) => !entry.path.split('/').some((part) => part.startsWith('.')))
			.map((entry) => asset(entry.path)),
		...prerendered.map((entry) => resolve(entry.path))
	])
);
const SHELL_SET = new Set<string>(SHELL_URLS);

self.addEventListener('install', (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(CACHE_NAME);
			await cache.addAll(SHELL_URLS);
			await self.skipWaiting();
		})()
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(
				keys
					.filter((key) => key.startsWith(scopePrefix) && key !== CACHE_NAME)
					.map((key) => caches.delete(key))
			);
			await self.clients.claim();
		})()
	);
});

self.addEventListener('fetch', (event) => {
	if (event.request.method !== 'GET') {
		return;
	}

	const url = new URL(event.request.url);
	// Never intercept or buffer cross-origin audio streams or Radio Browser API traffic.
	if (url.origin !== self.location.origin) {
		return;
	}

	const scopePathname = new URL(self.registration.scope).pathname;
	if (!url.pathname.startsWith(scopePathname)) {
		return;
	}

	event.respondWith(
		(async () => {
			const cache = await caches.open(CACHE_NAME);

			if (SHELL_SET.has(url.pathname)) {
				const cached = await cache.match(url.pathname);
				if (cached) {
					return cached;
				}
			}

			try {
				const response = await fetch(event.request);
				if (
					response.status === 200 &&
					response.type === 'basic' &&
					!response.headers.get('cache-control')?.includes('no-store')
				) {
					void cache.put(event.request, response.clone());
				}
				return response;
			} catch (error) {
				const cached = await cache.match(event.request);
				if (cached) {
					return cached;
				}
				if (event.request.mode === 'navigate') {
					const fallback = await cache.match(resolve('/'));
					if (fallback) {
						return fallback;
					}
				}
				throw error;
			}
		})()
	);
});
