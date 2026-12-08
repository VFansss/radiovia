import type { BandId, CustomStationErrorCode, PlaybackErrorCode, SkinId } from '@radiovia/core';

/**
 * Centralized English UI copy dictionary (ADR-08).
 * Structured for a mechanical 1:1 migration to `@inlang/paraglide-js` later.
 */
export const MESSAGES = {
	brand: {
		wordmarkLeft: 'radio',
		wordmarkRight: 'via',
		tagline: 'In the beginning, there was radio.'
	},
	controls: {
		play: 'Play',
		stop: 'Stop',
		tuningKnob: 'Tuning dial',
		tuningKnobHint: 'Turn to tune stations, press Enter to play or pause',
		volume: 'Volume',
		mute: 'Mute',
		unmute: 'Unmute',
		favoriteAdd: 'Save to dial',
		favoriteRemove: 'Remove from dial',
		clickSoundOn: 'Dial click sound on',
		clickSoundOff: 'Dial click sound off',
		retry: 'Retry',
		nextStation: 'Next station',
		skinLabel: 'Appearance'
	},
	skins: {
		'braun-ivory': 'Daylight Ivory',
		'walnut-evening': 'Evening Walnut'
	} satisfies Record<SkinId, string>,
	bands: {
		listen: {
			label: 'Listen',
			subtitle: 'Instant playback, favorites & search'
		},
		travel: {
			label: 'Travel',
			subtitle: 'Global discovery by region — Phase 2'
		},
		relax: {
			label: 'Relax',
			subtitle: 'Native ambient soundscapes — Phase 2'
		},
		friends: {
			label: 'Friends',
			subtitle: 'Shared tuning rooms — Future'
		},
		server: {
			label: 'Server',
			subtitle: 'Self-hosted music libraries — Future'
		}
	} satisfies Record<BandId, { readonly label: string; readonly subtitle: string }>,
	bandPreview: {
		travelBody:
			'Wander across countries and local community broadcasts without leaving the dial. Arriving in Phase 2.',
		relaxBody:
			'Rain, warm embers, ocean waves, and room tone woven directly into the radio. Arriving in Phase 2.',
		backToListen: 'Return to Listen band'
	},
	status: {
		idle: 'Standby',
		loading: 'Tuning…',
		playing: 'On Air',
		buffering: 'Buffering…',
		error: 'Signal Lost',
		noStation: 'Turn the dial to pick a station',
		presetBadge: 'Preset',
		favoriteBadge: 'Saved',
		hlsBadge: 'HLS',
		httpFlagBadge: 'HTTP stream'
	},
	playbackErrors: {
		STREAM_UNREACHABLE: 'Station stream did not respond. Try again or turn to the next station.',
		MIXED_CONTENT_BLOCKED:
			'This station only broadcasts over HTTP, which HTTPS browsers block. Try another station.',
		DECODE_ERROR: 'Audio stream could not be decoded in this browser.',
		UNSUPPORTED_FORMAT: 'Stream format is not supported by this browser.',
		OFFLINE: 'You appear to be offline. Check your connection and retry.',
		AUTOPLAY_BLOCKED: 'Browser paused automatic audio. Press Play to start listening.',
		UNKNOWN: 'Playback stopped unexpectedly. Try retrying or switching stations.'
	} satisfies Record<PlaybackErrorCode, string>,
	deck: {
		tabs: {
			dial: 'Dial',
			recent: 'Recent',
			search: 'Search',
			custom: 'URL'
		},
		dialEmpty: 'Loading initial stations for your dial…',
		recentEmpty: 'Stations you listen to will appear here automatically.',
		searchPlaceholder: 'Search stations by name…',
		searchLoading: 'Searching Radio Browser…',
		searchFailed: 'Could not reach Radio Browser right now.',
		searchEmpty: 'No matching HTTPS-compatible stations found. Try a broader term or tag.',
		searchPrompt: 'Search thousands of stations or pick a genre below.',
		searchRetry: 'Search again',
		httpsOnlyToggle: 'HTTPS playable only',
		tags: ['jazz', 'ambient', 'classical', 'electronic', 'indie', 'news', 'chillout', 'folk'],
		customTitle: 'Add a direct stream URL',
		customNameLabel: 'Station name',
		customNamePlaceholder: 'e.g. Late Night Jazz',
		customUrlLabel: 'Stream URL',
		customUrlPlaceholder: 'https://stream.example.com/live.mp3',
		customSubmit: 'Save & tune',
		customHttpNote: 'Note: HTTPS apps can only play HTTPS streams directly in the browser.'
	},
	customErrors: {
		INVALID_NAME: 'Enter a station name.',
		INVALID_URL: 'Enter a valid stream URL.',
		UNSUPPORTED_PROTOCOL: 'Only http:// and https:// stream URLs are supported.'
	} satisfies Record<CustomStationErrorCode, string>
} as const;
