import type { Station } from '../models/station';
import { detectStreamFormat, detectStreamProtocol, normalizeStreamUrl } from './stream';

/** Typed validation failure codes for custom station creation (ADR-08). */
export type CustomStationErrorCode = 'INVALID_NAME' | 'INVALID_URL' | 'UNSUPPORTED_PROTOCOL';

/** Input required to build a user-supplied custom station. */
export interface CustomStationInput {
	readonly id?: string;
	readonly name: string;
	readonly url: string;
	readonly tags?: readonly string[];
}

/** Result union returned by `createCustomStation`. */
export type CustomStationResult =
	| { readonly ok: true; readonly station: Station }
	| { readonly ok: false; readonly code: CustomStationErrorCode };

function generateCustomId(url: string): string {
	const uuid = globalThis.crypto?.randomUUID?.();
	if (uuid) {
		return `custom-${uuid}`;
	}
	let hash = 0;
	for (let i = 0; i < url.length; i++) {
		hash = (hash * 31 + url.charCodeAt(i)) >>> 0;
	}
	return `custom-${hash.toString(36)}`;
}

/** Validates user-supplied station name and stream URL into a `Station`. */
export function createCustomStation(input: CustomStationInput): CustomStationResult {
	const name = input.name.trim();
	if (!name) {
		return { ok: false, code: 'INVALID_NAME' };
	}

	const rawUrl = input.url.trim();
	let parsed: URL;
	try {
		parsed = new URL(rawUrl);
	} catch {
		return { ok: false, code: 'INVALID_URL' };
	}

	if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
		return { ok: false, code: 'UNSUPPORTED_PROTOCOL' };
	}

	const streamUrl = normalizeStreamUrl(rawUrl) || parsed.toString();
	const format = detectStreamFormat(streamUrl);
	const protocol = detectStreamProtocol(streamUrl);
	const tags = (input.tags ?? [])
		.map((tag) => tag.trim().toLowerCase())
		.filter((tag) => tag.length > 0);

	return {
		ok: true,
		station: {
			id: input.id ?? generateCustomId(streamUrl),
			name,
			streamUrl,
			tags,
			votes: 0,
			clickCount: 0,
			isWorking: true,
			isHls: format === 'hls',
			protocol,
			format,
			source: 'custom'
		}
	};
}
