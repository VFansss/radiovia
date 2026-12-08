import { describe, expect, test } from 'bun:test';
import {
	DEFAULT_DIAL_GROUPS,
	consumeDialDelta,
	cycleDialGroup,
	indexToDialFraction,
	stepDialIndex
} from './dial';

describe('rotary dial math', () => {
	test('stepDialIndex wraps cleanly in both directions', () => {
		expect(stepDialIndex(0, -1, 5)).toBe(4);
		expect(stepDialIndex(4, 1, 5)).toBe(0);
		expect(stepDialIndex(1, 7, 5)).toBe(3);
		expect(stepDialIndex(2, -12, 5)).toBe(0);
		expect(stepDialIndex(0, 1, 0)).toBe(0);
	});

	test('stepDialIndex clamps when wrap is disabled', () => {
		expect(stepDialIndex(0, -2, 5, false)).toBe(0);
		expect(stepDialIndex(3, 5, 5, false)).toBe(4);
	});

	test('consumeDialDelta accumulates degrees across detents in both directions', () => {
		const first = consumeDialDelta(0, 12, 18);
		expect(first).toEqual({ steps: 0, remainderDegrees: 12 });

		const second = consumeDialDelta(first.remainderDegrees, 10, 18);
		expect(second).toEqual({ steps: 1, remainderDegrees: 4 });

		const backward = consumeDialDelta(-10, -28, 18);
		expect(backward).toEqual({ steps: -2, remainderDegrees: -2 });
	});

	test('indexToDialFraction maps dial positions across [0, 1]', () => {
		expect(indexToDialFraction(0, 1)).toBe(0.5);
		expect(indexToDialFraction(0, 5)).toBe(0);
		expect(indexToDialFraction(2, 5)).toBe(0.5);
		expect(indexToDialFraction(4, 5)).toBe(1);
	});

	test('cycleDialGroup wraps across dial groups and handles unknown/single entries', () => {
		expect(DEFAULT_DIAL_GROUPS).toEqual(['featured', 'favorites', 'recent']);
		expect(cycleDialGroup('featured')).toBe('favorites');
		expect(cycleDialGroup('favorites')).toBe('recent');
		expect(cycleDialGroup('recent')).toBe('featured');
		expect(cycleDialGroup('recent', ['featured'])).toBe('featured');
		expect(cycleDialGroup('favorites', ['favorites'])).toBe('favorites');
		expect(cycleDialGroup('featured', [])).toBe('featured');
	});
});
