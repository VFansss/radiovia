<script lang="ts">
	import { SKIN_DEFINITIONS, type SkinId } from '@radiovia/core';
	import type { Snippet } from 'svelte';
	import { MESSAGES } from '../i18n/en';
	import Icon from './Icon.svelte';

	interface Props {
		skin: SkinId;
		clickSoundEnabled: boolean;
		onSelectSkin: (skin: SkinId) => void;
		onNextSkin: () => void;
		onToggleClickSound: () => void;
		children: Snippet;
	}

	let { skin, clickSoundEnabled, onSelectSkin, onNextSkin, onToggleClickSound, children }: Props =
		$props();

	function handleSkinChange(event: Event): void {
		const target = event.currentTarget as HTMLSelectElement;
		onSelectSkin(target.value as SkinId);
	}
</script>

<main class="rv-stage">
	<section class="rv-radio rv-chassis" aria-label="Radiovia">
		<header class="rv-header">
			<div class="rv-brand">
				<h1 class="rv-wordmark">
					<span class="rv-wordmark-split">{MESSAGES.brand.wordmarkLeft}</span><span
						class="rv-wordmark-dot"
					>
						·
					</span><span>{MESSAGES.brand.wordmarkRight}</span>
				</h1>
				<p class="rv-tagline">{MESSAGES.brand.tagline}</p>
			</div>

			<div class="rv-header-tools">
				<div class="rv-speaker-grille" aria-hidden="true"></div>

				<button
					type="button"
					class="rv-icon-toggle"
					data-active={clickSoundEnabled}
					aria-pressed={clickSoundEnabled}
					aria-label={clickSoundEnabled
						? MESSAGES.controls.clickSoundOn
						: MESSAGES.controls.clickSoundOff}
					title={clickSoundEnabled
						? MESSAGES.controls.clickSoundOn
						: MESSAGES.controls.clickSoundOff}
					onclick={onToggleClickSound}
				>
					<Icon name={clickSoundEnabled ? 'click-on' : 'click-off'} size={16} />
					<span class="rv-icon-toggle-label">Click</span>
				</button>

				<div class="rv-skin-picker">
					<Icon name="layers" size={15} />
					<select
						class="rv-skin-select"
						aria-label={MESSAGES.controls.skinLabel}
						value={skin}
						onchange={handleSkinChange}
					>
						{#each SKIN_DEFINITIONS as def (def.id)}
							<option value={def.id}>{MESSAGES.skins[def.id]}</option>
						{/each}
					</select>
					<button
						type="button"
						class="rv-skin-next"
						aria-label={MESSAGES.controls.nextSkin}
						title={MESSAGES.controls.nextSkin}
						onclick={onNextSkin}
					>
						<Icon name="chevron-right" size={15} />
					</button>
				</div>
			</div>
		</header>

		<div class="rv-body">
			{@render children()}
		</div>
	</section>
</main>
