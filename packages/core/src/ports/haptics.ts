/** Platform tactile & mechanical acoustic feedback boundary. */
export interface HapticsAdapter {
	detent(): void;
	bandSwitch(): void;
	impact(): void;
	setHapticsEnabled(enabled: boolean): void;
	setSoundEnabled(enabled: boolean): void;
}
