import { deduplicateStations } from '../domain/deduplicate';
import { detectStreamFormat, detectStreamProtocol, normalizeStreamUrl } from '../domain/stream';
import type { Station, StationSearchQuery } from '../models/station';
import type { RadioProvider } from '../ports/provider';

const DEFAULT_FALLBACK_BASE_URL = 'https://all.api.radio-browser.info';

/** Minimal fetch signature injected into `RadioBrowserProvider` for testability. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface RadioBrowserServerEntry {
	readonly name?: string;
}

interface RadioBrowserRawStation {
	readonly stationuuid?: string;
	readonly name?: string;
	readonly url?: string;
	readonly url_resolved?: string;
	readonly homepage?: string;
	readonly favicon?: string;
	readonly countrycode?: string;
	readonly country?: string;
	readonly language?: string;
	readonly tags?: string;
	readonly codec?: string;
	readonly bitrate?: number;
	readonly votes?: number;
	readonly clickcount?: number;
	readonly lastcheckok?: number;
	readonly hls?: number;
}

interface RadioBrowserResolveResult {
	readonly ok?: boolean | string;
	readonly url?: string;
}

/** Configuration options for `RadioBrowserProvider`. */
export interface RadioBrowserOptions {
	readonly fetchFn?: FetchLike;
	readonly fallbackBaseUrl?: string;
	readonly randomFn?: () => number;
}

function parseTags(rawTags?: string): string[] {
	if (!rawTags) {
		return [];
	}
	const unique: string[] = [];
	for (const part of rawTags.split(',')) {
		const normalized = part.trim().toLowerCase();
		if (normalized && !unique.includes(normalized)) {
			unique.push(normalized);
		}
	}
	return unique.slice(0, 8);
}

function optionalTrimmed(value?: string): string | undefined {
	const trimmed = value?.trim();
	return trimmed ? trimmed : undefined;
}

/** Maps a raw Radio Browser JSON object into a canonical `Station` (or `null` if unplayable). */
export function mapRadioBrowserStation(raw: RadioBrowserRawStation): Station | null {
	const id = optionalTrimmed(raw.stationuuid);
	const name = optionalTrimmed(raw.name);
	if (!id || !name) {
		return null;
	}

	const primaryCandidate = normalizeStreamUrl(raw.url_resolved ?? '');
	const fallbackCandidate = normalizeStreamUrl(raw.url ?? '');
	const streamUrl = primaryCandidate || fallbackCandidate;
	if (!streamUrl) {
		return null;
	}

	const format = detectStreamFormat(streamUrl);
	const protocol = detectStreamProtocol(streamUrl);
	if (protocol === 'unknown') {
		return null;
	}

	const resolvedUrl =
		primaryCandidate && fallbackCandidate && primaryCandidate !== fallbackCandidate
			? primaryCandidate
			: undefined;

	return {
		id,
		name,
		streamUrl,
		resolvedUrl,
		homepage: optionalTrimmed(raw.homepage),
		favicon: optionalTrimmed(raw.favicon),
		countryCode: optionalTrimmed(raw.countrycode)?.toUpperCase(),
		country: optionalTrimmed(raw.country),
		language: optionalTrimmed(raw.language),
		tags: parseTags(raw.tags),
		codec: optionalTrimmed(raw.codec)?.toUpperCase(),
		bitrate: typeof raw.bitrate === 'number' && raw.bitrate > 0 ? raw.bitrate : undefined,
		votes: typeof raw.votes === 'number' && raw.votes > 0 ? raw.votes : 0,
		clickCount: typeof raw.clickcount === 'number' && raw.clickcount > 0 ? raw.clickcount : 0,
		isWorking: raw.lastcheckok !== 0,
		isHls: raw.hls === 1 || format === 'hls',
		protocol,
		format,
		source: 'radio-browser'
	};
}

/**
 * Community Radio Browser directory provider with mirror discovery, failover,
 * CORS-safe form requests, and canonical deduplication.
 */
export class RadioBrowserProvider implements RadioProvider {
	public readonly id = 'radio-browser';

	private readonly fetchFn: FetchLike;
	private readonly fallbackBaseUrl: string;
	private readonly randomFn: () => number;
	private cachedMirrors: string[] | null = null;
	private mirrorPromise: Promise<string[]> | null = null;

	public constructor(options: RadioBrowserOptions = {}) {
		this.fetchFn =
			options.fetchFn ?? ((input: string, init?: RequestInit) => globalThis.fetch(input, init));
		this.fallbackBaseUrl = (options.fallbackBaseUrl ?? DEFAULT_FALLBACK_BASE_URL).replace(
			/\/+$/,
			''
		);
		this.randomFn = options.randomFn ?? Math.random;
	}

