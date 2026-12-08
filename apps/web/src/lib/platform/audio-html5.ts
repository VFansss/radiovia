import {
	buildStreamFallbackUrls,
	classifyStationCompatibility,
	detectStreamFormat,
	type AudioPlayer,
	type PlaybackErrorCode,
	type PlaybackListener,
	type PlaybackState,
	type Station
} from '@radiovia/core';
import type Hls from 'hls.js';

export interface AudioElementLike {
	src: string;
	volume: number;
	muted: boolean;
	preload: string;
	error: { code: number } | null;
	load(): void;
	play(): Promise<void>;
	pause(): void;
	removeAttribute(qualifiedName: string): void;
	canPlayType(type: string): string;
	addEventListener(type: string, listener: () => void): void;
	removeEventListener(type: string, listener: () => void): void;
}

export interface Html5AudioPlayerOptions {
	readonly createAudioElement?: () => AudioElementLike;
	readonly isSecureContext?: () => boolean;
	readonly isOnline?: () => boolean;
	readonly loadHls?: () => Promise<{ default: typeof Hls }>;
	readonly connectTimeoutMs?: number;
	readonly initialVolume?: number;
	readonly initialMuted?: boolean;
}

const DEFAULT_CONNECT_TIMEOUT_MS = 12_000;

function clampVolume(volume: number): number {
	if (!Number.isFinite(volume)) {
		return 0.8;
	}
	return Math.max(0, Math.min(1, volume));
}

function defaultCreateAudioElement(): AudioElementLike {
	const audio = new Audio();
	audio.preload = 'none';
	return audio;
}

/** HTML5 `<audio>` + lazy `hls.js` implementation of `AudioPlayer`. */
export class Html5AudioPlayer implements AudioPlayer {
	private readonly createAudioElement: () => AudioElementLike;
	private readonly isSecureContext: () => boolean;
	private readonly isOnline: () => boolean;
	private readonly loadHls: () => Promise<{ default: typeof Hls }>;
	private readonly connectTimeoutMs: number;
	private readonly listeners = new Set<PlaybackListener>();

	private audio: AudioElementLike | null = null;
	private hlsInstance: Hls | null = null;
	private cleanupAudioListeners: (() => void) | null = null;
	private connectTimer: ReturnType<typeof setTimeout> | null = null;
	private sessionId = 0;

	private state: PlaybackState;

	public constructor(options: Html5AudioPlayerOptions = {}) {
		this.createAudioElement = options.createAudioElement ?? defaultCreateAudioElement;
		this.isSecureContext =
			options.isSecureContext ??
			(() =>
				typeof globalThis.window !== 'undefined' ? globalThis.window.isSecureContext : false);
		this.isOnline =
			options.isOnline ??
			(() => (typeof globalThis.navigator !== 'undefined' ? globalThis.navigator.onLine : true));
		this.loadHls = options.loadHls ?? (() => import('hls.js'));
		this.connectTimeoutMs = options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS;
		this.state = {
			status: 'idle',
			volume: clampVolume(options.initialVolume ?? 0.8),
			muted: options.initialMuted ?? false
		};
	}

	public getState(): PlaybackState {
		return this.state;
	}

	public subscribe(listener: PlaybackListener): () => void {
		this.listeners.add(listener);
		listener(this.state);
		return () => {
			this.listeners.delete(listener);
		};
	}

	public setVolume(volume: number): void {
		const nextVolume = clampVolume(volume);
		if (this.audio) {
			this.audio.volume = nextVolume;
		}
		this.updateState({ ...this.state, volume: nextVolume });
	}

	public setMuted(muted: boolean): void {
		if (this.audio) {
			this.audio.muted = muted;
		}
		this.updateState({ ...this.state, muted });
	}

	public async play(station: Station, resolvedUrl?: string): Promise<void> {
		const currentSession = ++this.sessionId;
		this.teardownActiveStream();

		const primaryUrl = resolvedUrl?.trim() || station.resolvedUrl || station.streamUrl;
		const compatibility = classifyStationCompatibility(primaryUrl, this.isSecureContext());
		if (compatibility === 'invalid') {
			this.updateState({
				status: 'error',
				station,
				volume: this.state.volume,
				muted: this.state.muted,
				errorCode: 'UNSUPPORTED_FORMAT'
			});
			return;
		}
		if (compatibility === 'mixed-content') {
			this.updateState({
				status: 'error',
				station,
				volume: this.state.volume,
				muted: this.state.muted,
				errorCode: 'MIXED_CONTENT_BLOCKED'
			});
			return;
		}
		if (!this.isOnline()) {
			this.updateState({
				status: 'error',
				station,
				volume: this.state.volume,
				muted: this.state.muted,
				errorCode: 'OFFLINE'
			});
			return;
		}

		const candidates = buildStreamFallbackUrls(primaryUrl, station.streamUrl);
		if (candidates.length === 0) {
			this.updateState({
				status: 'error',
				station,
				volume: this.state.volume,
				muted: this.state.muted,
				errorCode: 'UNSUPPORTED_FORMAT'
			});
			return;
		}

		await this.tryCandidate(station, candidates, 0, currentSession);
	}

