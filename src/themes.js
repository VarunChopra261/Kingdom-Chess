// Board themes: square colours, the island under the board, and the sky behind it.
export const THEMES = [
  { id: 'meadow', name: 'Meadow', light: '#eeeed2', dark: '#769656', rim: '#8a5a3c', rock: '#a88464', sky: 'linear-gradient(#5fb6f0,#a9dcfb 55%,#fde3c7)' },
  { id: 'wood', name: 'Wood', light: '#f0d9b5', dark: '#b58863', rim: '#5e3a22', rock: '#7c5a40', sky: 'linear-gradient(#ea9a5b,#f5c992 55%,#fbe8d0)' },
  { id: 'ocean', name: 'Ocean', light: '#dee3e6', dark: '#8ca2ad', rim: '#3c5664', rock: '#5d7b8b', sky: 'linear-gradient(#0d5c85,#3f9cc4 55%,#a6dbe9)' },
  { id: 'night', name: 'Night', light: '#d4d1f2', dark: '#8a83cf', rim: '#27235f', rock: '#38327e', sky: 'radial-gradient(circle at 50% 35%,#3d3696,#16133f 75%)' },
  { id: 'candy', name: 'Candy', light: '#fde8f1', dark: '#e991b9', rim: '#a3477b', rock: '#cf79a6', sky: 'linear-gradient(#b99af2,#f3c3e5 55%,#ffeaf4)' },
];
export const theme = id => THEMES.find(t => t.id === id) || THEMES[0];
