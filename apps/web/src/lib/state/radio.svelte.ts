import {
	CURATED_FALLBACK_STATIONS,
	DEFAULT_BANDS,
	DEFAULT_DIAL_GROUPS,
	DEFAULT_PREFERENCES,
	RadioBrowserProvider,
	SKIN_DEFINITIONS,
	createCustomStation,
	cycleDialGroup,
	getSkinDefinition,
	indexToDialFraction,
	stepDialIndex,
	type AudioPlayer,
	type BandId,
	type CustomStationErrorCode,
	type DialGroupId,
	type FavoriteStation,
	type HapticsAdapter,
	type PlaybackState,
	type RadioProvider,
	type RecentStation,
	type SkinId,
	type Station,
	type StorageAdapter,
	type UserPreferences
} from '@radiovia/core';
import { Html5AudioPlayer } from '../platform/audio-html5';
import { WebHapticsAdapter } from '../platform/haptics-web';
import { MediaSessionBridge } from '../platform/media-session';
import { IndexedDbStorageAdapter } from '../platform/storage-idb';

export type DeckTab = 'dial' | 'recent' | 'search' | 'custom';
export type SearchStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface RadioControllerDeps {
	readonly storage: StorageAdapter;
	readonly audio: AudioPlayer;
	readonly haptics: HapticsAdapter;
	readonly provider: RadioProvider;
	readonly mediaSession: MediaSessionBridge;
}

const DIAL_SETTLE_DELAY_MS = 260;
const SEARCH_DEBOUNCE_MS = 320;

export interface BrowserControllerOptions {
	readonly basePath?: string;
	readonly resolveIcon?: (size: '192' | '512') => string;
}

export function createBrowserRadioController(
	options: BrowserControllerOptions = {}
): RadioController {
	return new RadioController({
		storage: new IndexedDbStorageAdapter({ basePath: options.basePath ?? '' }),
		audio: new Html5AudioPlayer(),
		haptics: new WebHapticsAdapter(),
		provider: new RadioBrowserProvider(),
		mediaSession: new MediaSessionBridge({ resolveIcon: options.resolveIcon })
	});
}

/** Reactive Svelte 5 application controller for Radiovia's Listen via radio MVP. */
export class RadioController {
	private readonly storage: StorageAdapter;
	private readonly audio: AudioPlayer;
	private readonly haptics: HapticsAdapter;
	private readonly provider: RadioProvider;
	private readonly mediaSession: MediaSessionBridge;

	public activeBand = $state<BandId>('listen');
	public activeGroup = $state<DialGroupId>('featured');
	public deckTab = $state<DeckTab>('dial');
	public favorites = $state.raw<FavoriteStation[]>([]);
	public presets = $state.raw<Station[]>([...CURATED_FALLBACK_STATIONS]);
	public recents = $state.raw<RecentStation[]>([]);
	public preferences = $state.raw<UserPreferences>({ ...DEFAULT_PREFERENCES });

	public currentIndex = $state(0);
	public tunedStation = $state.raw<Station | null>(null);
	public playbackState = $state.raw<PlaybackState>({
		status: 'idle',
		volume: DEFAULT_PREFERENCES.volume,
		muted: DEFAULT_PREFERENCES.muted
	});

	public searchQuery = $state('');
	public searchTag = $state('');
	public searchHttpsOnly = $state(true);
	public searchResults = $state.raw<Station[]>([]);
	public searchStatus = $state<SearchStatus>('idle');

	public customError = $state<CustomStationErrorCode | null>(null);
	public dialLoading = $state(false);

	public readonly dialStations = $derived.by<Station[]>(() => {
		if (this.activeGroup === 'favorites') {
			return this.favorites.map((item) => item.station);
		}
		if (this.activeGroup === 'recent') {
			return this.recents.map((item) => item.station);
		}
		return this.presets;
	});

