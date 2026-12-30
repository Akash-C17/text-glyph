export const FONT_STACK = '"Playfair Display", Georgia, serif';
export const SENTINEL = '\u200B';

export const WORLDS = {
  flower: {
    id: 'flower',
    label: 'Flower',
    spawnLabel: 'Butterfly',
    styles: [
      { id: 'rose', label: 'Rose' },
      { id: 'tulip', label: 'Tulip' },
      { id: 'sunflower', label: 'Sunflower' },
      { id: 'daisy', label: 'Daisy' },
      { id: 'lotus', label: 'Lotus' },
      { id: 'cherry', label: 'Cherry Blossom' },
      { id: 'mixed', label: 'Mixed' }
    ],
    // [name, bg, primary(bloom/icon), secondary(stem/branch), highlight(line), text]
    palettes: [
      ['Rose Noir', '#07070b', '#FF2244', '#3257FF', '#FFB4A8', '#FFFFFF'],
      ['Paper', '#F3EEE4', '#FF3B1F', '#1C2B8F', '#FFD2C4', '#111111'],
      ['Sakura', '#1A0F16', '#FFB7C5', '#68B07B', '#FFF0F5', '#FFF7FA'],
      ['Ocean', '#061A2B', '#FF6F61', '#38D6C4', '#D7FAFF', '#F2FBFF'],
      ['Citrus', '#0E1A12', '#FF8A00', '#1FA463', '#FFE2B8', '#FFF6E8'],
      ['Pastel', '#F7F3FB', '#FF8FA3', '#74C69D', '#FFF0F3', '#2B2338']
    ],
    effects: [
      { id: 'primary', label: 'Falling Petals' },
      { id: 'secondary', label: 'Fireflies' }
    ]
  },

  halloween: {
    id: 'halloween',
    label: 'Halloween',
    spawnLabel: 'Bat',
    styles: [
      { id: 'pumpkin', label: 'Jack-o\'-Lantern' },
      { id: 'bat', label: 'Vampire Bat' },
      { id: 'ghost', label: 'Phantom' },
      { id: 'skull', label: 'Skull' },
      { id: 'moon', label: 'Crescent & Web' },
      { id: 'mixed', label: 'Mixed Spooky' }
    ],
    palettes: [
      ['Pumpkin Night', '#0B0710', '#FF6B1A', '#5E4B7A', '#FFD166', '#F8F0FF'],
      ['Blood Moon', '#110407', '#D90429', '#4A4E69', '#FF8FA3', '#EDF2F4'],
      ['Ectoplasm', '#06120E', '#38FF88', '#2C4A3E', '#C7FFE0', '#ECFDF5'],
      ['Bone & Ink', '#121214', '#EAE6DF', '#52525B', '#FF5C00', '#FFFFFF'],
      ['Witching Hour', '#10081F', '#C77DFF', '#3C2A6E', '#FFE066', '#F3E8FF'],
      ['Cursed Gold', '#0D0B07', '#F59E0B', '#57534E', '#FEF3C7', '#FAF7F0']
    ],
    effects: [
      { id: 'primary', label: 'Drifting Bats' },
      { id: 'secondary', label: 'Eerie Embers' }
    ]
  },

  horror: {
    id: 'horror',
    label: 'Ghost / Horror',
    spawnLabel: 'Ghost',
    styles: [
      { id: 'phantom', label: 'Phantom' },
      { id: 'poltergeist', label: 'Poltergeist' },
      { id: 'banshee', label: 'Banshee' },
      { id: 'reaper', label: 'Reaper' },
      { id: 'eye', label: 'Haunted Eye' },
      { id: 'mixed', label: 'Mixed Horror' }
    ],
    palettes: [
      ['Spectral Mist', '#06090F', '#E2E8F0', '#475569', '#38BDF8', '#F8FAFC'],
      ['Phantom Green', '#050E0B', '#6EE7B7', '#1E3A2F', '#A7F3D0', '#ECFDF5'],
      ['Crimson Dread', '#0D0406', '#EF4444', '#451A22', '#FCA5A5', '#F9FAFB'],
      ['Ashen Crypt', '#0B0B0E', '#CBD5E1', '#52525B', '#A855F7', '#FFFFFF'],
      ['Midnight Fog', '#070B19', '#93C5FD', '#334155', '#E0F2FE', '#F8FAFC'],
      ['Banshee Violet', '#0C0614', '#D8B4FE', '#4C1D95', '#FDE047', '#FAF5FF']
    ],
    effects: [
      { id: 'primary', label: 'Floating Ghosts' },
      { id: 'secondary', label: 'Spirit Orbs' }
    ]
  }
};

export const PRESETS = [
  { id: 'breathe', label: 'Breathe', sub: 'Slow sway · 3s', T: 3000 },
  { id: 'grow', label: 'Grow & Wither', sub: 'Bloom & fade · 6s', T: 6000 },
  { id: 'typed', label: 'Typed', sub: 'Type, cut, loop · 5s', T: 5000 },
  { id: 'wind', label: 'Gust', sub: 'Wave sweeps · 4s', T: 4000 },
  { id: 'reach', label: 'Reach', sub: 'Follow light · 6s', T: 6000 },
  { id: 'scatter', label: 'Scatter', sub: 'Seeded bloom · 6s', T: 6000 }
];

export const POSTER_SIZES = [
  { id: '1:1', label: '1:1', w: 1080, h: 1080 },
  { id: '9:16', label: '9:16', w: 1080, h: 1920 },
  { id: '16:9', label: '16:9', w: 1920, h: 1080 }
];

export const INITIAL_STATE = {
  world: 'flower',
  mode: 'type',
  style: 'rose',
  paletteIdx: 0,
  customPal: ['#0B0B10', '#FF4D6D', '#4CC9F0', '#FFE5EC', '#FFFFFF'],
  effects: { primary: false, secondary: false },
  preset: 'breathe',
  posterSize: '1:1',
  text: '',
  seed: 7,
  busy: false
};
