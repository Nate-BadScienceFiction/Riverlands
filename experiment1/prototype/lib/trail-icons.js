// Single-colour marks for the deck, equipment and controls.
const paths = {
  hike: 'M14 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M3 21l5-3 1-5 2-6 4 4 4-1M9 13l5 2 1 6M19 8l-2 13M7 6l-2 6',
  run: 'M17 3a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M3 16l4 1 3-4 3-6 4 4 4-2M10 13l5 2 3 6M6 9l3-3 4 1',
  surge: 'M20 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M2 20l6-3 3-4 5-6 3 5 4-1M11 13l6-1 3 6M8 9l3-3 5 1M2 6h5M1 11h4',
  peak: 'M1 20 9 5l4 7 3-5 7 13H1Zm5-9 3 2 2-2m2 1 3 5',
  wing: 'M2 5h20l-2 4-8 1h6l-3 4-6 1h4l-3 4H8Z',
  steps: 'M2 21V9h6v4h5v4h5v4M11 4h9v9M20 4l-9 9',
  wind: 'M2 8h12a3 3 0 1 0-3-3M1 12h18a3 3 0 1 0-3-3M3 16h10a3 3 0 1 1-3 3',
  apple: 'M12 8C1 2 1 14 7 21q2 2 5 0 3 2 5 0C23 14 23 2 12 8Zm0 0Q11 1 18 2q-1 5-6 6ZM7 11l-1 3',
  pulse: 'M1 12h5l4-9 4 18 4-9h5',
  bolt: 'M14 1 4 14h7l-1 9 10-14h-7Z',
  switch: 'M2 7h18m-5-5 5 5-5 5M22 17H4m5-5-5 5 5 5',
  heart: 'M12 21C-8 8 6-1 12 7c6-8 20 1 0 14ZM4 12h5l2-2 2 5 2-3h5',
  eye: 'M1 12Q12-5 23 12 12 29 1 12ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  spark: 'M12 1Q13 11 22 12 13 13 12 23 11 13 2 12 11 11 12 1Z',
  watch: 'M21 14a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 1h6m-3 0v4m0 4v5l4 2m3-9 2-2',
  drop: 'M12 2C9 7 4 11 4 15a8 8 0 0 0 16 0c0-4-5-8-8-13ZM8 15q0 3 3 4',
  map: 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15M15 6v15',
  home: 'M3 11 12 3l9 8v10h-6v-7H9v7H3Z',
  audio: 'M3 9h4l5-5v16l-5-5H3Zm13-2q5 5 0 10m3-13q8 8 0 16',
  mute: 'M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6',
  right: 'M3 12h17m-7-7 7 7-7 7',
  close: 'M5 5l14 14m0-14L5 19',
  pack: 'M4 21V10c0-8 16-8 16 0v11Zm4-16V2h8v3M7 21v-7h10v7M9 9h6',
  guide: 'M2 4q5-2 10 1 5-3 10-1v16q-5-2-10 1-5-3-10-1ZM12 5v16',
  flag: 'M4 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0',
  check:'M3 12l6 6L21 5',
  refresh:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
  play:'M5 3v18l15-9Z',
  moon:'M17 3a9 9 0 1 0 4 13Q9 17 17 3Z'
};

export function icon(name) {
  return `<svg class="t-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}" fill="${name === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

export const badge = `<svg class="t-badge" viewBox="0 0 44 44" aria-hidden="true">
  <circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" stroke-width="2"/>
  <path fill="currentColor" d="M9 26 14 18H11L17 8 23 18H20L25 26ZM22 25l5-7h-2l5-8 5 8h-2l4 7Z"/>
  <path stroke="currentColor" stroke-width="2.5" fill="none" d="M10 30q4-3 12 0t12 0M14 34q3-2 8 0t8 0"/>
</svg>`;
