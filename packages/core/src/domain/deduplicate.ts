import type { Station } from '../models/station';
import { canonicalizeStreamUrl } from './stream';

function normalizeStationKey(name: string, countryCode?: string): string {
	const normalizedName = name.trim().toLowerCase().replace(/\s+/g, ' ');
	const normalizedCountry = (countryCode ?? '').trim().toUpperCase();
	return `${normalizedName}::${normalizedCountry}`;
}

/** Computes a deterministic quality score favoring reliable HTTPS streams. */
export function scoreStationQuality(station: Station): number {
	let score = 0;
	if (station.isWorking) {
		score += 1000;
	}
	if (station.protocol === 'https') {
		score += 500;
	}
	if (station.format === 'native' || station.format === 'hls') {
		score += 100;
	}
	if (station.bitrate && station.bitrate > 0) {
		score += Math.min(station.bitrate, 320);
	}
	if (station.votes > 0) {
		score += Math.min(Math.log10(station.votes + 1) * 40, 200);
	}
	return score;
}

/**
 * Deduplicates stations by canonical stream URL and normalized `(name, countryCode)`,
 * retaining the highest-scoring candidate at the position of first appearance.
 */
export function deduplicateStations(stations: readonly Station[]): Station[] {
	const orderedKeys: string[] = [];
	const urlToPrimaryKey = new Map<string, string>();
	const nameToPrimaryKey = new Map<string, string>();
	const bestByPrimaryKey = new Map<string, Station>();

	for (const station of stations) {
		const urlKey = canonicalizeStreamUrl(station.streamUrl);
		const nameKey = normalizeStationKey(station.name, station.countryCode);

		const existingKey =
			urlToPrimaryKey.get(urlKey) ??
			(station.name.trim().length > 0 ? nameToPrimaryKey.get(nameKey) : undefined);

		if (existingKey === undefined) {
			const primaryKey = urlKey || nameKey;
			orderedKeys.push(primaryKey);
			bestByPrimaryKey.set(primaryKey, station);
			if (urlKey) {
				urlToPrimaryKey.set(urlKey, primaryKey);
			}
			if (station.name.trim().length > 0) {
				nameToPrimaryKey.set(nameKey, primaryKey);
			}
			continue;
		}

		if (urlKey) {
			urlToPrimaryKey.set(urlKey, existingKey);
		}
		if (station.name.trim().length > 0) {
			nameToPrimaryKey.set(nameKey, existingKey);
		}

		const currentBest = bestByPrimaryKey.get(existingKey);
		if (!currentBest || scoreStationQuality(station) > scoreStationQuality(currentBest)) {
			bestByPrimaryKey.set(existingKey, station);
		}
	}

	const result: Station[] = [];
	for (const key of orderedKeys) {
		const item = bestByPrimaryKey.get(key);
		if (item) {
			result.push(item);
		}
	}
	return result;
}
