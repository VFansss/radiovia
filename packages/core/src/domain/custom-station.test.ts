import { describe, expect, test } from 'bun:test';
import { createCustomStation } from './custom-station';

describe('createCustomStation', () => {
	test('creates a valid custom HTTPS HLS station', () => {
		const res = createCustomStation({
			id: 'custom-1',
			name: '  FIP Electro  ',
			url: 'https://icecast.radiofrance.fr/fipelectro-midfi.mp3',
			tags: ['electronic', 'eclectic']
		});

		expect(res.ok).toBe(true);
		if (res.ok) {
			expect(res.station.id).toBe('custom-1');
			expect(res.station.name).toBe('FIP Electro');
			expect(res.station.protocol).toBe('https');
			expect(res.station.format).toBe('native');
			expect(res.station.source).toBe('custom');
			expect(res.station.tags).toEqual(['electronic', 'eclectic']);
		}
	});

	test('returns typed validation errors without UI copy', () => {
		expect(createCustomStation({ name: '   ', url: 'https://example.com/a.mp3' })).toEqual({
			ok: false,
			code: 'INVALID_NAME'
		});
		expect(createCustomStation({ name: 'Test', url: 'not-a-url' })).toEqual({
			ok: false,
			code: 'INVALID_URL'
		});
		expect(createCustomStation({ name: 'Test', url: 'ftp://example.com/a.mp3' })).toEqual({
			ok: false,
			code: 'UNSUPPORTED_PROTOCOL'
		});
	});
});
