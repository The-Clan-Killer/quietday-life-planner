import type { Habit, HabitIconMode, HabitPositionId } from '../types/softhour';
import { OLD_POS_MAP, POSITION_IDS } from '../types/softhour';

export interface HabitBgPreset {
  id: string;
  name: string;
  svg: string;
}

export interface HabitIconPreset {
  id: string;
  name: string;
  paths: Array<
    | { tag: 'path'; d: string }
    | { tag: 'circle'; cx: number; cy: number; r: number; fill?: string }
    | { tag: 'rect'; x: number; y: number; width: number; height: number; rx?: number }
  >;
}

export const HABIT_BGS: HabitBgPreset[] = [
  {
    id: 'sunrise',
    name: 'Sunrise',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='s1' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#1c2350'/><stop offset='0.55' stop-color='#c85b8a'/><stop offset='1' stop-color='#ffd089'/></linearGradient></defs><rect width='200' height='200' fill='url(#s1)'/><circle cx='100' cy='140' r='42' fill='#fff5c2' opacity='0.9'/><circle cx='100' cy='140' r='28' fill='#ffb347'/></svg>`,
  },
  {
    id: 'ocean',
    name: 'Ocean',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='o1' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#7fd8ff'/><stop offset='0.55' stop-color='#2d8fd5'/><stop offset='1' stop-color='#01589e'/></linearGradient></defs><rect width='200' height='200' fill='url(#o1)'/><circle cx='100' cy='70' r='26' fill='#fff5c2' opacity='0.85'/><circle cx='100' cy='70' r='18' fill='#ffd166'/><path d='M0 120 Q50 100 100 120 T200 120 V200 H0 Z' fill='#fff' opacity='0.18'/><path d='M0 145 Q50 125 100 145 T200 145 V200 H0 Z' fill='#fff' opacity='0.22'/><path d='M0 170 Q50 150 100 170 T200 170 V200 H0 Z' fill='#fff' opacity='0.28'/></svg>`,
  },
  {
    id: 'forest',
    name: 'Forest',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='f1' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#b7f0d4'/><stop offset='0.55' stop-color='#5fb389'/><stop offset='1' stop-color='#1f5d3e'/></linearGradient></defs><rect width='200' height='200' fill='url(#f1)'/><g fill='#2d6a4f'><polygon points='40,200 20,120 60,120'/><polygon points='40,155 25,95 55,95'/><polygon points='100,200 78,115 122,115'/><polygon points='100,150 82,85 118,85'/><polygon points='160,200 140,125 180,125'/><polygon points='160,160 145,100 175,100'/></g><circle cx='150' cy='45' r='14' fill='#fff5c2' opacity='0.8'/></svg>`,
  },
  {
    id: 'sunset',
    name: 'Sunset',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='ss1' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#2a1a4a'/><stop offset='0.45' stop-color='#d9572b'/><stop offset='1' stop-color='#ffb347'/></linearGradient></defs><rect width='200' height='200' fill='url(#ss1)'/><circle cx='100' cy='145' r='44' fill='#ffe066' opacity='0.9'/><circle cx='100' cy='145' r='30' fill='#ff8a3d'/><path d='M0 170 Q50 158 100 170 T200 170 V200 H0 Z' fill='#1c1230' opacity='0.65'/></svg>`,
  },
  {
    id: 'night',
    name: 'Night',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='n1' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#04060f'/><stop offset='1' stop-color='#1e2a52'/></linearGradient></defs><rect width='200' height='200' fill='url(#n1)'/><g fill='#fff'><circle cx='30' cy='30' r='1.4'/><circle cx='70' cy='60' r='1'/><circle cx='150' cy='40' r='1.5'/><circle cx='120' cy='90' r='0.8'/><circle cx='50' cy='100' r='1.2'/><circle cx='170' cy='130' r='1'/><circle cx='90' cy='150' r='1.4'/><circle cx='140' cy='170' r='1'/></g><circle cx='150' cy='60' r='22' fill='#fef3c7'/><circle cx='140' cy='55' r='22' fill='#1e2a52'/></svg>`,
  },
  {
    id: 'mountain',
    name: 'Mountain',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='m1' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#a1c4fd'/><stop offset='1' stop-color='#e2f1ff'/></linearGradient></defs><rect width='200' height='200' fill='url(#m1)'/><circle cx='160' cy='45' r='16' fill='#fff5c2' opacity='0.9'/><polygon points='0,200 60,80 120,200' fill='#4a6fa5'/><polygon points='100,200 150,55 200,200' fill='#2c3e50'/><polygon points='60,80 45,105 75,105' fill='#fff'/><polygon points='150,55 133,88 167,88' fill='#fff'/></svg>`,
  },
  {
    id: 'aurora',
    name: 'Aurora',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='a1' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#0f172a'/><stop offset='1' stop-color='#1e1b4b'/></linearGradient></defs><rect width='200' height='200' fill='url(#a1)'/><path d='M0 70 Q50 30 100 60 T200 50 V105 Q150 125 100 95 T0 115 Z' fill='#22d3ee' opacity='0.5'/><path d='M0 115 Q50 85 100 115 T200 105 V145 Q150 165 100 135 T0 155 Z' fill='#a78bfa' opacity='0.55'/></svg>`,
  },
  {
    id: 'blossom',
    name: 'Blossom',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='b1' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ffe4e1'/><stop offset='1' stop-color='#f472b6'/></linearGradient></defs><rect width='200' height='200' fill='url(#b1)'/><g fill='#fff' opacity='0.85'><circle cx='50' cy='50' r='20'/><circle cx='150' cy='90' r='24'/><circle cx='70' cy='150' r='18'/><circle cx='140' cy='160' r='16'/></g><g fill='#f472b6' opacity='0.7'><circle cx='50' cy='50' r='8'/><circle cx='150' cy='90' r='10'/><circle cx='70' cy='150' r='7'/></g></svg>`,
  },
  {
    id: 'citrus',
    name: 'Citrus',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='c1' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#fde047'/><stop offset='1' stop-color='#f97316'/></linearGradient></defs><rect width='200' height='200' fill='url(#c1)'/><circle cx='100' cy='100' r='58' fill='#fff' opacity='0.45'/><circle cx='100' cy='100' r='42' fill='#fb923c'/><g stroke='#fff' stroke-width='3' stroke-linecap='round' opacity='0.9'><line x1='100' y1='60' x2='100' y2='100'/><line x1='140' y1='100' x2='100' y2='100'/><line x1='100' y1='140' x2='100' y2='100'/><line x1='60' y1='100' x2='100' y2='100'/><line x1='128' y1='72' x2='100' y2='100'/><line x1='128' y1='128' x2='100' y2='100'/><line x1='72' y1='128' x2='100' y2='100'/><line x1='72' y1='72' x2='100' y2='100'/></g></svg>`,
  },
  {
    id: 'lavender',
    name: 'Lavender',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='l1' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#c4b5fd'/><stop offset='1' stop-color='#6d28d9'/></linearGradient></defs><rect width='200' height='200' fill='url(#l1)'/><g fill='#fff' opacity='0.35'><circle cx='40' cy='40' r='22'/><circle cx='160' cy='40' r='16'/><circle cx='160' cy='160' r='22'/><circle cx='40' cy='160' r='16'/><circle cx='100' cy='100' r='30'/></g></svg>`,
  },
  {
    id: 'ruby',
    name: 'Ruby',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='r1' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#f87171'/><stop offset='1' stop-color='#7f1d1d'/></linearGradient></defs><rect width='200' height='200' fill='url(#r1)'/><path d='M0 200 L200 0 L200 60 L60 200 Z' fill='#fff' opacity='0.16'/><path d='M0 140 L140 0 L180 0 L0 180 Z' fill='#fff' opacity='0.1'/></svg>`,
  },
  {
    id: 'royal',
    name: 'Royal',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='ro1' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#4338ca'/><stop offset='1' stop-color='#0f172a'/></linearGradient></defs><rect width='200' height='200' fill='url(#ro1)'/><g fill='#fbbf24' opacity='0.85'><circle cx='40' cy='40' r='2.2'/><circle cx='160' cy='60' r='2.6'/><circle cx='120' cy='30' r='1.6'/><circle cx='60' cy='120' r='2.2'/><circle cx='170' cy='150' r='2.2'/><circle cx='100' cy='100' r='2.6'/><circle cx='30' cy='160' r='1.6'/></g></svg>`,
  },
  {
    id: 'mint',
    name: 'Mint',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='mi1' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#6ee7b7'/><stop offset='1' stop-color='#047857'/></linearGradient></defs><rect width='200' height='200' fill='url(#mi1)'/><g fill='#fff' opacity='0.28'><circle cx='40' cy='60' r='32'/><circle cx='160' cy='140' r='42'/><circle cx='120' cy='40' r='18'/></g></svg>`,
  },
  {
    id: 'coral',
    name: 'Coral',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='co1' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#fda4af'/><stop offset='1' stop-color='#e11d48'/></linearGradient></defs><rect width='200' height='200' fill='url(#co1)'/><g fill='#fff' opacity='0.3'><path d='M0 120 Q50 90 100 120 T200 120 V200 H0 Z'/><path d='M0 150 Q50 130 100 150 T200 150 V200 H0 Z' opacity='0.5'/></g></svg>`,
  },
  {
    id: 'gold',
    name: 'Gold',
    svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='g1' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#fde68a'/><stop offset='1' stop-color='#b45309'/></linearGradient></defs><rect width='200' height='200' fill='url(#g1)'/><g stroke='#fff' stroke-width='2' opacity='0.4' fill='none'><circle cx='100' cy='100' r='40'/><circle cx='100' cy='100' r='60'/><circle cx='100' cy='100' r='80'/></g></svg>`,
  },
];

