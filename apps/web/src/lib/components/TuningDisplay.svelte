<script lang="ts">
	import type { DialGroupId, PlaybackState, Station } from '@radiovia/core';
	import { MESSAGES } from '../i18n/en';
	import Icon from './Icon.svelte';

	interface Props {
		station?: Station;
		playback: PlaybackState;
		activeGroup: DialGroupId;
		dialFraction: number;
		dialIndex: number;
		dialCount: number;
		isFavorite: boolean;
		onTogglePlay: () => void;
		onToggleFavorite: () => void;
		onCycleGroup: () => void;
		onRetry: () => void;
		onNext: () => void;
		onVolumeChange: (volume: number) => void;
		onToggleMute: () => void;
	}

	let {
		station,
		playback,
		activeGroup,
		dialFraction,
		dialIndex,
		dialCount,
		isFavorite,
		onTogglePlay,
		onToggleFavorite,
		onCycleGroup,
		onRetry,
		onNext,
		onVolumeChange,
		onToggleMute
	}: Props = $props();

	let isActive = $derived(
		playback.status === 'playing' ||
			playback.status === 'loading' ||
			playback.status === 'buffering'
	);

	let statusLabel = $derived(MESSAGES.status[playback.status]);
	let errorText = $derived(
		playback.status === 'error' && playback.errorCode
			? MESSAGES.playbackErrors[playback.errorCode]
			: null
	);

	let emptyCopy = $derived.by(() => {
		if (activeGroup === 'favorites') {
			return MESSAGES.status.groupEmptyFavorites;
		}
		if (activeGroup === 'recent') {
			return MESSAGES.status.groupEmptyRecent;
		}
		return MESSAGES.status.noStation;
	});

	let formattedPosition = $derived.by(() => {
		if (dialCount <= 0) {
			return '00 / 00';
		}
		const pos = String(Math.min(dialCount, dialIndex + 1)).padStart(2, '0');
		const total = String(dialCount).padStart(2, '0');
		return `${pos} / ${total}`;
	});

	let volumePercent = $derived(playback.muted ? 0 : Math.round(playback.volume * 100));

	function handleVolumeInput(event: Event) {
		const target = event.currentTarget as HTMLInputElement;
		onVolumeChange(Number(target.value));
	}
</script>

<div class="rv-display-unit">
	<div class="rv-display" data-status={playback.status}>
		<div class="rv-display-top">
			<span class="rv-status-badge">
				<span class="rv-led" data-status={playback.status} aria-hidden="true"></span>
				<span>{statusLabel}</span>
			</span>

			<div class="rv-display-top-right">
				<button
					type="button"
					class="rv-group-pill"
					title={MESSAGES.controls.switchGroup}
					aria-label={`${MESSAGES.controls.switchGroup}: ${MESSAGES.groups[activeGroup]}`}
					onclick={onCycleGroup}
				>
					{MESSAGES.groups[activeGroup]}
				</button>
				<span class="rv-dial-counter">{formattedPosition}</span>
			</div>
		</div>

		<div class="rv-station-readout">
			<div class="rv-station-name" data-empty={!station}>
				{station ? station.name : emptyCopy}
			</div>
			<div class="rv-station-meta">
				{#if station}
					{#if station.country}
						<span class="rv-meta-pill">{station.country}</span>
					{/if}
					{#if station.codec || station.bitrate}
						<span class="rv-meta-pill rv-meta-pill--numeric">
							{[station.codec, station.bitrate ? `${station.bitrate}k` : '']
								.filter(Boolean)
								.join(' · ')}
						</span>
					{/if}
					{#if station.isHls}
						<span class="rv-meta-pill">{MESSAGES.status.hlsBadge}</span>
					{/if}
					{#if station.protocol === 'http'}
						<span class="rv-meta-pill rv-meta-pill--warn">{MESSAGES.status.httpFlagBadge}</span>
					{/if}
					{#if isFavorite}
						<span class="rv-meta-pill">{MESSAGES.status.favoriteBadge}</span>
					{/if}
				{/if}
			</div>
		</div>

		<div class="rv-scale" aria-hidden="true" style:--rv-dial-progress={dialFraction}>
			<div class="rv-scale-ticks"></div>
			<div class="rv-scale-needle"></div>
		</div>

		{#if errorText}
			<div class="rv-error-bar" role="status" aria-live="polite">
				<span class="rv-error-msg">
					<Icon name="alert" size={16} />
					<span>{errorText}</span>
				</span>
				<div class="rv-error-actions">
					<button type="button" class="rv-error-btn" onclick={onRetry}>
						<Icon name="retry" size={14} />
						<span>{MESSAGES.controls.retry}</span>
					</button>
					<button type="button" class="rv-error-btn" onclick={onNext}>
						<Icon name="skip-next" size={14} />
						<span>{MESSAGES.controls.nextStation}</span>
					</button>
				</div>
			</div>
		{/if}
	</div>

	<div class="rv-transport">
		<button
			type="button"
			class="rv-play-btn"
			data-playing={isActive}
			disabled={!station}
			onclick={onTogglePlay}
		>
			<Icon name={isActive ? 'stop' : 'play'} size={17} />
			<span>{isActive ? MESSAGES.controls.stop : MESSAGES.controls.play}</span>
		</button>

		<button
			type="button"
			class="rv-fav-btn"
			data-saved={isFavorite}
			disabled={!station}
			aria-pressed={isFavorite}
			aria-label={isFavorite ? MESSAGES.controls.favoriteRemove : MESSAGES.controls.favoriteAdd}
			onclick={onToggleFavorite}
		>
			<Icon name={isFavorite ? 'star-filled' : 'star'} size={17} />
			<span>{isFavorite ? MESSAGES.status.favoriteBadge : 'Save'}</span>
		</button>

		<div class="rv-volume-group">
			<button
				type="button"
				class="rv-mute-btn"
				aria-pressed={playback.muted}
				aria-label={playback.muted ? MESSAGES.controls.unmute : MESSAGES.controls.mute}
				onclick={onToggleMute}
			>
				<Icon name={playback.muted || playback.volume === 0 ? 'volume-mute' : 'volume'} size={17} />
			</button>
			<input
				type="range"
				class="rv-volume-slider"
				min="0"
				max="1"
				step="0.02"
				value={playback.muted ? 0 : playback.volume}
				aria-label={MESSAGES.controls.volume}
				oninput={handleVolumeInput}
			/>
			<span class="rv-volume-pct">{volumePercent}%</span>
		</div>
	</div>
</div>
