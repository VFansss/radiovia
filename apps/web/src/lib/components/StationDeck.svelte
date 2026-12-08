<script lang="ts">
	import type { CustomStationErrorCode, RecentStation, Station } from '@radiovia/core';
	import { MESSAGES } from '../i18n/en';
	import type { DeckTab, SearchStatus } from '../state/radio.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		activeTab: DeckTab;
		dialStations: readonly Station[];
		recents: readonly RecentStation[];
		searchResults: readonly Station[];
		searchQuery: string;
		searchTag: string;
		searchHttpsOnly: boolean;
		searchStatus: SearchStatus;
		activeStationId?: string;
		isFavorite: (id: string) => boolean;
		customError: CustomStationErrorCode | null;
		onSelectTab: (tab: DeckTab) => void;
		onTune: (station: Station) => void;
		onToggleFavorite: (station: Station) => void;
		onSearchInput: (text: string) => void;
		onTagSelect: (tag: string) => void;
		onHttpsToggle: (httpsOnly: boolean) => void;
		onRetrySearch: () => void;
		onAddCustom: (name: string, url: string) => Promise<boolean>;
	}

	let {
		activeTab,
		dialStations,
		recents,
		searchResults,
		searchQuery,
		searchTag,
		searchHttpsOnly,
		searchStatus,
		activeStationId,
		isFavorite,
		customError,
		onSelectTab,
		onTune,
		onToggleFavorite,
		onSearchInput,
		onTagSelect,
		onHttpsToggle,
		onRetrySearch,
		onAddCustom
	}: Props = $props();

	let customName = $state('');
	let customUrl = $state('');
	let submitting = $state(false);

	function formatSubtitle(station: Station): string {
		const parts: string[] = [];
		if (station.country) {
			parts.push(station.country);
		}
		if (station.codec || station.bitrate) {
			parts.push(
				[station.codec, station.bitrate ? `${station.bitrate}k` : ''].filter(Boolean).join(' ')
			);
		}
		if (station.tags.length > 0) {
			parts.push(station.tags.slice(0, 2).join(', '));
		}
		return parts.join(' · ') || station.streamUrl;
	}

	async function handleCustomSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (submitting) {
			return;
		}
		submitting = true;
		try {
			const ok = await onAddCustom(customName, customUrl);
			if (ok) {
				customName = '';
				customUrl = '';
			}
		} finally {
			submitting = false;
		}
	}
</script>