export const HABIT_ICONS: HabitIconPreset[] = [
  { id: 'droplet', name: 'Water', paths: [{ tag: 'path', d: 'M12 2.5s7 7.8 7 12.5a7 7 0 1 1-14 0c0-4.7 7-12.5 7-12.5z' }] },
  {
    id: 'book',
    name: 'Reading',
    paths: [
      { tag: 'path', d: 'M4 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H4z' },
      { tag: 'path', d: 'M20 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z' },
    ],
  },
  {
    id: 'run',
    name: 'Exercise',
    paths: [
      { tag: 'circle', cx: 14, cy: 5, r: 2 },
      { tag: 'path', d: 'M8 9l4 2 2 4-2 4' },
      { tag: 'path', d: 'M6 20l3-5' },
      { tag: 'path', d: 'M12 19l4 3' },
    ],
  },
  {
    id: 'sun',
    name: 'Wake up',
    paths: [
      { tag: 'circle', cx: 12, cy: 12, r: 4 },
      { tag: 'path', d: 'M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1' },
    ],
  },
  { id: 'moon', name: 'Sleep', paths: [{ tag: 'path', d: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z' }] },
  {
    id: 'coffee',
    name: 'Morning',
    paths: [
      { tag: 'path', d: 'M3 9h14v5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z' },
      { tag: 'path', d: 'M17 10h1a3 3 0 0 1 0 6h-1' },
      { tag: 'path', d: 'M7 3v2M11 3v2M15 3v2' },
    ],
  },
  {
    id: 'apple',
    name: 'Healthy food',
    paths: [
      { tag: 'path', d: 'M12 7a5 5 0 0 0-5 5c0 4 3 8 5 9 2-1 5-5 5-9a5 5 0 0 0-5-5z' },
      { tag: 'path', d: 'M12 7c0-2 1-3 3-3' },
    ],
  },
  {
    id: 'heart',
    name: 'Health',
    paths: [{ tag: 'path', d: 'M12 20s-7-4.4-7-10a4.5 4.5 0 0 1 7-3.8 4.5 4.5 0 0 1 7 3.8c0 5.6-7 10-7 10z' }],
  },
  { id: 'dumbbell', name: 'Gym', paths: [{ tag: 'path', d: 'M6 9v6M3 10v4M18 9v6M21 10v4M6 12h12' }] },
  {
    id: 'bike',
    name: 'Cycle',
    paths: [
      { tag: 'circle', cx: 6, cy: 17, r: 3 },
      { tag: 'circle', cx: 18, cy: 17, r: 3 },
      { tag: 'path', d: 'M6 17l4-9h4' },
      { tag: 'path', d: 'M14 17l-2-7' },
      { tag: 'path', d: 'M10 8h4' },
    ],
  },
  {
    id: 'walk',
    name: 'Walk',
    paths: [
      { tag: 'circle', cx: 13, cy: 5, r: 2 },
      { tag: 'path', d: 'M11 8l3 1 1 4-2 3 2 5' },
      { tag: 'path', d: 'M9 21l2-5-1-4' },
    ],
  },
  {
    id: 'lotus',
    name: 'Meditation',
    paths: [
      { tag: 'path', d: 'M12 4c2 2 2 5 0 6-2-1-2-4 0-6z' },
      { tag: 'path', d: 'M6 10c3 0 5 2 6 4-3 1-6 0-6-4z' },
      { tag: 'path', d: 'M18 10c-3 0-5 2-6 4 3 1 6 0 6-4z' },
      { tag: 'path', d: 'M4 17c3 0 6 1 8 3 2-2 5-3 8-3' },
    ],
  },
  {
    id: 'pen',
    name: 'Journal',
    paths: [
      { tag: 'path', d: 'M4 20l4-1 11-11-3-3L5 16z' },
      { tag: 'path', d: 'M14 6l4 4' },
    ],
  },
  {
    id: 'music',
    name: 'Music',
    paths: [
      { tag: 'circle', cx: 8, cy: 18, r: 2.5 },
      { tag: 'circle', cx: 18, cy: 16, r: 2.5 },
      { tag: 'path', d: 'M10.5 18V7l10-2v11' },
    ],
  },
  {
    id: 'book2',
    name: 'Study',
    paths: [
      { tag: 'path', d: 'M4 4v14a2 2 0 0 0 2 2h14' },
      { tag: 'path', d: 'M4 4h12a2 2 0 0 1 2 2v14' },
      { tag: 'path', d: 'M8 8h6M8 12h6' },
    ],
  },
  {
    id: 'globe',
    name: 'Language',
    paths: [
      { tag: 'circle', cx: 12, cy: 12, r: 9 },
      { tag: 'path', d: 'M3 12h18' },
      { tag: 'path', d: 'M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z' },
    ],
  },
  {
    id: 'code',
    name: 'Code',
    paths: [
      { tag: 'path', d: 'M8 8l-4 4 4 4' },
      { tag: 'path', d: 'M16 8l4 4-4 4' },
      { tag: 'path', d: 'M14 6l-4 12' },
    ],
  },
  {
    id: 'leaf',
    name: 'Grow',
    paths: [
      { tag: 'path', d: 'M5 20c0-8 6-14 14-14 0 8-6 14-14 14z' },
      { tag: 'path', d: 'M5 20l6-6' },
    ],
  },
  {
    id: 'home',
    name: 'Tidy',
    paths: [
      { tag: 'path', d: 'M3 11l9-7 9 7' },
      { tag: 'path', d: 'M5 10v10h14V10' },
      { tag: 'path', d: 'M10 20v-6h4v6' },
    ],
  },
  {
    id: 'pill',
    name: 'Medicine',
    paths: [
      { tag: 'path', d: 'M4.9 9.1a3.5 3.5 0 0 1 5-5l9 9a3.5 3.5 0 0 1-5 5z' },
      { tag: 'path', d: 'M9.9 4.1l-5 5' },
    ],
  },
  {
    id: 'smile',
    name: 'Mood',
    paths: [
      { tag: 'circle', cx: 12, cy: 12, r: 9 },
      { tag: 'path', d: 'M8 14s1.5 2 4 2 4-2 4-2' },
      { tag: 'circle', cx: 9, cy: 9.5, r: 0.6, fill: 'currentColor' },
      { tag: 'circle', cx: 15, cy: 9.5, r: 0.6, fill: 'currentColor' },
    ],
  },
  {
    id: 'sparkles',
    name: 'Self-care',
    paths: [
      { tag: 'path', d: 'M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5z' },
      { tag: 'path', d: 'M19 14l.7 2.1L22 17l-2.3.9L19 20l-.7-2.1L16 17l2.3-.9z' },
    ],
  },
  {
    id: 'target',
    name: 'Goal',
    paths: [
      { tag: 'circle', cx: 12, cy: 12, r: 9 },
      { tag: 'circle', cx: 12, cy: 12, r: 5 },
      { tag: 'circle', cx: 12, cy: 12, r: 1.5 },
    ],
  },
  {
    id: 'star',
    name: 'Favorite',
    paths: [{ tag: 'path', d: 'M12 3l2.7 5.7 6.3.7-4.7 4.3 1.3 6.2L12 16.9l-5.6 3 1.3-6.2L3 9.4l6.3-.7z' }],
  },
  {
    id: 'brush',
    name: 'Brush teeth',
    paths: [
      { tag: 'rect', x: 6, y: 3, width: 4, height: 10, rx: 2 },
      { tag: 'path', d: 'M8 13v6' },
      { tag: 'path', d: 'M8 19c-1 1-3 1-3 0s1-2 3-1' },
    ],
  },
  {
    id: 'shower',
    name: 'Shower',
    paths: [
      { tag: 'path', d: 'M4 20h16' },
      { tag: 'path', d: 'M8 20V8a4 4 0 0 1 8 0' },
      { tag: 'path', d: 'M8 8h8' },
      { tag: 'circle', cx: 10, cy: 12, r: 0.6, fill: 'currentColor' },
      { tag: 'circle', cx: 12, cy: 13, r: 0.6, fill: 'currentColor' },
      { tag: 'circle', cx: 14, cy: 12, r: 0.6, fill: 'currentColor' },
      { tag: 'circle', cx: 10, cy: 16, r: 0.6, fill: 'currentColor' },
      { tag: 'circle', cx: 14, cy: 16, r: 0.6, fill: 'currentColor' },
    ],
  },
  {
    id: 'flower',
    name: 'Garden',
    paths: [
      { tag: 'circle', cx: 12, cy: 12, r: 3 },
      { tag: 'path', d: 'M12 9c-2-3 0-6 0-6s2 3 0 6z' },
      { tag: 'path', d: 'M12 15c-2 3 0 6 0 6s2-3 0-6z' },
      { tag: 'path', d: 'M9 12c-3-2-6 0-6 0s3 2 6 0z' },
      { tag: 'path', d: 'M15 12c3-2 6 0 6 0s-3 2-6 0z' },
    ],
  },
  {
    id: 'dollar',
    name: 'Save',
    paths: [
      { tag: 'circle', cx: 12, cy: 12, r: 9 },
      { tag: 'path', d: 'M12 7v10' },
      { tag: 'path', d: 'M15 9.5c0-1-1.3-2-3-2s-3 1-3 2 1.5 1.7 3 2 3 .7 3 2-1.3 2-3 2-3-1-3-2' },
    ],
  },
  {
    id: 'brain',
    name: 'Mind',
    paths: [
      { tag: 'path', d: 'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-1 5 3 3 0 0 0 1 5 3 3 0 0 0 3 3h1V4z' },
      { tag: 'path', d: 'M15 4a3 3 0 0 1 3 3 3 3 0 0 1 1 5 3 3 0 0 1-1 5 3 3 0 0 1-3 3h-1V4z' },
    ],
  },
  { id: 'activity', name: 'Active', paths: [{ tag: 'path', d: 'M3 12h4l2-7 4 14 2-7h6' }] },
  {
    id: 'guitar',
    name: 'Instrument',
    paths: [
      { tag: 'path', d: 'M15 3l6 6' },
      { tag: 'path', d: 'M14 4l6 6' },
      { tag: 'circle', cx: 8, cy: 16, r: 5 },
      { tag: 'circle', cx: 8, cy: 16, r: 1.5 },
      { tag: 'path', d: 'M11 13l4-4' },
    ],
  },
];

export const EMOJI_TO_ICON: Record<string, string> = {
  '💧': 'droplet',
  '📖': 'book',
  '📚': 'book',
  '🏃': 'run',
  '☕': 'coffee',
  '🌙': 'moon',
  '☀️': 'sun',
  '🧘': 'lotus',
  '❤️': 'heart',
  '🍎': 'apple',
  '🏋️': 'dumbbell',
  '🏋': 'dumbbell',
  '🚴': 'bike',
  '🚶': 'walk',
  '🚶‍♂️': 'walk',
  '✍️': 'pen',
  '🎵': 'music',
  '🎓': 'book2',
  '🌍': 'globe',
  '💻': 'code',
  '🌱': 'leaf',
  '🏠': 'home',
  '💊': 'pill',
  '😊': 'smile',
  '✨': 'sparkles',
  '🎯': 'target',
  '⭐': 'star',
  '🪥': 'brush',
  '🚿': 'shower',
  '🌸': 'flower',
  '💰': 'dollar',
  '🧠': 'brain',
  '🎸': 'guitar',
};

export function habitBgCss(svgStr: string): string {
  return `url('data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr).replace(/'/g, '%27')}')`;
}

export function resolveHabitBgId(h: Pick<Habit, 'id' | 'name' | 'svg'>): string {
  if (h.svg && HABIT_BGS.some((b) => b.id === h.svg)) return h.svg;
  let hash = 0;
  const key = h.id || h.name || 'x';
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % HABIT_BGS.length;
  return HABIT_BGS[hash].id;
}

export function getHabitBgSvg(id: string): string {
  return (HABIT_BGS.find((b) => b.id === id) || HABIT_BGS[0]).svg;
}

export function resolveHabitIconId(h: Pick<Habit, 'id' | 'name' | 'icon' | 'emoji'>): string {
  if (h.icon && HABIT_ICONS.some((x) => x.id === h.icon)) return h.icon;
  if (h.emoji && EMOJI_TO_ICON[h.emoji]) return EMOJI_TO_ICON[h.emoji];
  let hash = 0;
  const key = h.id || h.name || 'x';
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % HABIT_ICONS.length;
  return HABIT_ICONS[hash].id;
}

export function resolveHabitType(h: Pick<Habit, 'iconType' | 'icon' | 'emoji'>): HabitIconMode {
  if (h.iconType === 'emoji' || h.iconType === 'icon') return h.iconType;
  if (h.icon && HABIT_ICONS.some((x) => x.id === h.icon)) return 'icon';
  if (h.emoji) return 'emoji';
  return 'icon';
}

export function resolveHabitPos(pos?: string): HabitPositionId {
  if (!pos) return 'center';
  const mapped = OLD_POS_MAP[pos] || pos;
  return POSITION_IDS.includes(mapped as HabitPositionId) ? (mapped as HabitPositionId) : 'center';
}
