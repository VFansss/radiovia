<script lang="ts">
	import { consumeDialDelta } from '@radiovia/core';
	import { onDestroy } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { MESSAGES } from '../i18n/en';
	import Icon from './Icon.svelte';

	interface Props {
		count: number;
		currentIndex: number;
		stationName?: string;
		activeGroupLabel: string;
		onStep: (deltaSteps: number) => void;
		onTogglePlay: () => void;
		onPress: () => void;
	}

	let { count, currentIndex, stationName, activeGroupLabel, onStep, onTogglePlay, onPress }: Props =
		$props();

	const DEGREES_PER_DETENT = 18;
	const HOLD_GRACE_MS = 75;
	const HOLD_TRIGGER_MS = 420;
	const PRESS_PULSE_MS = 260;
	const DRAG_THRESHOLD_PX = 8;
	const TICK_COUNT = 24;
	const TICKS = Array.from({ length: TICK_COUNT }, (_, idx) => ({
		angle: idx * (360 / TICK_COUNT),
		major: idx % 3 === 0
	}));

	let dialElement: HTMLDivElement | null = null;
	let dragging = $state(false);
	let holding = $state(false);
	let pressed = $state(false);
	let visualAngle = $state(0);

	let accumulatedDegrees = 0;
	let lastPointerAngle: number | null = null;
	let lastPointerY = 0;
	let pointerStartX = 0;
	let pointerStartY = 0;
	let holdGraceTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTriggerTimer: ReturnType<typeof setTimeout> | null = null;
	let pressPulseTimer: ReturnType<typeof setTimeout> | null = null;

	function clearHoldTimers(): void {
		if (holdGraceTimer !== null) {
			clearTimeout(holdGraceTimer);
			holdGraceTimer = null;
		}
		if (holdTriggerTimer !== null) {
			clearTimeout(holdTriggerTimer);
			holdTriggerTimer = null;
		}
		holding = false;
	}

	function clearPulseTimer(): void {
		if (pressPulseTimer !== null) {
			clearTimeout(pressPulseTimer);
			pressPulseTimer = null;
		}
	}

	function triggerPress(): void {
		clearHoldTimers();
		clearPulseTimer();
		pressed = true;
		onPress();
		pressPulseTimer = setTimeout(() => {
			pressed = false;
			pressPulseTimer = null;
		}, PRESS_PULSE_MS);
	}

	onDestroy(() => {
		clearHoldTimers();
		clearPulseTimer();
	});

	function getAngleFromCenter(
		clientX: number,
		clientY: number
	): {
		angle: number;
		radius: number;
	} | null {
		if (!dialElement) {
			return null;
		}
		const rect = dialElement.getBoundingClientRect();
		const cx = rect.left + rect.width / 2;
		const cy = rect.top + rect.height / 2;
		const dx = clientX - cx;
		const dy = clientY - cy;
		const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
		return { angle, radius: Math.hypot(dx, dy) };
	}

	function applyDelta(deltaDeg: number): void {
		if (count <= 0 || !Number.isFinite(deltaDeg) || deltaDeg === 0) {
			return;
		}
		visualAngle += deltaDeg;
		const consumed = consumeDialDelta(accumulatedDegrees, deltaDeg, DEGREES_PER_DETENT);
		accumulatedDegrees = consumed.remainderDegrees;
		if (consumed.steps !== 0) {
			clearHoldTimers();
			onStep(consumed.steps);
		}
	}

	function handlePointerDown(event: PointerEvent): void {
		if (event.button !== 0 || !dialElement) {
			return;
		}
		dragging = true;
		dialElement.focus();
		dialElement.setPointerCapture(event.pointerId);

		pointerStartX = event.clientX;
		pointerStartY = event.clientY;
		clearHoldTimers();
		holdGraceTimer = setTimeout(() => {
			holding = true;
		}, HOLD_GRACE_MS);
		holdTriggerTimer = setTimeout(() => {
			triggerPress();
		}, HOLD_TRIGGER_MS);

		const polar = getAngleFromCenter(event.clientX, event.clientY);
		lastPointerAngle = polar && polar.radius >= 18 ? polar.angle : null;
		lastPointerY = event.clientY;
	}

	function handlePointerMove(event: PointerEvent): void {
		if (!dragging) {
			return;
		}
		if (
			Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY) > DRAG_THRESHOLD_PX
		) {
			clearHoldTimers();
		}

		const polar = getAngleFromCenter(event.clientX, event.clientY);
		if (polar && polar.radius >= 18 && lastPointerAngle !== null) {
			let delta = polar.angle - lastPointerAngle;
			if (delta > 180) {
				delta -= 360;
			} else if (delta < -180) {
				delta += 360;
			}
			lastPointerAngle = polar.angle;
			lastPointerY = event.clientY;
			applyDelta(delta);
			return;
		}

		const deltaY = (lastPointerY - event.clientY) * 1.4;
		lastPointerY = event.clientY;
		lastPointerAngle = polar && polar.radius >= 18 ? polar.angle : null;
		applyDelta(deltaY);
	}

	function handlePointerEnd(event: PointerEvent): void {
		if (!dragging) {
			return;
		}
		dragging = false;
		clearHoldTimers();
		lastPointerAngle = null;
		accumulatedDegrees = 0;
		if (dialElement?.hasPointerCapture(event.pointerId)) {
			dialElement.releasePointerCapture(event.pointerId);
		}
	}

	function handleKeyDown(event: KeyboardEvent): void {
		if (event.key === 'g' || event.key === 'G' || (event.key === 'Enter' && event.shiftKey)) {
			event.preventDefault();
			triggerPress();
			return;
		}
		if (count <= 0) {
			return;
		}
		switch (event.key) {
			case 'ArrowRight':
			case 'ArrowUp':
				event.preventDefault();
				visualAngle += DEGREES_PER_DETENT;
				onStep(1);
				break;
			case 'ArrowLeft':
			case 'ArrowDown':
				event.preventDefault();
				visualAngle -= DEGREES_PER_DETENT;
				onStep(-1);
				break;
			case 'Home':
				event.preventDefault();
				if (currentIndex > 0) {
					visualAngle -= currentIndex * DEGREES_PER_DETENT;
					onStep(-currentIndex);
				}
				break;
			case 'End':
				event.preventDefault();
				if (currentIndex < count - 1) {
					const diff = count - 1 - currentIndex;
					visualAngle += diff * DEGREES_PER_DETENT;
					onStep(diff);
				}
				break;
			case 'Enter':
			case ' ':
				event.preventDefault();
				onTogglePlay();
				break;
		}
	}

	function stepByButton(delta: number): void {
		if (count <= 0) {
			return;
		}
		visualAngle += delta * DEGREES_PER_DETENT;
		onStep(delta);
	}

	const attachDial: Attachment<HTMLDivElement> = (el) => {
		dialElement = el;
		const onWheel = (event: WheelEvent) => {
			if (count <= 0) {
				return;
			}
			event.preventDefault();
			const raw = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
			const direction = raw > 0 ? 1 : raw < 0 ? -1 : 0;
			if (direction !== 0) {
				applyDelta(direction * DEGREES_PER_DETENT);
			}
		};
		el.addEventListener('wheel', onWheel, { passive: false });
		return () => {
			el.removeEventListener('wheel', onWheel);
			if (dialElement === el) {
				dialElement = null;
			}
		};
	};
