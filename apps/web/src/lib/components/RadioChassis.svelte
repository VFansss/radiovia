<script lang="ts">
	import type { SkinId } from '@radiovia/core';
	import type { Snippet } from 'svelte';
	import { MESSAGES } from '../i18n/en';
	import Icon from './Icon.svelte';

	interface Props {
		skin: SkinId;
		clickSoundEnabled: boolean;
		onToggleSkin: () => void;
		onToggleClickSound: () => void;
		children: Snippet;
	}

	let { skin, clickSoundEnabled, onToggleSkin, onToggleClickSound, children }: Props = $props();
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

				<button
					type="button"
					class="rv-icon-toggle"
					aria-label={`${MESSAGES.controls.skinLabel}: ${MESSAGES.skins[skin]}`}
					title={`${MESSAGES.controls.skinLabel}: ${MESSAGES.skins[skin]}`}
					onclick={onToggleSkin}
				>
					<Icon name={skin === 'braun-ivory' ? 'moon' : 'sun'} size={16} />
					<span class="rv-icon-toggle-label">{MESSAGES.skins[skin]}</span>
				</button>
			</div>
		</header>

		{@render children()}
	</section>
</main>