	public readonly activeStation = $derived.by<Station | undefined>(() => {
		if (this.tunedStation) {
			return this.tunedStation;
		}
		return this.dialStations[this.currentIndex] ?? this.dialStations[0];
	});

	public readonly dialFraction = $derived.by<number>(() => {
		if (this.tunedStation) {
			const idx = this.dialStations.findIndex((s) => s.id === this.tunedStation?.id);
			if (idx >= 0) {
				return indexToDialFraction(idx, this.dialStations.length);
			}
		}
		return indexToDialFraction(this.currentIndex, this.dialStations.length);
	});

	public readonly isCurrentFavorite = $derived.by<boolean>(() => {
		const station = this.activeStation;
		if (!station) {
			return false;
		}
		return this.favorites.some((item) => item.station.id === station.id);
	});

	private unsubscribeAudio: (() => void) | null = null;
	private dialSettleTimer: ReturnType<typeof setTimeout> | null = null;
	private searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
	private searchAbortController: AbortController | null = null;
	private topAbortController: AbortController | null = null;
	private lastRecordedPlayKey = '';
	private initialized = false;

	public constructor(deps: RadioControllerDeps) {
		this.storage = deps.storage;
		this.audio = deps.audio;
		this.haptics = deps.haptics;
		this.provider = deps.provider;
		this.mediaSession = deps.mediaSession;
	}

	public async init(): Promise<void> {
		if (this.initialized) {
			return;
		}
		this.initialized = true;

		this.unsubscribeAudio = this.audio.subscribe((next) => {
			this.playbackState = next;
			const currentStation = next.station ?? this.activeStation;
			this.mediaSession.update(currentStation, next.status);

			if (next.status === 'playing' && next.station) {
				const key = `${next.station.id}:${next.activeUrl ?? ''}`;
				if (key !== this.lastRecordedPlayKey) {
					this.lastRecordedPlayKey = key;
					void this.recordRecentStation(next.station);
				}
			}
		});

		this.mediaSession.bindHandlers({
			onPlay: () => {
				void this.togglePlay();
			},
			onStop: () => {
				void this.stop();
			},
			onPrev: () => {
				this.stepDial(-1, true);
			},
			onNext: () => {
				this.stepDial(1, true);
			}
		});

		const [favorites, recents, prefs] = await Promise.all([
			this.storage.getFavorites(),
			this.storage.getRecents(),
			this.storage.getPreferences()
		]);

		this.favorites = favorites;
		this.recents = recents;
		this.preferences = {
			...prefs,
			skin: getSkinDefinition(prefs.skin).id
		};
		this.activeBand = DEFAULT_BANDS.some((b) => b.id === prefs.lastBand && b.enabled)
			? prefs.lastBand
			: 'listen';
		if (prefs.lastGroup && DEFAULT_DIAL_GROUPS.includes(prefs.lastGroup)) {
			this.activeGroup = prefs.lastGroup;
		} else {
			this.activeGroup = favorites.length > 0 ? 'favorites' : 'featured';
		}

		this.audio.setVolume(prefs.volume);
		this.audio.setMuted(prefs.muted);
		this.haptics.setHapticsEnabled(prefs.hapticsEnabled);
		this.haptics.setSoundEnabled(prefs.clickSoundEnabled);

		const restoredId = prefs.lastStationId;
		if (restoredId) {
			const dialIdx = this.dialStations.findIndex((s) => s.id === restoredId);
			if (dialIdx >= 0) {
				this.currentIndex = dialIdx;
			} else {
				const recentMatch = recents.find((r) => r.station.id === restoredId);
				if (recentMatch) {
					this.tunedStation = recentMatch.station;
				}
			}
		}

		if (favorites.length === 0 || this.activeGroup === 'featured') {
			void this.refreshTopPresets(restoredId);
		}
	}

