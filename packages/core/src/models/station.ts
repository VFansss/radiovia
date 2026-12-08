/** Network transport protocol of a station stream URL. */
export type StreamProtocol = 'https' | 'http' | 'unknown';

/** Media stream container or playlist format inferred from URL/metadata. */
export type StreamFormat = 'native' | 'hls' | 'playlist' | 'unknown';

/** Origin catalog or user-provided source of a station entry. */
export type StationSource = 'radio-browser' | 'custom' | 'curated';

/** Ordering strategies supported when querying station directories. */
export type StationSearchSort = 'votes' | 'clickcount' | 'name';

/** Browser playback compatibility classification under current security context. */
export type StationCompatibility = 'playable' | 'mixed-content' | 'invalid';

/** Canonical domain model representing a playable radio station. */
export interface Station {
	readonly id: string;
	readonly name: string;
	readonly streamUrl: string;
	readonly resolvedUrl?: string;
	readonly homepage?: string;
	readonly favicon?: string;
	readonly countryCode?: string;
	readonly country?: string;
	readonly language?: string;
	readonly tags: readonly string[];
	readonly codec?: string;
	readonly bitrate?: number;
	readonly votes: number;
	readonly clickCount: number;
	readonly isWorking: boolean;
	readonly isHls: boolean;
	readonly protocol: StreamProtocol;
	readonly format: StreamFormat;
	readonly source: StationSource;
}

/** Query parameters for searching radio stations via a provider. */
export interface StationSearchQuery {
	readonly text?: string;
	readonly tag?: string;
	readonly countryCode?: string;
	readonly language?: string;
	readonly limit?: number;
	readonly offset?: number;
	readonly sort?: StationSearchSort;
	readonly httpsOnly?: boolean;
}
