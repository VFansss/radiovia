import type { FavoriteStation, RecentStation, UserPreferences } from '../models/favorite';
import type { Station } from '../models/station';

/** Platform persistence boundary (IndexedDB on web, SQLite on server/CLI). */
export interface StorageAdapter {
	getFavorites(): Promise<FavoriteStation[]>;
	saveFavorite(station: Station): Promise<void>;
	removeFavorite(stationId: string): Promise<void>;
	isFavorite(stationId: string): Promise<boolean>;
	getRecents(limit?: number): Promise<RecentStation[]>;
	recordRecent(station: Station): Promise<void>;
	getPreferences(): Promise<UserPreferences>;
	savePreferences(prefs: UserPreferences): Promise<void>;
	clear(): Promise<void>;
}
