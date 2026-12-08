/** Physical band identifier inside Radiovia. */
export type BandId = 'listen' | 'travel' | 'relax' | 'friends' | 'server';

/** Metadata describing one radio band on the hardware band switch. */
export interface BandDefinition {
	readonly id: BandId;
	readonly enabled: boolean;
	readonly phase: number;
}

/** Bands exposed by the physical band switch in Phase 1. */
export const DEFAULT_BANDS: readonly BandDefinition[] = [
	{ id: 'listen', enabled: true, phase: 1 },
	{ id: 'travel', enabled: false, phase: 2 },
	{ id: 'relax', enabled: false, phase: 2 }
];
