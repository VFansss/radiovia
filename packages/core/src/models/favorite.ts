import type { BandId } from './band';
import type { Station } from './station';

/** Station saved by the user to their personal tuning dial. */
export interface FavoriteStation {
	readonly station: Station;
	readonly addedAt: number;
	readonly order: number;
}

/** Station recently tuned/played on this device. */
export interface RecentStation {
	readonly station: Station;
	readonly lastPlayedAt: number;
	readonly playCount: number;
}

/** Built-in CSS skin identifiers supported by the web shell. */
export type SkinId = 'braun-ivory' | 'walnut-evening';

/** Local-first user preferences persisted without an account. */
export interface UserPreferences {
	readonly volume: number;
	readonly muted: boolean;
	readonly hapticsEnabled: boolean;
	readonly clickSoundEnabled: boolean;
	readonly skin: SkinId;
	readonly lastStationId?: string;
	readonly lastBand: BandId;
}

/** Safe out-of-the-box defaults for first launch. */
export const DEFAULT_PREFERENCES: UserPreferences = {
	volume: 0.8,
	muted: false,
	hapticsEnabled: true,
	clickSoundEnabled: true,
	skin: 'braun-ivory',
	lastBand: 'listen'
};
