<script lang="ts">
	import { DEFAULT_BANDS, type BandId } from '@radiovia/core';
	import { MESSAGES } from '../i18n/en';

	interface Props {
		activeBand: BandId;
		onSelectBand: (bandId: BandId) => void;
	}

	let { activeBand, onSelectBand }: Props = $props();

	function handleKeyDown(event: KeyboardEvent, index: number): void {
		if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
			return;
		}
		event.preventDefault();
		const dir = event.key === 'ArrowRight' ? 1 : -1;
		const nextIndex = (index + dir + DEFAULT_BANDS.length) % DEFAULT_BANDS.length;
		const target = DEFAULT_BANDS[nextIndex];
		if (target) {
			onSelectBand(target.id);
		}
	}
</script>

<div class="rv-band-switch" role="radiogroup" aria-label="Radio bands">
	{#each DEFAULT_BANDS as band, idx (band.id)}
		{@const copy = MESSAGES.bands[band.id]}
		<button
			type="button"
			class="rv-band-option"
			role="radio"
			aria-checked={activeBand === band.id}
			data-selected={activeBand === band.id}
			data-enabled={band.enabled}
			title={copy.subtitle}
			onclick={() => onSelectBand(band.id)}
			onkeydown={(event) => handleKeyDown(event, idx)}
		>
			<span class="rv-band-pip" aria-hidden="true"></span>
			<span>{copy.label}</span>
		</button>
	{/each}
</div>
