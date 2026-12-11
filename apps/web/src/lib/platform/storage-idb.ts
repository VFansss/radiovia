import {
	DEFAULT_PREFERENCES,
	type FavoriteStation,
	type RecentStation,
	type Station,
	type StorageAdapter,
	type UserPreferences
} from '@radiovia/core';

const STORE_FAVORITES = 'favorites';
const STORE_RECENTS = 'recents';
const STORE_PREFERENCES = 'preferences';
const PREFERENCES_KEY = 'user';
const MAX_RECENTS = 20;
const DB_VERSION = 1;

/**
 * Derives an environment-isolated IndexedDB database name from SvelteKit's active base path (ADR-06).
 * Prevents `/radiovia/` and `/radiovia/dev/` sharing an origin from colliding.
 */
export function deriveStorageDbName(basePath: string): string {
	const trimmed = basePath.trim().replace(/^\/+|\/+$/g, '');
	if (!trimmed || trimmed === 'radiovia') {
		return 'radiovia';
	}
	const withoutRoot = trimmed.startsWith('radiovia/') ? trimmed.slice('radiovia/'.length) : trimmed;
	const slug = withoutRoot
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return slug ? `radiovia-${slug}` : 'radiovia';
}

/** Strips Svelte 5 `$state` proxies so objects are safe for IndexedDB structured cloning. */
function toPlain<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
	});
}

function transactionDone(tx: IDBTransaction): Promise<void> {
	return new Promise((resolve, reject) => {
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
		tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
	});
}

export interface IndexedDbStorageOptions {
	readonly dbName?: string;
	readonly basePath?: string;
	readonly idbFactory?: IDBFactory | null;
	readonly now?: () => number;
}

/** IndexedDB implementation of `StorageAdapter` with automatic in-memory fallback. */
export class IndexedDbStorageAdapter implements StorageAdapter {
	public readonly dbName: string;
	private readonly idbFactory: IDBFactory | null;
	private readonly now: () => number;
	private dbPromise: Promise<IDBDatabase | null> | null = null;

	private readonly memFavorites = new Map<string, FavoriteStation>();
	private readonly memRecents = new Map<string, RecentStation>();
	private memPreferences: UserPreferences = { ...DEFAULT_PREFERENCES };

	public constructor(options: IndexedDbStorageOptions = {}) {
		this.dbName = options.dbName ?? deriveStorageDbName(options.basePath ?? '');
		this.idbFactory =
			options.idbFactory !== undefined
				? options.idbFactory
				: typeof globalThis.indexedDB !== 'undefined'
					? globalThis.indexedDB
					: null;
		this.now = options.now ?? (() => Date.now());
	}

	public async getFavorites(): Promise<FavoriteStation[]> {
		const db = await this.openDb();
		if (!db) {
			return [...this.memFavorites.values()].sort(
				(a, b) => a.order - b.order || a.addedAt - b.addedAt
			);
		}
		const tx = db.transaction(STORE_FAVORITES, 'readonly');
		const all = await requestToPromise(
			tx.objectStore(STORE_FAVORITES).getAll() as IDBRequest<FavoriteStation[]>
		);
		await transactionDone(tx);
		return all.sort((a, b) => a.order - b.order || a.addedAt - b.addedAt);
	}

	public async saveFavorite(station: Station): Promise<void> {
		const plainStation = toPlain(station);
		const db = await this.openDb();
		if (!db) {
			const existing = this.memFavorites.get(plainStation.id);
			const nextOrder =
				existing?.order ??
				Math.max(-1, ...[...this.memFavorites.values()].map((item) => item.order)) + 1;
			this.memFavorites.set(plainStation.id, {
				station: plainStation,
				addedAt: existing?.addedAt ?? Date.now(),
				order: nextOrder
			});
			return;
		}

		const tx = db.transaction(STORE_FAVORITES, 'readwrite');
		const store = tx.objectStore(STORE_FAVORITES);
		const all = await requestToPromise(store.getAll() as IDBRequest<FavoriteStation[]>);
		const existing = all.find((item) => item.station.id === plainStation.id);
		const nextOrder = existing?.order ?? Math.max(-1, ...all.map((item) => item.order)) + 1;

		store.put({
			station: plainStation,
			addedAt: existing?.addedAt ?? Date.now(),
			order: nextOrder
		} satisfies FavoriteStation);
		await transactionDone(tx);
	}

	public async removeFavorite(stationId: string): Promise<void> {
		const db = await this.openDb();
		if (!db) {
			this.memFavorites.delete(stationId);
			return;
		}
		const tx = db.transaction(STORE_FAVORITES, 'readwrite');
		tx.objectStore(STORE_FAVORITES).delete(stationId);
		await transactionDone(tx);
	}

	public async isFavorite(stationId: string): Promise<boolean> {
		const db = await this.openDb();
		if (!db) {
			return this.memFavorites.has(stationId);
		}
		const tx = db.transaction(STORE_FAVORITES, 'readonly');
		const found = await requestToPromise(
			tx.objectStore(STORE_FAVORITES).get(stationId) as IDBRequest<FavoriteStation | undefined>
		);
		await transactionDone(tx);
		return found !== undefined;
	}

