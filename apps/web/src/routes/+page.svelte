<script lang="ts">
	import { asset, resolve } from '$app/paths';
	import { getSkinDefinition } from '@radiovia/core';
	import { onMount } from 'svelte';
	import BandSelector from '../lib/components/BandSelector.svelte';
	import RadioChassis from '../lib/components/RadioChassis.svelte';
	import RotaryKnob from '../lib/components/RotaryKnob.svelte';
	import StationDeck from '../lib/components/StationDeck.svelte';
	import TuningDisplay from '../lib/components/TuningDisplay.svelte';
	import { MESSAGES } from '../lib/i18n/en';
	import { createBrowserRadioController } from '../lib/state/radio.svelte';

	const controller = createBrowserRadioController({
		basePath: resolve('/'),
		resolveIcon: (size) => asset(size === '192' ? 'icons/icon-192.png' : 'icons/icon-512.png')
	});

	onMount(() => {
		void controller.init();
		return () => {
			controller.dispose();
		};
	});

	const activeSkin = $derived(getSkinDefinition(controller.preferences.skin));

	$effect(() => {
		document.documentElement.dataset.skin = activeSkin.id;
		const themeMeta = document.querySelector('meta[name="theme-color"]');
		if (themeMeta) {
			themeMeta.setAttribute('content', activeSkin.themeColor);
		}
	});
</script>

<RadioChassis
	skin={controller.preferences.skin}
	clickSoundEnabled={controller.preferences.clickSoundEnabled}
	onSelectSkin={(skin) => controller.setSkin(skin)}
	onNextSkin={() => controller.cycleSkin(1)}
	onToggleClickSound={() => controller.toggleClickSound()}
>
	<div class="rv-faceplate">
		<div class="rv-area-display">
			<TuningDisplay
				station={controller.activeStation}
				playback={controller.playbackState}
				activeGroup={controller.activeGroup}
				dialFraction={controller.dialFraction}
				dialIndex={controller.currentIndex}
				dialCount={controller.dialStations.length}
				isFavorite={controller.isCurrentFavorite}
				onTogglePlay={() => void controller.togglePlay()}
				onToggleFavorite={() => {
					if (controller.activeStation) {
						void controller.toggleFavorite(controller.activeStation);
					}
				}}
				onCycleGroup={() => controller.cycleDialGroup()}
				onRetry={() => void controller.retryCurrent()}
				onNext={() => void controller.nextStation()}
				onVolumeChange={(vol) => controller.setVolume(vol)}
				onToggleMute={() => controller.toggleMute()}
			/>
		</div>

		<div class="rv-area-bands">
			<BandSelector
				activeBand={controller.activeBand}
				onSelectBand={(bandId) => controller.setBand(bandId)}
			/>
		</div>

		<div class="rv-area-knob">
			<RotaryKnob
				count={controller.dialStations.length}
				currentIndex={controller.currentIndex}
				stationName={controller.activeStation?.name}
				activeGroupLabel={MESSAGES.groups[controller.activeGroup]}
				onStep={(delta) => controller.stepDial(delta)}
				onTogglePlay={() => void controller.togglePlay()}
				onPress={() => controller.cycleDialGroup()}
			/>
		</div>
	</div>

	<div class="rv-companion">
		{#if controller.activeBand === 'listen'}
			<StationDeck
				activeTab={controller.deckTab}
				dialStations={controller.dialStations}
				recents={controller.recents}
				searchResults={controller.searchResults}
				searchQuery={controller.searchQuery}
				searchTag={controller.searchTag}
				searchHttpsOnly={controller.searchHttpsOnly}
				searchStatus={controller.searchStatus}
				activeStationId={controller.activeStation?.id}
				isFavorite={(id) => controller.isFavorite(id)}
				customError={controller.customError}
				onSelectTab={(tab) => controller.setDeckTab(tab)}
				onTune={(station) => void controller.tuneToStation(station)}
				onToggleFavorite={(station) => void controller.toggleFavorite(station)}
				onSearchInput={(text) => controller.setSearchQuery(text)}
				onTagSelect={(tag) => controller.selectTagFilter(tag)}
				onHttpsToggle={(httpsOnly) => controller.setSearchHttpsOnly(httpsOnly)}
				onRetrySearch={() => void controller.runSearch()}
				onAddCustom={(name, url) => controller.addCustomStation(name, url)}
			/>
		{:else}
			<section class="rv-band-preview" aria-label={MESSAGES.bands[controller.activeBand].label}>
				<div class="rv-band-preview-copy">
					<h2 class="rv-band-preview-title">
						{MESSAGES.bands[controller.activeBand].label} via radio
					</h2>
					<p class="rv-band-preview-body">
						{controller.activeBand === 'travel'
							? MESSAGES.bandPreview.travelBody
							: MESSAGES.bandPreview.relaxBody}
					</p>
				</div>
				<button type="button" class="rv-band-back-btn" onclick={() => controller.setBand('listen')}>
					{MESSAGES.bandPreview.backToListen}
				</button>
			</section>
		{/if}
	</div>
</RadioChassis>
