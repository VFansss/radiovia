<script lang="ts">
	export type IconName =
		| 'play'
		| 'stop'
		| 'star'
		| 'star-filled'
		| 'volume'
		| 'volume-mute'
		| 'search'
		| 'plus'
		| 'retry'
		| 'skip-next'
		| 'sun'
		| 'moon'
		| 'click-on'
		| 'click-off'
		| 'chevron-left'
		| 'chevron-right'
		| 'alert'
		| 'radio'
		| 'layers';

	interface Props {
		name: IconName;
		size?: number;
	}

	let { name, size = 18 }: Props = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if name === 'play'}
		<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none" />
	{:else if name === 'stop'}
		<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" />
	{:else if name === 'star'}
		<polygon
			points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5"
		/>
	{:else if name === 'star-filled'}
		<polygon
			points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5"
			fill="currentColor"
		/>
	{:else if name === 'volume'}
		<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
		<path d="M15.5 8.5a5 5 0 0 1 0 7" />
		<path d="M18.5 5.5a9 9 0 0 1 0 13" />
	{:else if name === 'volume-mute'}
		<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
		<line x1="22" y1="9" x2="16" y2="15" />
		<line x1="16" y1="9" x2="22" y2="15" />
	{:else if name === 'search'}
		<circle cx="11" cy="11" r="7" />
		<line x1="20.5" y1="20.5" x2="16" y2="16" />
	{:else if name === 'plus'}
		<line x1="12" y1="5" x2="12" y2="19" />
		<line x1="5" y1="12" x2="19" y2="12" />
	{:else if name === 'retry'}
		<path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
		<polyline points="3 3 3 8 8 8" />
	{:else if name === 'skip-next'}
		<polygon points="5 4 15 12 5 20 5 4" />
		<line x1="19" y1="5" x2="19" y2="19" />
	{:else if name === 'sun'}
		<circle cx="12" cy="12" r="4" />
		<line x1="12" y1="2" x2="12" y2="4" />
		<line x1="12" y1="20" x2="12" y2="22" />
		<line x1="4.9" y1="4.9" x2="6.3" y2="6.3" />
		<line x1="17.7" y1="17.7" x2="19.1" y2="19.1" />
		<line x1="2" y1="12" x2="4" y2="12" />
		<line x1="20" y1="12" x2="22" y2="12" />
		<line x1="4.9" y1="19.1" x2="6.3" y2="17.7" />
		<line x1="17.7" y1="6.3" x2="19.1" y2="4.9" />
	{:else if name === 'moon'}
		<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
	{:else if name === 'click-on'}
		<circle cx="12" cy="12" r="7" />
		<circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
	{:else if name === 'click-off'}
		<circle cx="12" cy="12" r="7" />
		<line x1="4" y1="4" x2="20" y2="20" />
	{:else if name === 'chevron-left'}
		<polyline points="15 18 9 12 15 6" />
	{:else if name === 'chevron-right'}
		<polyline points="9 18 15 12 9 6" />
	{:else if name === 'alert'}
		<circle cx="12" cy="12" r="9" />
		<line x1="12" y1="8" x2="12" y2="12.5" />
		<circle cx="12" cy="16" r="0.8" fill="currentColor" stroke="none" />
	{:else if name === 'radio'}
		<circle cx="12" cy="12" r="3" />
		<path d="M16.2 7.8a6 6 0 0 1 0 8.4" />
		<path d="M7.8 16.2a6 6 0 0 1 0-8.4" />
	{:else if name === 'layers'}
		<polygon points="12 2 2 7 12 12 22 7 12 2" />
		<polyline points="2 12 12 17 22 12" />
		<polyline points="2 17 12 22 22 17" />
	{/if}
</svg>