	public dispose(): void {
		if (this.dialSettleTimer !== null) {
			clearTimeout(this.dialSettleTimer);
			this.dialSettleTimer = null;
		}
		if (this.searchDebounceTimer !== null) {
			clearTimeout(this.searchDebounceTimer);
			this.searchDebounceTimer = null;
		}
		this.searchAbortController?.abort();
		this.topAbortController?.abort();
		this.unsubscribeAudio?.();
		this.unsubscribeAudio = null;
		this.mediaSession.dispose();
		this.audio.dispose();
	}

	public async togglePlay(): Promise<void> {
		this.haptics.impact();
		const status = this.playbackState.status;
		if (status === 'playing' || status === 'loading' || status === 'buffering') {
			await this.stop();
			return;
		}
		const target = this.activeStation;
		if (!target) {
			return;
		}
		await this.playStationNow(target);
	}

	public async stop(): Promise<void> {
		this.lastRecordedPlayKey = '';
		await this.audio.stop();
	}

	public stepDial(deltaSteps: number, playAfterSettle = true): void {
		const count = this.dialStations.length;
		if (count === 0 || deltaSteps === 0) {
			return;
		}

		this.haptics.detent();
		this.tunedStation = null;
		this.currentIndex = stepDialIndex(this.currentIndex, deltaSteps, count, true);

		const nextStation = this.dialStations[this.currentIndex];
		if (nextStation) {
			void this.updatePreferences({ lastStationId: nextStation.id });
			this.mediaSession.update(nextStation, this.playbackState.status);
		}

		if (!playAfterSettle) {
			return;
		}

		if (this.dialSettleTimer !== null) {
			clearTimeout(this.dialSettleTimer);
		}
		this.dialSettleTimer = setTimeout(() => {
			this.dialSettleTimer = null;
			const settled = this.dialStations[this.currentIndex];
			if (settled) {
				void this.playStationNow(settled);
			}
		}, DIAL_SETTLE_DELAY_MS);
	}

	public async tuneToStation(station: Station): Promise<void> {
		if (this.dialSettleTimer !== null) {
			clearTimeout(this.dialSettleTimer);
			this.dialSettleTimer = null;
		}
		this.haptics.impact();

		const dialIdx = this.dialStations.findIndex((item) => item.id === station.id);
		if (dialIdx >= 0) {
			this.currentIndex = dialIdx;
			this.tunedStation = null;
		} else {
			this.tunedStation = station;
		}

		await this.playStationNow(station);
	}

	public async retryCurrent(): Promise<void> {
		const station = this.activeStation;
		if (!station) {
			return;
		}
		this.haptics.impact();
		await this.playStationNow(station);
	}

	public async nextStation(): Promise<void> {
		if (this.dialStations.length === 0) {
			return;
		}
		this.haptics.detent();
		this.tunedStation = null;
		this.currentIndex = stepDialIndex(this.currentIndex, 1, this.dialStations.length, true);
		const next = this.dialStations[this.currentIndex];
		if (next) {
			await this.playStationNow(next);
		}
	}

	public async toggleFavorite(station: Station): Promise<void> {
		this.haptics.impact();
		const exists = this.favorites.some((item) => item.station.id === station.id);
		if (exists) {
			await this.storage.removeFavorite(station.id);
		} else {
			await this.storage.saveFavorite(station);
		}
		this.favorites = await this.storage.getFavorites();

		const current = this.activeStation;
		if (current) {
			const idx = this.dialStations.findIndex((item) => item.id === current.id);
			if (idx >= 0) {
				this.currentIndex = idx;
				this.tunedStation = null;
			}
		} else {
			this.currentIndex = Math.min(this.currentIndex, Math.max(0, this.dialStations.length - 1));
		}
	}

	public isFavorite(stationId: string): boolean {
		return this.favorites.some((item) => item.station.id === stationId);
	}

