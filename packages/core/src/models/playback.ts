import type { Station } from './station';

/** Fine-grained playback lifecycle state. */
export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'buffering' | 'error';

/** Typed playback failure codes (UI translates these into copy). */
export type PlaybackErrorCode =
	| 'STREAM_UNREACHABLE'
	| 'MIXED_CONTENT_BLOCKED'
	| 'DECODE_ERROR'
	| 'UNSUPPORTED_FORMAT'
	| 'OFFLINE'
	| 'AUTOPLAY_BLOCKED'
	| 'UNKNOWN';

/** Snapshot of the active audio player state. */
export interface PlaybackState {
	readonly status: PlaybackStatus;
	readonly station?: Station;
	readonly activeUrl?: string;
	readonly volume: number;
	readonly muted: boolean;
	readonly errorCode?: PlaybackErrorCode;
}
