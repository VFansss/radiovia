import { describe, expect, test } from 'bun:test';
import type { Station } from '@radiovia/core';
import { MediaSessionBridge, type MediaSessionLike } from './media-session';

const sampleStation: Station = {
	id: 'fip-1',
	name: 'FIP',
	streamUrl: 'https://icecast.radiofrance.fr/fip-midfi.mp3',
	country: 'France',
	tags: ['eclectic', 'jazz'],
	votes: 100,
	clickCount: 200,
	isWorking: true,
	isHls: false,
	protocol: 'https',
	format: 'native',
	source: 'radio-browser'
};

describe('MediaSessionBridge', () => {
	test('binds handlers, sets metadata with base-safe artwork, and updates playbackState', () => {
		const handlers = new Map<string, (() => void) | null>();
		const session: MediaSessionLike = {
			metadata: null,
			playbackState: 'none',
			setActionHandler(action, fn) {
				handlers.set(action, fn as (() => void) | null);
			}
		};

		const events: string[] = [];
		const bridge = new MediaSessionBridge({
			mediaSession: session,
			createMetadata: (init) => init as unknown as MediaMetadata,
			resolveIcon: (size) => `/radiovia/icons/icon-${size}.png`
		});

		bridge.bindHandlers({
			onPlay: () => events.push('play'),
			onStop: () => events.push('stop'),
			onPrev: () => events.push('prev'),
			onNext: () => events.push('next')
		});

		bridge.update(sampleStation, 'playing');
		expect(session.playbackState).toBe('playing');
		expect(session.metadata).toMatchObject({
			title: 'FIP',
			artist: 'France · eclectic, jazz',
			album: 'Radiovia',
			artwork: [
				{ src: '/radiovia/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
				{ src: '/radiovia/icons/icon-512.png', sizes: '512x512', type: 'image/png' }
			]
		});

		handlers.get('nexttrack')?.();
		handlers.get('pause')?.();
		expect(events).toEqual(['next', 'stop']);

		bridge.dispose();
		expect(handlers.get('play')).toBeNull();
	});
});