	public setVolume(volume: number): void {
		const clamped = Math.max(0, Math.min(1, volume));
		this.audio.setVolume(clamped);
		if (clamped > 0 && this.preferences.muted) {
			this.audio.setMuted(false);
			void this.updatePreferences({ volume: clamped, muted: false });
			return;
		}
		void this.updatePreferences({ volume: clamped });
	}

	public toggleMute(): void {
		this.haptics.impact();
		const nextMuted = !this.preferences.muted;
		this.audio.setMuted(nextMuted);
		void this.updatePreferences({ muted: nextMuted });
	}

	public toggleClickSound(): void {
		const nextEnabled = !this.preferences.clickSoundEnabled;
		this.haptics.setSoundEnabled(nextEnabled);
		if (nextEnabled) {
			this.haptics.impact();
		}
		void this.updatePreferences({ clickSoundEnabled: nextEnabled });
	}

	public setSkin(skin: SkinId): void {
		const validSkin = getSkinDefinition(skin).id;
		if (validSkin === this.preferences.skin) {
			return;
		}
		this.haptics.impact();
		void this.updatePreferences({ skin: validSkin });
	}

	public cycleSkin(delta = 1): void {
		const idx = SKIN_DEFINITIONS.findIndex((item) => item.id === this.preferences.skin);
		const start = idx >= 0 ? idx : 0;
		const nextIdx =
			(((start + delta) % SKIN_DEFINITIONS.length) + SKIN_DEFINITIONS.length) %
			SKIN_DEFINITIONS.length;
		const nextSkin = SKIN_DEFINITIONS[nextIdx];
		if (nextSkin) {
			this.setSkin(nextSkin.id);
		}
	}

	public cycleDialGroup(): void {
		const next = cycleDialGroup(this.activeGroup, DEFAULT_DIAL_GROUPS);
		this.setDialGroup(next);
	}

	public setDialGroup(group: DialGroupId): void {
		if (group === this.activeGroup) {
			return;
		}
		this.haptics.bandSwitch();
		if (this.dialSettleTimer !== null) {
			clearTimeout(this.dialSettleTimer);
			this.dialSettleTimer = null;
		}
		this.activeGroup = group;
		this.tunedStation = null;
		this.currentIndex = 0;
		void this.updatePreferences({ lastGroup: group });

		const nextStation = this.dialStations[0];
		this.mediaSession.update(nextStation, this.playbackState.status);
		const status = this.playbackState.status;
		if (nextStation && (status === 'playing' || status === 'loading' || status === 'buffering')) {
			void this.playStationNow(nextStation);
		}
	}

	public setBand(bandId: BandId): void {
		if (bandId === this.activeBand) {
			return;
		}
		this.haptics.bandSwitch();
		this.activeBand = bandId;
		const def = DEFAULT_BANDS.find((item) => item.id === bandId);
		if (def?.enabled) {
			void this.updatePreferences({ lastBand: bandId });
		}
	}

	public setDeckTab(tab: DeckTab): void {
		this.deckTab = tab;
		if (
			tab === 'search' &&
			this.searchStatus === 'idle' &&
			this.searchResults.length === 0 &&
			(this.searchQuery.trim() || this.searchTag.trim())
		) {
			void this.runSearch();
		}
	}

	public setSearchQuery(text: string): void {
		this.searchQuery = text;
		this.scheduleSearch();
	}

	public selectTagFilter(tag: string): void {
		this.haptics.impact();
		this.searchTag = this.searchTag === tag ? '' : tag;
		void this.runSearch();
	}

	public setSearchHttpsOnly(httpsOnly: boolean): void {
		this.searchHttpsOnly = httpsOnly;
		if (this.searchQuery.trim() || this.searchTag.trim() || this.searchResults.length > 0) {
			void this.runSearch();
		}
	}

