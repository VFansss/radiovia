import { describe, expect, test } from 'bun:test';
import type { Station } from '../models/station';
import { deduplicateStations, scoreStationQuality } from './deduplicate';

function makeStation(overrides: Partial<Station> = {}): Station {
	return {
		id: 'st-1',
		name: 'Radio Swiss Jazz',
		streamUrl: 'https://stream.srg-ssr.ch/m/rsj/mp3_128',
		tags: ['jazz'],
		votes: 100,
		clickCount: 500,
		isWorking: true,
		isHls: false,
		protocol: 'https',
		format: 'native',
		source: 'radio-browser',
		countryCode: 'CH',
		bitrate: 128,
		...overrides
	};
}

describe('station deduplication', () => {
	test('prefers working HTTPS stream over HTTP duplicate with same canonical URL', () => {
		const httpCopy = makeStation({
			id: 'st-http',
			streamUrl: 'http://stream.srg-ssr.ch/m/rsj/mp3_128/',
			protocol: 'http',
			votes: 900
		});
		const httpsCopy = makeStation({
			id: 'st-https',
			streamUrl: 'https://stream.srg-ssr.ch/m/rsj/mp3_128',
			protocol: 'https',
			votes: 10
		});

		const result = deduplicateStations([httpCopy, httpsCopy]);
		expect(result).toHaveLength(1);
		expect(result[0]?.id).toBe('st-https');
	});

	test('collapses same station name and country code keeping higher quality working stream', () => {
		const brokenLow = makeStation({
			id: 'low',
			name: '  Radio   Swiss Jazz ',
			streamUrl: 'https://cdn1.example.com/low',
			isWorking: false,
			bitrate: 64
		});
		const workingHigh = makeStation({
			id: 'high',
			name: 'Radio Swiss Jazz',
			streamUrl: 'https://cdn2.example.com/high',
			isWorking: true,
			bitrate: 192
		});

		const result = deduplicateStations([brokenLow, workingHigh]);
		expect(result).toHaveLength(1);
		expect(result[0]?.id).toBe('high');
	});

	test('keeps distinct stations even if in the same country', () => {
		const jazz = makeStation({ id: '1', name: 'Radio Swiss Jazz' });
		const pop = makeStation({
			id: '2',
			name: 'Radio Swiss Pop',
			streamUrl: 'https://stream.srg-ssr.ch/m/rsp/mp3_128'
		});

		const result = deduplicateStations([jazz, pop]);
		expect(result).toHaveLength(2);
	});

	test('scoreStationQuality rewards working HTTPS native streams with higher bitrate', () => {
		const strong = makeStation({ isWorking: true, protocol: 'https', bitrate: 256 });
		const weak = makeStation({ isWorking: false, protocol: 'http', bitrate: 64 });
		expect(scoreStationQuality(strong)).toBeGreaterThan(scoreStationQuality(weak));
	});
});
