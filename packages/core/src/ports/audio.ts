import type { PlaybackState } from '../models/playback';
import type { Station } from '../models/station';

/** Listener notified whenever player state changes. */
export type PlaybackListener = (state: PlaybackState) => void;

/** Platform audio output boundary (HTML5/HLS on web, native on Capacitor/CLI). */
export interface AudioPlayer {
	play(station: Station, resolvedUrl?: string): Promise<void>;
	stop(): Promise<void>;
	setVolume(volume: number): void;
	setMuted(muted: boolean): void;
	getState(): PlaybackState;
	subscribe(listener: PlaybackListener): () => void;
	dispose(): void;
}
