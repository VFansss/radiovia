import type { DialGroupId } from '../models/favorite';

/** Default station groups cycled when pressing the push-encoder rotary knob. */
export const DEFAULT_DIAL_GROUPS: readonly DialGroupId[] = ['featured', 'favorites', 'recent'];

/** Cycles forward through available station groups, wrapping to the first entry. */
export function cycleDialGroup(
	current: DialGroupId,
	groups: readonly DialGroupId[] = DEFAULT_DIAL_GROUPS
): DialGroupId {
	if (groups.length === 0) {
		return current;
	}
	const idx = groups.indexOf(current);
	if (idx < 0) {
		return groups[0]!;
	}
	return groups[(idx + 1) % groups.length]!;
}

/** Result of applying a rotational angle delta across physical dial detents. */
export interface DialDetentResult {
	readonly steps: number;
	readonly remainderDegrees: number;
}

/** Steps a dial station index forward or backward with optional wrap-around. */
export function stepDialIndex(
	currentIndex: number,
	deltaSteps: number,
	count: number,
	wrap = true
): number {
	if (count <= 0) {
		return 0;
	}
	if (wrap) {
		const rem = (currentIndex + deltaSteps) % count;
		const wrapped = rem < 0 ? rem + count : rem;
		return wrapped === 0 ? 0 : wrapped;
	}
	const clamped = Math.max(0, Math.min(count - 1, currentIndex + deltaSteps));
	return clamped === 0 ? 0 : clamped;
}

/**
 * Accumulates rotational degrees and yields whole detent steps plus remaining angle.
 * Guarantees `-0` is normalized to `0`.
 */
export function consumeDialDelta(
	accumulatedDegrees: number,
	deltaDegrees: number,
	degreesPerDetent = 18
): DialDetentResult {
	const safeDetent = degreesPerDetent > 0 ? degreesPerDetent : 18;
	const total = accumulatedDegrees + deltaDegrees;
	const rawSteps = Math.trunc(total / safeDetent);
	const steps = rawSteps === 0 ? 0 : rawSteps;
	const rawRemainder = total - steps * safeDetent;
	const remainderDegrees = rawRemainder === 0 ? 0 : rawRemainder;
	return { steps, remainderDegrees };
}

/** Converts a station index into a `[0, 1]` position along the analog dial scale. */
export function indexToDialFraction(index: number, count: number): number {
	if (count <= 1) {
		return 0.5;
	}
	const clamped = Math.max(0, Math.min(count - 1, index));
	return clamped / (count - 1);
}