	public async stop(): Promise<void> {
		this.sessionId += 1;
		this.teardownActiveStream();
		this.updateState({
			status: 'idle',
			station: this.state.station,
			volume: this.state.volume,
			muted: this.state.muted
		});
	}

	public dispose(): void {
		this.sessionId += 1;
		this.teardownActiveStream();
		this.listeners.clear();
		this.audio = null;
	}

	private async tryCandidate(
		station: Station,
		candidates: readonly string[],
		index: number,
		session: number
	): Promise<void> {
		if (session !== this.sessionId) {
			return;
		}
		const candidateUrl = candidates[index];
		if (!candidateUrl) {
			this.updateState({
				status: 'error',
				station,
				volume: this.state.volume,
				muted: this.state.muted,
				errorCode: 'STREAM_UNREACHABLE'
			});
			return;
		}

		const audio = this.ensureAudio();
		audio.volume = this.state.volume;
		audio.muted = this.state.muted;

		this.updateState({
			status: 'loading',
			station,
			activeUrl: candidateUrl,
			volume: this.state.volume,
			muted: this.state.muted
		});

		const isHls = detectStreamFormat(candidateUrl) === 'hls' || station.isHls;
		const supportsNativeHls = audio.canPlayType('application/vnd.apple.mpegurl') !== '';

		if (isHls && !supportsNativeHls) {
			await this.startHlsStream(station, candidates, index, candidateUrl, session, audio);
			return;
		}

		this.startNativeStream(station, candidates, index, candidateUrl, session, audio);
	}

	private startNativeStream(
		station: Station,
		candidates: readonly string[],
		index: number,
		candidateUrl: string,
		session: number,
		audio: AudioElementLike
	): void {
		this.attachAudioListeners(station, candidates, index, session, audio);
		this.armConnectTimeout(station, candidates, index, session);

		audio.src = candidateUrl;
		audio.load();
		void audio.play().catch((error: unknown) => {
			if (session !== this.sessionId) {
				return;
			}
			if (isNotAllowedError(error)) {
				this.clearConnectTimeout();
				this.updateState({
					status: 'error',
					station,
					activeUrl: candidateUrl,
					volume: this.state.volume,
					muted: this.state.muted,
					errorCode: 'AUTOPLAY_BLOCKED'
				});
			}
		});
	}

	private async startHlsStream(
		station: Station,
		candidates: readonly string[],
		index: number,
		candidateUrl: string,
		session: number,
		audio: AudioElementLike
	): Promise<void> {
		try {
			const { default: HlsCtor } = await this.loadHls();
			if (session !== this.sessionId) {
				return;
			}
			if (!HlsCtor.isSupported()) {
				this.updateState({
					status: 'error',
					station,
					activeUrl: candidateUrl,
					volume: this.state.volume,
					muted: this.state.muted,
					errorCode: 'UNSUPPORTED_FORMAT'
				});
				return;
			}

			this.attachAudioListeners(station, candidates, index, session, audio);
			this.armConnectTimeout(station, candidates, index, session);

			const hls = new HlsCtor({ enableWorker: true, lowLatencyMode: false });
			this.hlsInstance = hls;

			hls.on(HlsCtor.Events.ERROR, (_, data) => {
				if (session !== this.sessionId || !data.fatal) {
					return;
				}
				const nextIndex = index + 1;
				if (nextIndex < candidates.length) {
					this.teardownActiveStream();
					void this.tryCandidate(station, candidates, nextIndex, session);
					return;
				}
				this.teardownActiveStream();
				this.updateState({
					status: 'error',
					station,
					activeUrl: candidateUrl,
					volume: this.state.volume,
					muted: this.state.muted,
					errorCode:
						data.type === HlsCtor.ErrorTypes.MEDIA_ERROR ? 'DECODE_ERROR' : 'STREAM_UNREACHABLE'
				});
			});

			hls.on(HlsCtor.Events.MANIFEST_PARSED, () => {
				if (session !== this.sessionId) {
					return;
				}
				void audio.play().catch((error: unknown) => {
					if (session === this.sessionId && isNotAllowedError(error)) {
						this.clearConnectTimeout();
						this.updateState({
							status: 'error',
							station,
							activeUrl: candidateUrl,
							volume: this.state.volume,
							muted: this.state.muted,
							errorCode: 'AUTOPLAY_BLOCKED'
						});
					}
				});
			});

			hls.loadSource(candidateUrl);
			hls.attachMedia(audio as unknown as HTMLMediaElement);
		} catch {
			if (session !== this.sessionId) {
				return;
			}
			this.updateState({
				status: 'error',
				station,
				activeUrl: candidateUrl,
				volume: this.state.volume,
				muted: this.state.muted,
				errorCode: 'UNSUPPORTED_FORMAT'
			});
		}
	}