</script>

<div class="rv-dial-column">
	<div class="rv-knob-stage">
		<div class="rv-knob-ticks" aria-hidden="true">
			{#each TICKS as tick (tick.angle)}
				<span class="rv-knob-tick" data-major={tick.major} style:--rv-tick-angle="{tick.angle}deg"
				></span>
			{/each}
		</div>

		<div
			{@attach attachDial}
			class="rv-knob-dial"
			data-dragging={dragging}
			data-holding={holding}
			data-pressed={pressed}
			role="slider"
			tabindex="0"
			aria-label={MESSAGES.controls.tuningKnob}
			aria-roledescription={MESSAGES.controls.tuningKnobHint}
			aria-valuemin={1}
			aria-valuemax={Math.max(1, count)}
			aria-valuenow={Math.min(Math.max(1, count), currentIndex + 1)}
			aria-valuetext={stationName ?? MESSAGES.status.noStation}
			onpointerdown={handlePointerDown}
			onpointermove={handlePointerMove}
			onpointerup={handlePointerEnd}
			onpointercancel={handlePointerEnd}
			onkeydown={handleKeyDown}
		>
			<div class="rv-knob-outer" style:--rv-knob-angle="{visualAngle}deg">
				<div class="rv-knob-cap">
					<span class="rv-knob-hold-ring" aria-hidden="true"></span>
					<span class="rv-knob-notch" aria-hidden="true"></span>
					<span class="rv-knob-center-dot" aria-hidden="true"></span>
				</div>
			</div>
		</div>
	</div>

	<div class="rv-knob-controls">
		<button
			type="button"
			class="rv-step-btn"
			disabled={count <= 0}
			aria-label="Previous station"
			onclick={() => stepByButton(-1)}
		>
			<Icon name="chevron-left" size={16} />
		</button>
		<button
			type="button"
			class="rv-knob-group-btn"
			title={MESSAGES.controls.switchGroup}
			onclick={triggerPress}
		>
			<span class="rv-knob-caption">{activeGroupLabel}</span>
		</button>
		<button
			type="button"
			class="rv-step-btn"
			disabled={count <= 0}
			aria-label="Next station"
			onclick={() => stepByButton(1)}
		>
			<Icon name="chevron-right" size={16} />
		</button>
	</div>
</div>
