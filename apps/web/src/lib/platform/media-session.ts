import type { PlaybackStatus, Station } from '@radiovia/core';

export interface MediaSessionHandlers {
	onPlay(): void;
	onStop(): void;
	onPrev(): void;
	onNext(): void;
}

export interface MediaSessionLike {
	metadata: MediaMetadata | null;
	playbackState: MediaSessionPlaybackState;
	setActionHandler(action: MediaSessionAction, handler: MediaSessionActionHandler | null): void;
}

export interface MediaSessionBridgeOptions {
	readonly mediaSession?: MediaSessionLike | null;
	readonly createMetadata?: (init: MediaMetadataInit) => MediaMetadata;
	readonly resolveIcon?: (size: '192' | '512') => string;
}

function defaultResolveIcon(size: '192' | '512'): string {
	return size === '192' ? './icons/icon-192.png' : './icons/icon-512.png';
}

/** Coordinates HTML5 Media Session lock-screen metadata and hardware transport buttons. */
export class MediaSessionBridge {
	private readonly session: MediaSessionLike | null;
	private readonly createMetadata: ((init: MediaMetadataInit) => MediaMetadata) | null;
	private readonly resolveIcon: (size: '192' | '512') => string;

	public constructor(options: MediaSessionBridgeOptions = {}) {
		this.session =
			options.mediaSession !== undefined
				? options.mediaSession
				: typeof globalThis.navigator !== 'undefined' && 'mediaSession' in globalThis.navigator
					? globalThis.navigator.mediaSession
					: null;
		this.createMetadata =
			options.createMetadata ??
			(typeof globalThis.MediaMetadata === 'function'
				? (init: MediaMetadataInit) => new globalThis.MediaMetadata(init)
				: null);
		this.resolveIcon = options.resolveIcon ?? defaultResolveIcon;
	}

	public bindHandlers(handlers: MediaSessionHandlers): void {
		if (!this.session) {
			return;
		}
		this.safeSetHandler('play', () => handlers.onPlay());
		this.safeSetHandler('pause', () => handlers.onStop());
		this.safeSetHandler('stop', () => handlers.onStop());
		this.safeSetHandler('previoustrack', () => handlers.onPrev());
		this.safeSetHandler('nexttrack', () => handlers.onNext());
	}

	public update(station: Station | undefined, status: PlaybackStatus): void {
		if (!this.session) {
			return;
		}

		this.session.playbackState =
			status === 'playing' || status === 'loading' || status === 'buffering' ? 'playing' : 'paused';

		if (!station) {
			this.session.metadata = null;
			return;
		}

		if (this.createMetadata) {
			const artistParts = [station.country, station.tags.slice(0, 2).join(', ')].filter(Boolean);
			const artwork: MediaImage[] = [
				{ src: this.resolveIcon('192'), sizes: '192x192', type: 'image/png' },
				{ src: this.resolveIcon('512'), sizes: '512x512', type: 'image/png' }
			];
			if (station.favicon?.startsWith('https://')) {
				artwork.unshift({ src: station.favicon });
			}

			this.session.metadata = this.createMetadata({
				title: station.name,
				artist: artistParts.join(' · ') || 'Live Radio',
				album: 'Radiovia',
				artwork
			});
		}
	}

	public dispose(): void {
		if (!this.session) {
			return;
		}
		for (const action of ['play', 'pause', 'stop', 'previoustrack', 'nexttrack'] as const) {
			this.safeSetHandler(action, null);
		}
	}

	private safeSetHandler(
		action: MediaSessionAction,
		handler: MediaSessionActionHandler | null
	): void {
		try {
			this.session?.setActionHandler(action, handler);
		} catch {
			// Some browsers reject specific MediaSession actions such as 'stop'.
		}
	}
}
