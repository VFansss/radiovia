import { describe, expect, test } from 'bun:test';
import type { PlaybackState, Station } from '@radiovia/core';
import { Html5AudioPlayer, type AudioElementLike } from './audio-html5';

function makeStation(overrides: Partial<Station> = {}): Station {
	return {
		id: 'st-1',
		name: 'Groove Salad',
		streamUrl: 'https://ice1.somafm.com/groovesalad-128-mp3',
		tags: ['ambient'],
		votes: 100,
		clickCount: 200,
		isWorking: true,
		isHls: false,
		protocol: 'https',
		format: 'native',
		source: 'radio-browser',
		...overrides
	};
}

function createMockAudioElement(options: { playReject?: Error } = {}) {
	const listeners = new Map<string, Set<() => void>>();
	const loadedUrls: string[] = [];

	const el: AudioElementLike = {
		src: '',
		volume: 1,
		muted: false,
		preload: 'none',
		error: null,
		load() {
			if (el.src) {
				loadedUrls.push(el.src);
			}
		},
		async play() {
			if (options.playReject) {
				throw options.playReject;
			}
		},
		pause() {},
		removeAttribute(name: string) {
			if (name === 'src') {
				el.src = '';
			}
		},
		canPlayType() {
			return '';
		},
		addEventListener(type: string, fn: () => void) {
			let set = listeners.get(type);
			if (!set) {
				set = new Set();
				listeners.set(type, set);
			}
			set.add(fn);
		},
		removeEventListener(type: string, fn: () => void) {
			listeners.get(type)?.delete(fn);
		}
	};

	return {
		el,
		loadedUrls,
		emit(type: string) {
			for (const fn of [...(listeners.get(type) ?? [])]) {
				fn();
			}
		}
	};
}

describe('Html5AudioPlayer', () => {
	test('blocks HTTP streams in HTTPS secure contexts with MIXED_CONTENT_BLOCKED', async () => {
		const player = new Html5AudioPlayer({
			isSecureContext: () => true,
			isOnline: () => true
		});

		const states: PlaybackState[] = [];
		player.subscribe((s) => states.push(s));

		await player.play(
			makeStation({ streamUrl: 'http://legacy.example.com/live.mp3', protocol: 'http' })
		);

		expect(states.at(-1)).toMatchObject({
			status: 'error',
			errorCode: 'MIXED_CONTENT_BLOCKED'
		});
	});

	test('falls back to Shoutcast /; URL when primary source emits MEDIA_ERR_SRC_NOT_SUPPORTED', async () => {
		const mock = createMockAudioElement();
		const player = new Html5AudioPlayer({
			createAudioElement: () => mock.el,
			isSecureContext: () => true,
			isOnline: () => true,
			connectTimeoutMs: 5000
		});

		await player.play(makeStation({ streamUrl: 'https://ice.example.com:8000' }));
		expect(mock.loadedUrls).toEqual(['https://ice.example.com:8000']);

		mock.el.error = { code: 4 };
		mock.emit('error');
		await Promise.resolve();

		expect(mock.loadedUrls).toEqual([
			'https://ice.example.com:8000',
			'https://ice.example.com:8000/;'
		]);

		mock.emit('playing');
		expect(player.getState().status).toBe('playing');
	});

	test('reports AUTOPLAY_BLOCKED when browser rejects audio.play with NotAllowedError', async () => {
		const err = new Error('Playback blocked');
		err.name = 'NotAllowedError';
		const mock = createMockAudioElement({ playReject: err });

		const player = new Html5AudioPlayer({
			createAudioElement: () => mock.el,
			isSecureContext: () => true,
			isOnline: () => true
		});

		await player.play(makeStation());
		await Promise.resolve();

		expect(player.getState()).toMatchObject({
			status: 'error',
			errorCode: 'AUTOPLAY_BLOCKED'
		});
	});

	test('lazy-loads hls.js only for HLS streams', async () => {
		const mock = createMockAudioElement();
		let hlsRequested = 0;
		const loadedSources: string[] = [];

		const fakeHls = class {
			public static Events = { ERROR: 'hlsError', MANIFEST_PARSED: 'hlsManifestParsed' };
			public static ErrorTypes = { MEDIA_ERROR: 'mediaError', NETWORK_ERROR: 'networkError' };
			public static isSupported() {
				return true;
			}
			public on() {}
			public loadSource(url: string) {
				loadedSources.push(url);
			}
			public attachMedia() {}
			public destroy() {}
		};

		const player = new Html5AudioPlayer({
			createAudioElement: () => mock.el,
			isSecureContext: () => true,
			isOnline: () => true,
			loadHls: async () => {
				hlsRequested += 1;
				return { default: fakeHls as never };
			}
		});

		await player.play(
			makeStation({
				streamUrl: 'https://cdn.example.com/live/master.m3u8',
				isHls: true,
				format: 'hls'
			})
		);

		expect(hlsRequested).toBe(1);
		expect(loadedSources).toEqual(['https://cdn.example.com/live/master.m3u8']);
	});
});