<section class="rv-deck" aria-label="Stations">
	<div class="rv-deck-tabs" role="tablist" aria-label="Station lists">
		<button
			type="button"
			class="rv-deck-tab"
			role="tab"
			aria-selected={activeTab === 'dial'}
			data-active={activeTab === 'dial'}
			onclick={() => onSelectTab('dial')}
		>
			<span>{MESSAGES.deck.tabs.dial}</span>
			<span class="rv-deck-count">{dialStations.length}</span>
		</button>

		<button
			type="button"
			class="rv-deck-tab"
			role="tab"
			aria-selected={activeTab === 'recent'}
			data-active={activeTab === 'recent'}
			onclick={() => onSelectTab('recent')}
		>
			<span>{MESSAGES.deck.tabs.recent}</span>
			<span class="rv-deck-count">{recents.length}</span>
		</button>

		<button
			type="button"
			class="rv-deck-tab"
			role="tab"
			aria-selected={activeTab === 'search'}
			data-active={activeTab === 'search'}
			onclick={() => onSelectTab('search')}
		>
			<Icon name="search" size={14} />
			<span>{MESSAGES.deck.tabs.search}</span>
		</button>

		<button
			type="button"
			class="rv-deck-tab"
			role="tab"
			aria-selected={activeTab === 'custom'}
			data-active={activeTab === 'custom'}
			onclick={() => onSelectTab('custom')}
		>
			<Icon name="plus" size={14} />
			<span>{MESSAGES.deck.tabs.custom}</span>
		</button>
	</div>

	{#if activeTab === 'dial'}
		{#if dialStations.length === 0}
			<p class="rv-empty">{MESSAGES.deck.dialEmpty}</p>
		{:else}
			<ul class="rv-station-list">
				{#each dialStations as station (station.id)}
					{@const saved = isFavorite(station.id)}
					<li class="rv-station-row" data-active={activeStationId === station.id}>
						<button type="button" class="rv-station-tune" onclick={() => onTune(station)}>
							<span class="rv-row-dot" aria-hidden="true"></span>
							<span class="rv-row-text">
								<span class="rv-row-name">{station.name}</span>
								<span class="rv-row-sub">
									<span>{formatSubtitle(station)}</span>
									{#if station.protocol === 'http'}
										<span class="rv-badge-http">{MESSAGES.status.httpFlagBadge}</span>
									{/if}
								</span>
							</span>
						</button>
						<button
							type="button"
							class="rv-row-star"
							data-saved={saved}
							aria-pressed={saved}
							aria-label={saved ? MESSAGES.controls.favoriteRemove : MESSAGES.controls.favoriteAdd}
							onclick={() => onToggleFavorite(station)}
						>
							<Icon name={saved ? 'star-filled' : 'star'} size={16} />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	{:else if activeTab === 'recent'}
		{#if recents.length === 0}
			<p class="rv-empty">{MESSAGES.deck.recentEmpty}</p>
		{:else}
			<ul class="rv-station-list">
				{#each recents as entry (entry.station.id)}
					{@const saved = isFavorite(entry.station.id)}
					<li class="rv-station-row" data-active={activeStationId === entry.station.id}>
						<button type="button" class="rv-station-tune" onclick={() => onTune(entry.station)}>
							<span class="rv-row-dot" aria-hidden="true"></span>
							<span class="rv-row-text">
								<span class="rv-row-name">{entry.station.name}</span>
								<span class="rv-row-sub">
									<span>{formatSubtitle(entry.station)}</span>
									{#if entry.station.protocol === 'http'}
										<span class="rv-badge-http">{MESSAGES.status.httpFlagBadge}</span>
									{/if}
								</span>
							</span>
						</button>
						<button
							type="button"
							class="rv-row-star"
							data-saved={saved}
							aria-pressed={saved}
							aria-label={saved ? MESSAGES.controls.favoriteRemove : MESSAGES.controls.favoriteAdd}
							onclick={() => onToggleFavorite(entry.station)}
						>
							<Icon name={saved ? 'star-filled' : 'star'} size={16} />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	{:else if activeTab === 'search'}
		<div class="rv-search-bar">
			<div class="rv-search-input-wrap">
				<Icon name="search" size={16} />
				<input
					type="search"
					class="rv-input"
					value={searchQuery}
					placeholder={MESSAGES.deck.searchPlaceholder}
					aria-label={MESSAGES.deck.searchPlaceholder}
					oninput={(event) => onSearchInput((event.currentTarget as HTMLInputElement).value)}
				/>
			</div>

			<div class="rv-chip-row" aria-label="Genres">
				{#each MESSAGES.deck.tags as tag (tag)}
					<button
						type="button"
						class="rv-chip"
						data-selected={searchTag === tag}
						onclick={() => onTagSelect(tag)}
					>
						{tag}
					</button>
				{/each}
			</div>

			<label class="rv-check-label">
				<input
					type="checkbox"
					checked={searchHttpsOnly}
					onchange={(event) => onHttpsToggle((event.currentTarget as HTMLInputElement).checked)}
				/>
				<span>{MESSAGES.deck.httpsOnlyToggle}</span>
			</label>
		</div>

		{#if searchStatus === 'loading'}
			<p class="rv-empty">{MESSAGES.deck.searchLoading}</p>
		{:else if searchStatus === 'error'}
			<div class="rv-empty">
				<p>{MESSAGES.deck.searchFailed}</p>
				<button type="button" class="rv-retry-inline" onclick={onRetrySearch}>
					{MESSAGES.deck.searchRetry}
				</button>
			</div>
		{:else if searchStatus === 'idle'}
			<p class="rv-empty">{MESSAGES.deck.searchPrompt}</p>
		{:else if searchResults.length === 0}
			<p class="rv-empty">{MESSAGES.deck.searchEmpty}</p>
		{:else}
			<ul class="rv-station-list">
				{#each searchResults as station (station.id)}
					{@const saved = isFavorite(station.id)}
					<li class="rv-station-row" data-active={activeStationId === station.id}>
						<button type="button" class="rv-station-tune" onclick={() => onTune(station)}>
							<span class="rv-row-dot" aria-hidden="true"></span>
							<span class="rv-row-text">
								<span class="rv-row-name">{station.name}</span>
								<span class="rv-row-sub">
									<span>{formatSubtitle(station)}</span>
									{#if station.protocol === 'http'}
										<span class="rv-badge-http">{MESSAGES.status.httpFlagBadge}</span>
									{/if}
								</span>
							</span>
						</button>
						<button
							type="button"
							class="rv-row-star"
							data-saved={saved}
							aria-pressed={saved}
							aria-label={saved ? MESSAGES.controls.favoriteRemove : MESSAGES.controls.favoriteAdd}
							onclick={() => onToggleFavorite(station)}
						>
							<Icon name={saved ? 'star-filled' : 'star'} size={16} />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	{:else}
		<form class="rv-custom-form" onsubmit={handleCustomSubmit}>
			<h2 class="rv-custom-title">{MESSAGES.deck.customTitle}</h2>

			<label class="rv-field">
				<span class="rv-field-label">{MESSAGES.deck.customNameLabel}</span>
				<input
					type="text"
					class="rv-field-input"
					bind:value={customName}
					placeholder={MESSAGES.deck.customNamePlaceholder}
					autocomplete="off"
				/>
			</label>

			<label class="rv-field">
				<span class="rv-field-label">{MESSAGES.deck.customUrlLabel}</span>
				<input
					type="url"
					class="rv-field-input"
					bind:value={customUrl}
					placeholder={MESSAGES.deck.customUrlPlaceholder}
					autocomplete="off"
				/>
			</label>

			{#if customError}
				<p class="rv-form-error" role="alert">{MESSAGES.customErrors[customError]}</p>
			{/if}

			<p class="rv-form-note">{MESSAGES.deck.customHttpNote}</p>

			<button type="submit" class="rv-submit-btn" disabled={submitting}>
				<Icon name="plus" size={16} />
				<span>{MESSAGES.deck.customSubmit}</span>
			</button>
		</form>
	{/if}
</section>