	public async runSearch(): Promise<void> {
		if (this.searchDebounceTimer !== null) {
			clearTimeout(this.searchDebounceTimer);
			this.searchDebounceTimer = null;
		}

		const text = this.searchQuery.trim();
		const tag = this.searchTag.trim();
		if (!text && !tag) {
			this.searchAbortController?.abort();
			this.searchResults = [];
			this.searchStatus = 'idle';
			return;
		}

		this.searchAbortController?.abort();
		const controller = new AbortController();
		this.searchAbortController = controller;
		this.searchStatus = 'loading';

		try {
			const results = await this.provider.search(
				{
					text: text || undefined,
					tag: tag || undefined,
					httpsOnly: this.searchHttpsOnly,
					limit: 30,
					sort: 'clickcount'
				},
				controller.signal
			);
			if (controller.signal.aborted) {
				return;
			}
			this.searchResults = results;
			this.searchStatus = 'ready';
		} catch {
			if (controller.signal.aborted) {
				return;
			}
			this.searchStatus = 'error';
		}
	}

	public async addCustomStation(name: string, url: string): Promise<boolean> {
		this.customError = null;
		const result = createCustomStation({ name, url });
		if (!result.ok) {
			this.customError = result.code;
			return false;
		}

		await this.storage.saveFavorite(result.station);
		this.favorites = await this.storage.getFavorites();
		this.activeGroup = 'favorites';
		void this.updatePreferences({ lastGroup: 'favorites' });
		this.deckTab = 'dial';
		await this.tuneToStation(result.station);
		return true;
	}

	private scheduleSearch(): void {
		if (this.searchDebounceTimer !== null) {
			clearTimeout(this.searchDebounceTimer);
		}
		if (!this.searchQuery.trim() && !this.searchTag.trim()) {
			this.searchAbortController?.abort();
			this.searchResults = [];
			this.searchStatus = 'idle';
			return;
		}
		this.searchDebounceTimer = setTimeout(() => {
			this.searchDebounceTimer = null;
			void this.runSearch();
		}, SEARCH_DEBOUNCE_MS);
	}

	private async playStationNow(station: Station): Promise<void> {
		this.lastRecordedPlayKey = '';
		void this.updatePreferences({ lastStationId: station.id });

		// Trigger audio synchronously within the user gesture stack; count clicks in background.
		const playPromise = this.audio.play(station, station.resolvedUrl ?? station.streamUrl);
		if (station.source === 'radio-browser') {
			void this.provider.resolveStreamUrl(station).catch(() => {});
		}
		await playPromise;
	}

	private async recordRecentStation(station: Station): Promise<void> {
		await this.storage.recordRecent(station);
		this.recents = await this.storage.getRecents();
	}

	private async updatePreferences(patch: Partial<UserPreferences>): Promise<void> {
		const next: UserPreferences = {
			...this.preferences,
			...patch
		};
		this.preferences = next;
		await this.storage.savePreferences(next);
	}

	private async refreshTopPresets(restoredStationId?: string): Promise<void> {
		this.topAbortController?.abort();
		const controller = new AbortController();
		this.topAbortController = controller;
		this.dialLoading = true;

		try {
			const top = await this.provider.getTopStations(16, controller.signal);
			if (controller.signal.aborted || top.length === 0) {
				return;
			}
			const current = this.activeStation;
			this.presets = top;

			if (this.activeGroup === 'featured') {
				if (current) {
					const idx = top.findIndex((item) => item.id === current.id);
					if (idx >= 0) {
						this.currentIndex = idx;
						this.tunedStation = null;
					} else if (this.playbackState.status !== 'idle') {
						this.tunedStation = current;
					} else {
						this.currentIndex = 0;
					}
				} else if (restoredStationId) {
					const idx = top.findIndex((item) => item.id === restoredStationId);
					this.currentIndex = idx >= 0 ? idx : 0;
				}
			}
		} catch {
			// Keep curated HTTPS presets silently when offline or directory unavailable.
		} finally {
			if (!controller.signal.aborted) {
				this.dialLoading = false;
			}
		}
	}
}
