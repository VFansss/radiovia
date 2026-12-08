import type { HapticsAdapter } from '@radiovia/core';

export interface CapacitorHapticsBridge {
	selectionChanged?(): Promise<void> | void;
	impact?(options?: { style?: string }): Promise<void> | void;
}

export interface WebHapticsOptions {
	readonly hapticsEnabled?: boolean;
	readonly soundEnabled?: boolean;
	readonly vibrateFn?: (pattern: number) => void;
	readonly createAudioContext?: () => AudioContext | null;
	readonly capacitorHaptics?: CapacitorHapticsBridge | null;
}

interface ClickProfile {
	readonly startFreq: number;
	readonly endFreq: number;
	readonly durationSec: number;
	readonly gain: number;
}

const DETENT_PROFILE: ClickProfile = {
	startFreq: 1650,
	endFreq: 520,
	durationSec: 0.014,
	gain: 0.075
};

const BAND_SWITCH_PROFILE: ClickProfile = {
	startFreq: 1100,
	endFreq: 340,
	durationSec: 0.022,
	gain: 0.1
};

const IMPACT_PROFILE: ClickProfile = {
	startFreq: 1350,
	endFreq: 460,
	durationSec: 0.016,
	gain: 0.08
};

function defaultCreateAudioContext(): AudioContext | null {
	if (typeof globalThis.window === 'undefined') {
		return null;
	}
	const Ctx =
		globalThis.AudioContext ??
		(globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
	if (!Ctx) {
		return null;
	}
	try {
		return new Ctx();
	} catch {
		return null;
	}
}

/**
 * Progressive-enhancement haptics + mechanical acoustic click synthesizer:
 * 1. Capacitor native haptics hook (Phase 3 ready)
 * 2. `navigator.vibrate()` fallback on mobile browsers
 * 3. Lightweight synthesized Web Audio mechanical detent click everywhere
 */
export class WebHapticsAdapter implements HapticsAdapter {
	private hapticsEnabled: boolean;
	private soundEnabled: boolean;
	private readonly vibrateFn: (pattern: number) => void;
	private readonly createAudioContext: () => AudioContext | null;
	private readonly capacitorHaptics: CapacitorHapticsBridge | null;
	private audioCtx: AudioContext | null = null;

	public constructor(options: WebHapticsOptions = {}) {
		this.hapticsEnabled = options.hapticsEnabled ?? true;
		this.soundEnabled = options.soundEnabled ?? true;
		this.vibrateFn =
			options.vibrateFn ??
			((ms: number) => {
				const nav = globalThis.navigator as
					(Navigator & { userActivation?: { hasBeenActive?: boolean } }) | undefined;
				if (typeof nav?.vibrate === 'function' && nav.userActivation?.hasBeenActive !== false) {
					nav.vibrate(ms);
				}
			});
		this.createAudioContext = options.createAudioContext ?? defaultCreateAudioContext;
		this.capacitorHaptics = options.capacitorHaptics ?? null;
	}

	public setHapticsEnabled(enabled: boolean): void {
		this.hapticsEnabled = enabled;
	}

	public setSoundEnabled(enabled: boolean): void {
		this.soundEnabled = enabled;
	}

	public detent(): void {
		if (this.hapticsEnabled) {
			if (this.capacitorHaptics?.selectionChanged) {
				void Promise.resolve(this.capacitorHaptics.selectionChanged()).catch(() => {});
			} else {
				this.vibrateFn(8);
			}
		}
		if (this.soundEnabled) {
			this.playClick(DETENT_PROFILE);
		}
	}

	public bandSwitch(): void {
		if (this.hapticsEnabled) {
			if (this.capacitorHaptics?.impact) {
				void Promise.resolve(this.capacitorHaptics.impact({ style: 'MEDIUM' })).catch(() => {});
			} else {
				this.vibrateFn(14);
			}
		}
		if (this.soundEnabled) {
			this.playClick(BAND_SWITCH_PROFILE);
		}
	}

	public impact(): void {
		if (this.hapticsEnabled) {
			if (this.capacitorHaptics?.impact) {
				void Promise.resolve(this.capacitorHaptics.impact({ style: 'LIGHT' })).catch(() => {});
			} else {
				this.vibrateFn(10);
			}
		}
		if (this.soundEnabled) {
			this.playClick(IMPACT_PROFILE);
		}
	}

	private playClick(profile: ClickProfile): void {
		try {
			this.audioCtx ??= this.createAudioContext();
			const ctx = this.audioCtx;
			if (!ctx) {
				return;
			}
			if (ctx.state === 'suspended') {
				void ctx.resume().catch(() => {});
			}

			const now = ctx.currentTime;
			const osc = ctx.createOscillator();
			const filter = ctx.createBiquadFilter();
			const gain = ctx.createGain();

			osc.type = 'triangle';
			osc.frequency.setValueAtTime(profile.startFreq, now);
			osc.frequency.exponentialRampToValueAtTime(profile.endFreq, now + profile.durationSec);

			filter.type = 'bandpass';
			filter.frequency.setValueAtTime(profile.startFreq * 0.9, now);
			filter.Q.setValueAtTime(2.4, now);

			gain.gain.setValueAtTime(0.0001, now);
			gain.gain.exponentialRampToValueAtTime(profile.gain, now + 0.0015);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + profile.durationSec);

			osc.connect(filter);
			filter.connect(gain);
			gain.connect(ctx.destination);

			osc.start(now);
			osc.stop(now + profile.durationSec + 0.004);
		} catch {
			// Ignore browser audio context restrictions gracefully.
		}
	}
}