	private attachAudioListeners(
		station: Station,
		candidates: readonly string[],
		index: number,
		session: number,
		audio: AudioElementLike
	): void {
		this.cleanupAudioListeners?.();

		const onPlaying = () => {
			if (session !== this.sessionId) {
				return;
			}
			this.clearConnectTimeout();
			this.updateState({
				status: 'playing',
				station,
				activeUrl: candidates[index],
				volume: this.state.volume,
				muted: this.state.muted
			});
		};

		const onWaiting = () => {
			if (session !== this.sessionId || this.state.status !== 'playing') {
				return;
			}
			this.updateState({
				status: 'buffering',
				station,
				activeUrl: candidates[index],
				volume: this.state.volume,
				muted: this.state.muted
			});
		};

		const onError = () => {
			if (session !== this.sessionId) {
				return;
			}
			this.clearConnectTimeout();
			const mediaErrorCode = audio.error?.code;
			const nextIndex = index + 1;
			if ((mediaErrorCode === 4 || mediaErrorCode === undefined) && nextIndex < candidates.length) {
				this.teardownActiveStream();
				queueMicrotask(() => {
					void this.tryCandidate(station, candidates, nextIndex, session);
				});
				return;
			}

			this.teardownActiveStream();
			this.updateState({
				status: 'error',
				station,
				activeUrl: candidates[index],
				volume: this.state.volume,
				muted: this.state.muted,
				errorCode: this.mapMediaError(mediaErrorCode)
			});
		};

		audio.addEventListener('playing', onPlaying);
		audio.addEventListener('waiting', onWaiting);
		audio.addEventListener('error', onError);

		this.cleanupAudioListeners = () => {
			audio.removeEventListener('playing', onPlaying);
			audio.removeEventListener('waiting', onWaiting);
			audio.removeEventListener('error', onError);
		};
	}

	private armConnectTimeout(
		station: Station,
		candidates: readonly string[],
		index: number,
		session: number
	): void {
		this.clearConnectTimeout();
		this.connectTimer = setTimeout(() => {
			if (session !== this.sessionId || this.state.status !== 'loading') {
				return;
			}
			const nextIndex = index + 1;
			this.teardownActiveStream();
			if (nextIndex < candidates.length) {
				void this.tryCandidate(station, candidates, nextIndex, session);
				return;
			}
			this.updateState({
				status: 'error',
				station,
				activeUrl: candidates[index],
				volume: this.state.volume,
				muted: this.state.muted,
				errorCode: 'STREAM_UNREACHABLE'
			});
		}, this.connectTimeoutMs);
	}

	private clearConnectTimeout(): void {
		if (this.connectTimer !== null) {
			clearTimeout(this.connectTimer);
			this.connectTimer = null;
		}
	}

	private mapMediaError(code?: number): PlaybackErrorCode {
		if (!this.isOnline()) {
			return 'OFFLINE';
		}
		switch (code) {
			case 2:
				return 'STREAM_UNREACHABLE';
			case 3:
				return 'DECODE_ERROR';
			case 4:
				return 'UNSUPPORTED_FORMAT';
			default:
				return 'STREAM_UNREACHABLE';
		}
	}

	private ensureAudio(): AudioElementLike {
		this.audio ??= this.createAudioElement();
		return this.audio;
	}

	private teardownActiveStream(): void {
		this.clearConnectTimeout();
		this.cleanupAudioListeners?.();
		this.cleanupAudioListeners = null;

		if (this.hlsInstance) {
			this.hlsInstance.destroy();
			this.hlsInstance = null;
		}
		if (this.audio) {
			this.audio.pause();
			this.audio.removeAttribute('src');
			this.audio.load();
		}
	}

	private updateState(next: PlaybackState): void {
		this.state = next;
		for (const listener of this.listeners) {
			listener(next);
		}
	}
}

function isNotAllowedError(error: unknown): boolean {
	return (
		typeof error === 'object' &&
		error !== null &&
		'name' in error &&
		(error as { name?: string }).name === 'NotAllowedError'
	);
}
