import { describe, expect, test } from 'bun:test';
import type { Station } from '../models/station';
import { mapRadioBrowserStation, RadioBrowserProvider, type FetchLike } from './radio-browser';

function jsonResponse(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { 'content-type': 'application/json' }
	});
}

describe('RadioBrowserProvider', () => {
	test('discovers mirrors, fails over on error, and avoids custom User-Agent headers', async () => {
		const calls: Array<{ url: string; init?: RequestInit }> = [];

		const fetchFn: FetchLike = async (url, init) => {
			calls.push({ url, init });

			if (url === 'https://all.api.radio-browser.info/json/servers') {
				return jsonResponse([
					{ name: 'de1.api.radio-browser.info' },
					{ name: 'nl1.api.radio-browser.info' }
				]);
			}
			if (url.startsWith('https://nl1.api.radio-browser.info')) {
				return new Response('mirror down', { status: 503 });
			}
			if (url.startsWith('https://de1.api.radio-browser.info/json/stations/search')) {
				return jsonResponse([
					{
						stationuuid: 'uuid-1',
						name: 'FIP',
						url: 'http://icecast.radiofrance.fr/fip-midfi.mp3',
						url_resolved: 'https://icecast.radiofrance.fr/fip-midfi.mp3',
						countrycode: 'fr',
						country: 'France',
						tags: 'Jazz, Eclectic, jazz',
						codec: 'mp3',
						bitrate: 128,
						votes: 400,
						clickcount: 1200,
						lastcheckok: 1,
						hls: 0
					},
					{
						stationuuid: 'uuid-1-http',
						name: 'FIP',
						url: 'http://icecast.radiofrance.fr/fip-midfi.mp3',
						countrycode: 'FR',
						bitrate: 64,
						votes: 999,
						lastcheckok: 1,
						hls: 0
					}
				]);
			}
			return new Response('unexpected', { status: 404 });
		};

		const provider = new RadioBrowserProvider({
			fetchFn,
			randomFn: () => 0
		});

		const stations = await provider.search({ text: 'FIP', httpsOnly: true });
		expect(stations).toHaveLength(1);
		expect(stations[0]).toMatchObject({
			id: 'uuid-1',
			name: 'FIP',
			streamUrl: 'https://icecast.radiofrance.fr/fip-midfi.mp3',
			protocol: 'https',
			countryCode: 'FR',
			codec: 'MP3',
			tags: ['jazz', 'eclectic']
		});

		const searchCalls = calls.filter((c) => c.url.includes('/json/stations/search'));
		expect(searchCalls.length).toBe(2);
		for (const call of searchCalls) {
			const headers = new Headers(call.init?.headers);
			expect(headers.has('user-agent')).toBe(false);
		}
	});

	test('getTopStations filters out broken and HTTP-only stations', async () => {
		const fetchFn: FetchLike = async (url) => {
			if (url.endsWith('/json/servers')) {
				return jsonResponse([{ name: 'de1.api.radio-browser.info' }]);
			}
			return jsonResponse([
				{
					stationuuid: 'ok-https',
					name: 'Groove Salad',
					url_resolved: 'https://ice1.somafm.com/groovesalad-128-mp3',
					lastcheckok: 1,
					votes: 500
				},
				{
					stationuuid: 'only-http',
					name: 'Legacy AM',
					url: 'http://legacy.example.com/stream',
					lastcheckok: 1,
					votes: 900
				},
				{
					stationuuid: 'broken-https',
					name: 'Dead Stream',
					url_resolved: 'https://dead.example.com/stream',
					lastcheckok: 0,
					votes: 800
				}
			]);
		};

		const provider = new RadioBrowserProvider({ fetchFn });
		const top = await provider.getTopStations(10);
		expect(top.map((s) => s.id)).toEqual(['ok-https']);
	});

	test('resolveStreamUrl returns click url when ok and falls back gracefully on failure', async () => {
		const station: Station = {
			id: 'uuid-1',
			name: 'Radio One',
			streamUrl: 'https://fallback.example.com/live.mp3',
			tags: [],
			votes: 1,
			clickCount: 1,
			isWorking: true,
			isHls: false,
			protocol: 'https',
			format: 'native',
			source: 'radio-browser'
		};

		const okProvider = new RadioBrowserProvider({
			fetchFn: async (url) => {
				if (url.endsWith('/json/servers')) {
					return jsonResponse([{ name: 'de1.api.radio-browser.info' }]);
				}
				return jsonResponse({ ok: true, url: 'https://edge.example.com/stream.m3u8' });
			}
		});
		expect(await okProvider.resolveStreamUrl(station)).toBe('https://edge.example.com/stream.m3u8');

		const failingProvider = new RadioBrowserProvider({
			fetchFn: async () => new Response('down', { status: 500 })
		});
		expect(await failingProvider.resolveStreamUrl(station)).toBe(
			'https://fallback.example.com/live.mp3'
		);
	});

	test('mapRadioBrowserStation discards malformed entries', () => {
		expect(mapRadioBrowserStation({ stationuuid: 'a', name: 'No URL' })).toBeNull();
		expect(
			mapRadioBrowserStation({ stationuuid: 'b', name: 'FTP', url: 'ftp://example.com/a' })
		).toBeNull();
	});
});
