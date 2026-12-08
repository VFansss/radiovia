import type { StationCompatibility, StreamFormat, StreamProtocol } from '../models/station';

const HTTP_PROTOCOLS = new Set(['http:', 'https:']);

function parseHttpUrl(rawUrl: string): URL | null {
	const trimmed = rawUrl.trim();
	if (!trimmed) {
		return null;
	}
	try {
		const parsed = new URL(trimmed);
		return HTTP_PROTOCOLS.has(parsed.protocol) ? parsed : null;
	} catch {
		return null;
	}
}

/** Normalizes and validates an HTTP(S) stream URL, returning empty string if invalid. */
export function normalizeStreamUrl(rawUrl: string): string {
	const parsed = parseHttpUrl(rawUrl);
	if (!parsed) {
		return '';
	}
	// Preserve original path/query except when URL only had root authority without explicit path
	if (parsed.pathname === '/' && !rawUrl.trim().endsWith('/') && !parsed.search && !parsed.hash) {
		return `${parsed.protocol}//${parsed.host}`;
	}
	return parsed.toString();
}

/** Produces a scheme-insensitive canonical key for stream URL deduplication. */
export function canonicalizeStreamUrl(rawUrl: string): string {
	const parsed = parseHttpUrl(rawUrl);
	if (!parsed) {
		return rawUrl.trim().toLowerCase();
	}
	const isDefaultPort =
		(parsed.protocol === 'http:' && parsed.port === '80') ||
		(parsed.protocol === 'https:' && parsed.port === '443');
	const host = isDefaultPort ? parsed.hostname.toLowerCase() : parsed.host.toLowerCase();
	const path = parsed.pathname.replace(/\/+$/, '');
	return `${host}${path}${parsed.search}`;
}

/** Detects whether a stream URL uses HTTPS, HTTP, or an unsupported protocol. */
export function detectStreamProtocol(rawUrl: string): StreamProtocol {
	const parsed = parseHttpUrl(rawUrl);
	if (!parsed) {
		return 'unknown';
	}
	return parsed.protocol === 'https:' ? 'https' : 'http';
}

/** Detects stream format (HLS, playlist, or native audio) from URL pathname. */
export function detectStreamFormat(rawUrl: string): StreamFormat {
	const parsed = parseHttpUrl(rawUrl);
	if (!parsed) {
		return 'unknown';
	}
	const pathname = parsed.pathname.toLowerCase();
	if (pathname.endsWith('.m3u8')) {
		return 'hls';
	}
	if (pathname.endsWith('.pls') || pathname.endsWith('.m3u')) {
		return 'playlist';
	}
	return 'native';
}

/** Classifies whether a URL can play in the current browser security context. */
export function classifyStationCompatibility(
	rawUrl: string,
	isSecureContext: boolean
): StationCompatibility {
	const protocol = detectStreamProtocol(rawUrl);
	if (protocol === 'unknown') {
		return 'invalid';
	}
	if (protocol === 'http' && isSecureContext) {
		return 'mixed-content';
	}
	return 'playable';
}

function appendShoutcastSuffix(url: string): string | null {
	const format = detectStreamFormat(url);
	if (format !== 'native') {
		return null;
	}
	const parsed = parseHttpUrl(url);
	if (!parsed || parsed.search || parsed.hash || parsed.pathname.endsWith('/;')) {
		return null;
	}
	const base = url.replace(/\/+$/, '');
	return `${base}/;`;
}

/** Builds ordered unique candidate URLs for stream playback with Shoutcast `/;` fallback. */
export function buildStreamFallbackUrls(primaryUrl: string, secondaryUrl?: string): string[] {
	const candidates: string[] = [];
	const pushUnique = (candidate: string | null | undefined) => {
		if (!candidate) {
			return;
		}
		const trimmed = candidate.trim();
		if (trimmed && !candidates.includes(trimmed)) {
			candidates.push(trimmed);
		}
	};

	const primary = normalizeStreamUrl(primaryUrl);
	pushUnique(primary);
	if (primary) {
		pushUnique(appendShoutcastSuffix(primary));
	}

	if (secondaryUrl) {
		const secondary = normalizeStreamUrl(secondaryUrl);
		pushUnique(secondary);
		if (secondary) {
			pushUnique(appendShoutcastSuffix(secondary));
		}
	}

	return candidates;
}
