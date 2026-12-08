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

/** Station group currently loaded onto the tuning dial (switchable by push-encoder press). */
export type DialGroupId = 'featured' | 'favorites' | 'recent';

/** Built-in CSS skin identifiers supported by the web shell. */
export type SkinId =
	| 'braun-ivory'
	| 'walnut-evening'
	| 'am-fm-piano'
	| 'pocket-vertical'
	| 'studio-rack'
	| 'field-sampler'
	| 'bedside-clock'
	| 'kitchen-tile'
	| 'car-headunit'
	| 'editorial-mono';

/** Metadata describing one visual/layout hardware skin. */
export interface SkinDefinition {
	readonly id: SkinId;
	readonly themeColor: string;
	readonly colorScheme: 'light' | 'dark';
}

/** Ordered catalog of all 10 hardware & layout skins. */
export const SKIN_DEFINITIONS: readonly SkinDefinition[] = [
	{ id: 'braun-ivory', themeColor: '#e6ddd0', colorScheme: 'light' },
	{ id: 'walnut-evening', themeColor: '#1c1713', colorScheme: 'dark' },
	{ id: 'am-fm-piano', themeColor: '#e9e2d2', colorScheme: 'light' },
	{ id: 'pocket-vertical', themeColor: '#252724', colorScheme: 'dark' },
	{ id: 'studio-rack', themeColor: '#d4d8de', colorScheme: 'light' },
	{ id: 'field-sampler', themeColor: '#e5e7eb', colorScheme: 'light' },
	{ id: 'bedside-clock', themeColor: '#16191f', colorScheme: 'dark' },
	{ id: 'kitchen-tile', themeColor: '#d9e3da', colorScheme: 'light' },
	{ id: 'car-headunit', themeColor: '#16171a', colorScheme: 'dark' },
	{ id: 'editorial-mono', themeColor: '#f7f6f2', colorScheme: 'light' }
];

/** Resolves a skin definition safely, falling back to the default skin. */
export function getSkinDefinition(id?: string): SkinDefinition {
	return SKIN_DEFINITIONS.find((skin) => skin.id === id) ?? SKIN_DEFINITIONS[0]!;
}

/** Local-first user preferences persisted without an account. */
export interface UserPreferences {
	readonly volume: number;
	readonly muted: boolean;
	readonly hapticsEnabled: boolean;
	readonly clickSoundEnabled: boolean;
	readonly skin: SkinId;
	readonly lastStationId?: string;
	readonly lastBand: BandId;
	readonly lastGroup?: DialGroupId;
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
