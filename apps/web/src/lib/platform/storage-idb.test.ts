import { describe, expect, test } from 'bun:test';
import { DEFAULT_PREFERENCES, type Station } from '@radiovia/core';
import { IDBFactory } from 'fake-indexeddb';
import { deriveStorageDbName, IndexedDbStorageAdapter } from './storage-idb';

function makeStation(id: string, name = `Station ${id}`): Station {
	return {
		id,
		name,
		streamUrl: `https://stream.example.com/${id}.mp3`,
		tags: ['jazz'],
		votes: 10,
		clickCount: 20,
		isWorking: true,
		isHls: false,
		protocol: 'https',
		format: 'native',
		source: 'radio-browser'
	};
}

describe('deriveStorageDbName', () => {
	test('isolates subpath environments while keeping root and /radiovia unified', () => {
		expect(deriveStorageDbName('')).toBe('radiovia');
		expect(deriveStorageDbName('/')).toBe('radiovia');
		expect(deriveStorageDbName('/radiovia')).toBe('radiovia');
		expect(deriveStorageDbName('/radiovia/')).toBe('radiovia');
		expect(deriveStorageDbName('/radiovia/dev')).toBe('radiovia-dev');
		expect(deriveStorageDbName('/radiovia/preview-42/')).toBe('radiovia-preview-42');
	});
});

describe('IndexedDbStorageAdapter', () => {
	test('persists favorites, recents (capped at 20), and preferences in IndexedDB', async () => {
		const idbFactory = new IDBFactory();
		const storage = new IndexedDbStorageAdapter({ dbName: 'radiovia-test-1', idbFactory });

		const st1 = makeStation('s1', 'FIP');
		const st2 = makeStation('s2', 'SomaFM');

		await storage.saveFavorite(st1);
		await storage.saveFavorite(st2);
		expect(await storage.isFavorite('s1')).toBe(true);
		expect((await storage.getFavorites()).map((item) => item.station.id)).toEqual(['s1', 's2']);

		await storage.removeFavorite('s1');
		expect(await storage.isFavorite('s1')).toBe(false);
		expect((await storage.getFavorites()).map((item) => item.station.id)).toEqual(['s2']);

		// Verify recents tracking and 20-entry cap
		for (let i = 0; i < 23; i++) {
			await storage.recordRecent(makeStation(`r-${i}`));
		}
		await storage.recordRecent(makeStation('r-22'));
		const recents = await storage.getRecents();
		expect(recents).toHaveLength(20);
		expect(recents[0]?.station.id).toBe('r-22');
		expect(recents[0]?.playCount).toBe(2);

		await storage.savePreferences({
			...DEFAULT_PREFERENCES,
			volume: 0.45,
			skin: 'walnut-evening'
		});
		expect(await storage.getPreferences()).toEqual({
			...DEFAULT_PREFERENCES,
			volume: 0.45,
			skin: 'walnut-evening'
		});

		await storage.clear();
		expect(await storage.getFavorites()).toEqual([]);
		expect(await storage.getRecents()).toEqual([]);
	});

	test('falls back safely to in-memory storage when indexedDB is null', async () => {
		const storage = new IndexedDbStorageAdapter({ idbFactory: null });
		await storage.saveFavorite(makeStation('mem-1'));
		expect(await storage.isFavorite('mem-1')).toBe(true);
		expect(await storage.getPreferences()).toEqual(DEFAULT_PREFERENCES);
	});

	test('keeps recent stations strictly ordered even within the same millisecond', async () => {
		const frozenClock = () => 1_700_000_000_000;
		const adapters = [
			new IndexedDbStorageAdapter({
				dbName: 'radiovia-test-monotonic',
				idbFactory: new IDBFactory(),
				now: frozenClock
			}),
			new IndexedDbStorageAdapter({
				idbFactory: null,
				now: frozenClock
			})
		];

		for (const storage of adapters) {
			await storage.recordRecent(makeStation('a'));
			await storage.recordRecent(makeStation('b'));
			await storage.recordRecent(makeStation('c'));
			await storage.recordRecent(makeStation('a'));

			const recents = await storage.getRecents();
			expect(recents.map((item) => item.station.id)).toEqual(['a', 'c', 'b']);
			expect(recents[0]?.playCount).toBe(2);
			expect(recents[0]!.lastPlayedAt).toBeGreaterThan(recents[1]!.lastPlayedAt);
			expect(recents[1]!.lastPlayedAt).toBeGreaterThan(recents[2]!.lastPlayedAt);
		}
	});
});
