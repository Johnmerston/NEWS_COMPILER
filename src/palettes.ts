/**
 * High-alert palette set shared by fallback story cards and the deck underlay.
 * Every entry is [bright accent, deep mid-tone, near-black ink] so headline
 * copy keeps its contrast at the bottom of the card.
 */
export const STORY_PALETTES = [
  ['#ff3b30', '#5c0b07', '#1a0403'], // alert red
  ['#ff7a18', '#571a04', '#1c0802'], // ember orange
  ['#ffb000', '#4f2d00', '#180d00'], // hazard amber
  ['#e6294f', '#4d0718', '#160207'], // crimson rose
  ['#ff5a2e', '#4d1205', '#170502'], // vermilion
  ['#ffd166', '#4d3405', '#160e01'], // signal gold
  ['#c81e1e', '#3d0707', '#120202'], // deep alert red
  ['#b09a84', '#2c241e', '#0c0907'], // newsprint smoke
] as const;