	public async search(query: StationSearchQuery, signal?: AbortSignal): Promise<Station[]> {
		const params = new URLSearchParams();
		const limit = Math.max(1, Math.min(query.limit ?? 30, 100));
		const offset = Math.max(0, query.offset ?? 0);
		const sort = query.sort ?? 'clickcount';

		params.set('hidebroken', 'true');
		params.set('limit', String(limit));
		params.set('offset', String(offset));
		params.set('order', sort);
		params.set('reverse', sort === 'name' ? 'false' : 'true');

		if (query.text?.trim()) {
			params.set('name', query.text.trim());
		}
		if (query.tag?.trim()) {
			params.set('tag', query.tag.trim().toLowerCase());
		}
		if (query.countryCode?.trim()) {
			params.set('countrycode', query.countryCode.trim().toUpperCase());
		}
		if (query.language?.trim()) {
			params.set('language', query.language.trim().toLowerCase());
		}

		const rawList = await this.requestJson<RadioBrowserRawStation[]>('/json/stations/search', {
			method: 'POST',
			headers: {
				'content-type': 'application/x-www-form-urlencoded'
			},
			body: params.toString(),
			signal
		});

		const mapped: Station[] = [];
		for (const item of rawList) {
			const station = mapRadioBrowserStation(item);
			if (station && (!query.httpsOnly || station.protocol === 'https')) {
				mapped.push(station);
			}
		}

		return deduplicateStations(mapped);
	}

	public async getTopStations(limit = 16, signal?: AbortSignal): Promise<Station[]> {
		const safeLimit = Math.max(1, Math.min(limit, 60));
		const candidates = await this.search(
			{
				limit: Math.min(safeLimit * 2, 100),
				sort: 'votes',
				httpsOnly: true
			},
			signal
		);
		return candidates.filter((station) => station.isWorking).slice(0, safeLimit);
	}

	public async getByIds(ids: readonly string[], signal?: AbortSignal): Promise<Station[]> {
		const cleanIds = ids.map((id) => id.trim()).filter((id) => id.length > 0);
		if (cleanIds.length === 0) {
			return [];
		}

		const path =
			cleanIds.length === 1
				? `/json/stations/byuuid/${encodeURIComponent(cleanIds[0]!)}`
				: `/json/stations/byuuid?uuids=${encodeURIComponent(cleanIds.join(','))}`;

		const rawList = await this.requestJson<RadioBrowserRawStation[]>(path, { signal });
		const mapped: Station[] = [];
		for (const item of rawList) {
			const station = mapRadioBrowserStation(item);
			if (station) {
				mapped.push(station);
			}
		}
		return deduplicateStations(mapped);
	}

	public async resolveStreamUrl(station: Station, signal?: AbortSignal): Promise<string> {
		const fallback = station.resolvedUrl ?? station.streamUrl;
		if (station.source !== 'radio-browser') {
			return fallback;
		}

		try {
			const data = await this.requestJson<RadioBrowserResolveResult>(
				`/json/url/${encodeURIComponent(station.id)}`,
				{ signal }
			);
			const isOk = data.ok === true || data.ok === 'true';
			const candidate = isOk && data.url ? normalizeStreamUrl(data.url) : '';
			return candidate || fallback;
		} catch (error) {
			if (signal?.aborted) {
				throw error;
			}
			return fallback;
		}
	}

	private async getCandidateBaseUrls(signal?: AbortSignal): Promise<string[]> {
		if (!this.cachedMirrors) {
			this.mirrorPromise ??= this.discoverMirrors(signal);
			try {
				this.cachedMirrors = await this.mirrorPromise;
			} finally {
				this.mirrorPromise = null;
			}
		}

		const list = [...this.cachedMirrors];
		if (!list.includes(this.fallbackBaseUrl)) {
			list.push(this.fallbackBaseUrl);
		}
		return list;
	}

	private async discoverMirrors(signal?: AbortSignal): Promise<string[]> {
		try {
			const response = await this.fetchFn(`${this.fallbackBaseUrl}/json/servers`, { signal });
			if (!response.ok) {
				return [this.fallbackBaseUrl];
			}
			const servers = (await response.json()) as RadioBrowserServerEntry[];
			const urls: string[] = [];
			for (const entry of servers) {
				const host = entry.name?.trim();
				if (!host) {
					continue;
				}
				const candidate = `https://${host.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`;
				if (!urls.includes(candidate)) {
					urls.push(candidate);
				}
			}
			if (urls.length === 0) {
				return [this.fallbackBaseUrl];
			}
			// Fisher-Yates shuffle using injectable randomFn
			for (let i = urls.length - 1; i > 0; i--) {
				const j = Math.floor(this.randomFn() * (i + 1));
				const current = urls[i];
				const swap = urls[j];
				if (current !== undefined && swap !== undefined) {
					urls[i] = swap;
					urls[j] = current;
				}
			}
			return urls;
		} catch {
			return [this.fallbackBaseUrl];
		}
	}

	private async requestJson<T>(path: string, init?: RequestInit): Promise<T> {
		const baseUrls = await this.getCandidateBaseUrls(init?.signal ?? undefined);
		let lastError: unknown;

		for (const baseUrl of baseUrls) {
			if (init?.signal?.aborted) {
				throw init.signal.reason ?? new Error('Aborted');
			}
			try {
				const response = await this.fetchFn(`${baseUrl}${path}`, init);
				if (!response.ok) {
					throw new Error(`HTTP ${response.status} from ${baseUrl}`);
				}
				return (await response.json()) as T;
			} catch (error) {
				if (init?.signal?.aborted) {
					throw error;
				}
				lastError = error;
			}
		}

		this.cachedMirrors = null;
		throw lastError instanceof Error ? lastError : new Error('All Radio Browser mirrors failed');
	}
}
