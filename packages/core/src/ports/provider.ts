import type { Station, StationSearchQuery } from '../models/station';

/** Swappable radio directory/catalog provider port (ADR-03). */
export interface RadioProvider {
	readonly id: string;
	search(query: StationSearchQuery, signal?: AbortSignal): Promise<Station[]>;
	getTopStations(limit?: number, signal?: AbortSignal): Promise<Station[]>;
	getByIds(ids: readonly string[], signal?: AbortSignal): Promise<Station[]>;
	resolveStreamUrl(station: Station, signal?: AbortSignal): Promise<string>;
}
