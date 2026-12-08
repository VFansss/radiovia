import { describe, expect, test } from 'bun:test';
import { WebHapticsAdapter } from './haptics-web';

function createFakeAudioContext() {
	let started = 0;
	const ctx = {
		currentTime: 0,
		state: 'running',
		destination: {},
		resume: async () => {},
		createOscillator: () => ({
			type: 'sine',
			frequency: {
				setValueAtTime: () => {},
				exponentialRampToValueAtTime: () => {}
			},
			connect: () => {},
			start: () => {
				started += 1;
			},
			stop: () => {}
		}),
		createBiquadFilter: () => ({
			type: 'bandpass',
			frequency: { setValueAtTime: () => {} },
			Q: { setValueAtTime: () => {} },
			connect: () => {}
		}),
		createGain: () => ({
			gain: {
				setValueAtTime: () => {},
				exponentialRampToValueAtTime: () => {}
			},
			connect: () => {}
		})
	};

	return {
		ctx: ctx as unknown as AudioContext,
		getStartedCount: () => started
	};
}

describe('WebHapticsAdapter', () => {
	test('fires vibration and synthesized click respecting toggles', () => {
		const vibrations: number[] = [];
		const fakeAudio = createFakeAudioContext();

		const haptics = new WebHapticsAdapter({
			vibrateFn: (ms) => vibrations.push(ms),
			createAudioContext: () => fakeAudio.ctx
		});

		haptics.detent();
		haptics.bandSwitch();
		expect(vibrations).toEqual([8, 14]);
		expect(fakeAudio.getStartedCount()).toBe(2);

		haptics.setSoundEnabled(false);
		haptics.detent();
		expect(vibrations).toEqual([8, 14, 8]);
		expect(fakeAudio.getStartedCount()).toBe(2);

		haptics.setHapticsEnabled(false);
		haptics.bandSwitch();
		expect(vibrations).toEqual([8, 14, 8]);
	});

	test('prefers Capacitor native hook when provided', () => {
		const events: string[] = [];
		const haptics = new WebHapticsAdapter({
			vibrateFn: () => events.push('vibrate'),
			createAudioContext: () => null,
			capacitorHaptics: {
				selectionChanged: () => {
					events.push('native-selection');
				},
				impact: (opts) => {
					events.push(`native-impact:${opts?.style ?? ''}`);
				}
			}
		});

		haptics.detent();
		haptics.bandSwitch();
		haptics.impact();
		expect(events).toEqual(['native-selection', 'native-impact:MEDIUM', 'native-impact:LIGHT']);
	});
});
