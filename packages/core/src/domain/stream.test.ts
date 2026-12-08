import { describe, expect, test } from 'bun:test';
import {
	buildStreamFallbackUrls,
	canonicalizeStreamUrl,
	classifyStationCompatibility,
	detectStreamFormat,
	detectStreamProtocol,
	normalizeStreamUrl
} from './stream';

describe('stream helpers', () => {
	test('normalizeStreamUrl trims valid http/https URLs and rejects invalid/non-http schemes', () => {
		expect(normalizeStreamUrl('  HTTPS://Stream.Example.COM/live.mp3  ')).toBe(
			'https://stream.example.com/live.mp3'
		);
		expect(normalizeStreamUrl('http://198.51.100.10:8000/stream')).toBe(
			'http://198.51.100.10:8000/stream'
		);
		expect(normalizeStreamUrl('ftp://example.com/audio.mp3')).toBe('');
		expect(normalizeStreamUrl('javascript:alert(1)')).toBe('');
		expect(normalizeStreamUrl('not a url')).toBe('');
	});

	test('canonicalizeStreamUrl ignores scheme differences, default ports, and trailing slashes', () => {
		expect(canonicalizeStreamUrl('http://Radio.Example.com:80/stream/')).toBe(
			'radio.example.com/stream'
		);
		expect(canonicalizeStreamUrl('https://radio.example.com:443/stream')).toBe(
			'radio.example.com/stream'
		);
	});

	test('detectStreamProtocol identifies https, http, and unknown', () => {
		expect(detectStreamProtocol('https://icecast.org/stream.ogg')).toBe('https');
		expect(detectStreamProtocol('http://icecast.org/stream.ogg')).toBe('http');
		expect(detectStreamProtocol('rtsp://example.com/live')).toBe('unknown');
	});

	test('detectStreamFormat identifies hls with query strings, playlists, and native audio', () => {
		expect(detectStreamFormat('https://cdn.example.com/live/master.m3u8?token=xyz')).toBe('hls');
		expect(detectStreamFormat('https://cdn.example.com/listen.pls')).toBe('playlist');
		expect(detectStreamFormat('https://cdn.example.com/listen.M3U')).toBe('playlist');
		expect(detectStreamFormat('https://cdn.example.com/radio-mp3')).toBe('native');
		expect(detectStreamFormat('invalid')).toBe('unknown');
	});

	test('classifyStationCompatibility flags http streams in secure contexts as mixed-content', () => {
		expect(classifyStationCompatibility('https://stream.example.com/live', true)).toBe('playable');
		expect(classifyStationCompatibility('http://stream.example.com/live', true)).toBe(
			'mixed-content'
		);
		expect(classifyStationCompatibility('http://stream.example.com/live', false)).toBe('playable');
		expect(classifyStationCompatibility('notaurl', true)).toBe('invalid');
	});

	test('buildStreamFallbackUrls includes Shoutcast /; and secondary fallback without duplicates', () => {
		expect(
			buildStreamFallbackUrls('https://ice.example.com:8000', 'https://backup.example.com/live')
		).toEqual([
			'https://ice.example.com:8000',
			'https://ice.example.com:8000/;',
			'https://backup.example.com/live',
			'https://backup.example.com/live/;'
		]);

		expect(buildStreamFallbackUrls('https://cdn.example.com/master.m3u8')).toEqual([
			'https://cdn.example.com/master.m3u8'
		]);

		expect(
			buildStreamFallbackUrls('https://ice.example.com/;', 'https://ice.example.com/;')
		).toEqual(['https://ice.example.com/;']);
	});
});