	public async getRecents(limit = MAX_RECENTS): Promise<RecentStation[]> {
		const safeLimit = Math.max(0, limit);
		const db = await this.openDb();
		if (!db) {
			return [...this.memRecents.values()]
				.sort((a, b) => b.lastPlayedAt - a.lastPlayedAt)
				.slice(0, safeLimit);
		}
		const tx = db.transaction(STORE_RECENTS, 'readonly');
		const all = await requestToPromise(
			tx.objectStore(STORE_RECENTS).getAll() as IDBRequest<RecentStation[]>
		);
		await transactionDone(tx);
		return all.sort((a, b) => b.lastPlayedAt - a.lastPlayedAt).slice(0, safeLimit);
	}

	public async recordRecent(station: Station): Promise<void> {
		const plainStation = toPlain(station);
		const db = await this.openDb();
		if (!db) {
			const maxExisting = [...this.memRecents.values()].reduce(
				(max, item) => Math.max(max, item.lastPlayedAt),
				0
			);
			const playedAt = Math.max(this.now(), maxExisting + 1);
			const existing = this.memRecents.get(plainStation.id);
			this.memRecents.set(plainStation.id, {
				station: plainStation,
				lastPlayedAt: playedAt,
				playCount: (existing?.playCount ?? 0) + 1
			});
			const sorted = [...this.memRecents.values()].sort((a, b) => b.lastPlayedAt - a.lastPlayedAt);
			for (const stale of sorted.slice(MAX_RECENTS)) {
				this.memRecents.delete(stale.station.id);
			}
			return;
		}

		const tx = db.transaction(STORE_RECENTS, 'readwrite');
		const store = tx.objectStore(STORE_RECENTS);
		const all = await requestToPromise(store.getAll() as IDBRequest<RecentStation[]>);
		const maxExisting = all.reduce((max, item) => Math.max(max, item.lastPlayedAt), 0);
		const playedAt = Math.max(this.now(), maxExisting + 1);
		const existing = all.find((item) => item.station.id === plainStation.id);
		const updated: RecentStation = {
			station: plainStation,
			lastPlayedAt: playedAt,
			playCount: (existing?.playCount ?? 0) + 1
		};
		store.put(updated);

		const merged = all.filter((item) => item.station.id !== plainStation.id);
		merged.push(updated);
		merged.sort((a, b) => b.lastPlayedAt - a.lastPlayedAt);
		for (const stale of merged.slice(MAX_RECENTS)) {
			store.delete(stale.station.id);
		}
		await transactionDone(tx);
	}

	public async getPreferences(): Promise<UserPreferences> {
		const db = await this.openDb();
		if (!db) {
			return { ...this.memPreferences };
		}
		const tx = db.transaction(STORE_PREFERENCES, 'readonly');
		const stored = await requestToPromise(
			tx.objectStore(STORE_PREFERENCES).get(PREFERENCES_KEY) as IDBRequest<
				Partial<UserPreferences> | undefined
			>
		);
		await transactionDone(tx);
		return {
			...DEFAULT_PREFERENCES,
			...stored
		};
	}

	public async savePreferences(prefs: UserPreferences): Promise<void> {
		const plainPrefs = toPlain(prefs);
		const db = await this.openDb();
		if (!db) {
			this.memPreferences = plainPrefs;
			return;
		}
		const tx = db.transaction(STORE_PREFERENCES, 'readwrite');
		tx.objectStore(STORE_PREFERENCES).put(plainPrefs, PREFERENCES_KEY);
		await transactionDone(tx);
	}

	public async clear(): Promise<void> {
		const db = await this.openDb();
		if (!db) {
			this.memFavorites.clear();
			this.memRecents.clear();
			this.memPreferences = { ...DEFAULT_PREFERENCES };
			return;
		}
		const tx = db.transaction([STORE_FAVORITES, STORE_RECENTS, STORE_PREFERENCES], 'readwrite');
		tx.objectStore(STORE_FAVORITES).clear();
		tx.objectStore(STORE_RECENTS).clear();
		tx.objectStore(STORE_PREFERENCES).clear();
		await transactionDone(tx);
	}

	private openDb(): Promise<IDBDatabase | null> {
		if (!this.idbFactory) {
			return Promise.resolve(null);
		}
		this.dbPromise ??= new Promise<IDBDatabase | null>((resolve) => {
			try {
				const request = this.idbFactory!.open(this.dbName, DB_VERSION);
				request.onupgradeneeded = () => {
					const db = request.result;
					if (!db.objectStoreNames.contains(STORE_FAVORITES)) {
						db.createObjectStore(STORE_FAVORITES, { keyPath: 'station.id' });
					}
					if (!db.objectStoreNames.contains(STORE_RECENTS)) {
						db.createObjectStore(STORE_RECENTS, { keyPath: 'station.id' });
					}
					if (!db.objectStoreNames.contains(STORE_PREFERENCES)) {
						db.createObjectStore(STORE_PREFERENCES);
					}
				};
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => resolve(null);
			} catch {
				resolve(null);
			}
		});
		return this.dbPromise;
	}
}
