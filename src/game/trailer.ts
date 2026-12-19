import { MusicMode } from './audio';
import { BossId } from './types';

export type TrailerShotKind =
  | 'courtyard_sweep'
  | 'bridge_march'
  | 'boss_orbit'
  | 'boss_low_push'
  | 'dragon_reveal'
  | 'inventory_showcase'
  | 'arsenal_clash'
  | 'finale_pullback';

export type TrailerFxKind = 'bell' | 'roar' | 'slam' | 'parry' | 'burst';

export interface TrailerShot {
  id: string;
  startSec: number;
  endSec: number;
  bossId: BossId;
  musicMode: MusicMode;
  shotKind: TrailerShotKind;
  showGuards?: boolean;
  eyebrow: string;
  headline: string;
  subtitle: string;
  accentHex: string;
  isFinale?: boolean;
  entryFx?: TrailerFxKind;
  midFx?: { atProgress: number; fx: TrailerFxKind };
}

export const TRAILER_DURATION_SEC = 52;

export const TRAILER_SHOTS: TrailerShot[] = [
  {
    id: 'opening',
    startSec: 0,
    endSec: 6.0,
    bossId: 'vaelen',
    musicMode: 'exploring',
    shotKind: 'courtyard_sweep',
    eyebrow: 'OFFICIAL GAMEPLAY TRAILER',
    headline: 'NOCTURNE VIGIL',
    subtitle: 'A Dark-Fantasy Boss Rush in Full 3D',
    accentHex: '#f59e0b',
    entryFx: 'bell',
    midFx: { atProgress: 0.62, fx: 'burst' },
  },
  {
    id: 'bridge',
    startSec: 6.0,
    endSec: 12.5,
    bossId: 'drakath',
    musicMode: 'exploring',
    shotKind: 'bridge_march',
    showGuards: true,
    eyebrow: 'SIX DEADLY REALMS',
    headline: 'BRAVE THE CITADEL',
    subtitle: 'March the 85m Wyrmspire Bridge, Guards & Fog Gates',
    accentHex: '#fb923c',
    entryFx: 'burst',
    midFx: { atProgress: 0.55, fx: 'bell' },
  },
  {
    id: 'seraphina',
    startSec: 12.5,
    endSec: 18.5,
    bossId: 'seraphina',
    musicMode: 'boss',
    shotKind: 'boss_orbit',
    eyebrow: 'SEVEN UNIQUE BOSSES',
    headline: 'MASTER THE DUEL',
    subtitle: 'Timed Parries · Perfect Dodges · Stagger Ripostes',
    accentHex: '#60a5fa',
    entryFx: 'parry',
    midFx: { atProgress: 0.5, fx: 'parry' },
  },
  {
    id: 'malakor',
    startSec: 18.5,
    endSec: 24.0,
    bossId: 'malakor',
    musicMode: 'boss',
    shotKind: 'boss_low_push',
    eyebrow: 'SOVEREIGNS OF ASH',
    headline: 'BREAK THEIR STANCE',
    subtitle: 'Colossal Foes, Brutal Shockwaves & Phase II Fury',
    accentHex: '#f59e0b',
    entryFx: 'slam',
    midFx: { atProgress: 0.52, fx: 'slam' },
  },
  {
    id: 'drakath',
    startSec: 24.0,
    endSec: 32.5,
    bossId: 'drakath',
    musicMode: 'boss_phase2',
    shotKind: 'dragon_reveal',
    eyebrow: 'TWO-STAGE SHOWSTOPPER',
    headline: 'SLAY THE DRAGON',
    subtitle: 'Defeat Four-Eyed Drakath — Then Face Rider Kaelen',
    accentHex: '#f43f5e',
    entryFx: 'roar',
    midFx: { atProgress: 0.48, fx: 'roar' },
  },
  {
    id: 'inventory',
    startSec: 32.5,
    endSec: 40.5,
    bossId: 'drakath',
    musicMode: 'boss',
    shotKind: 'inventory_showcase',
    eyebrow: 'REALISTIC ARMORY & RELICS',
    headline: 'GEAR UP FOR WAR',
    subtitle: 'Every Boss Drops a Sword, Shield, Armor, Bow & Ring',
    accentHex: '#fbbf24',
    entryFx: 'bell',
    midFx: { atProgress: 0.55, fx: 'burst' },
  },
  {
    id: 'aurelius',
    startSec: 40.5,
    endSec: 46.5,
    bossId: 'aurelius',
    musicMode: 'boss_phase2',
    shotKind: 'arsenal_clash',
    eyebrow: 'SECRET SANCTUM',
    headline: 'FACE THE LIONGUARD',
    subtitle: 'Unlock the Citadel Minigun & Ancient Relics',
    accentHex: '#e5b857',
    entryFx: 'parry',
    midFx: { atProgress: 0.5, fx: 'slam' },
  },
  {
    id: 'finale',
    startSec: 46.5,
    endSec: TRAILER_DURATION_SEC,
    bossId: 'drakath',
    musicMode: 'boss_phase2',
    shotKind: 'finale_pullback',
    eyebrow: 'EXPERIENCE THE FULL ORCHESTRAL SCORE',
    headline: 'NOCTURNE VIGIL',
    subtitle: 'PLAY FREE NOW',
    accentHex: '#fbbf24',
    isFinale: true,
    entryFx: 'bell',
  },
];

export function getTrailerShotAt(elapsedSec: number): {
  shot: TrailerShot;
  shotProgress: number;
  fadeAlpha: number;
} {
  const clamped = Math.max(0, Math.min(TRAILER_DURATION_SEC, elapsedSec));
  const shot =
    TRAILER_SHOTS.find((s) => clamped >= s.startSec && clamped < s.endSec) ??
    TRAILER_SHOTS[TRAILER_SHOTS.length - 1];
  const dur = Math.max(0.01, shot.endSec - shot.startSec);
  const localT = Math.max(0, Math.min(dur, clamped - shot.startSec));
  const shotProgress = localT / dur;

  const fadeIn = shot.id === 'opening' ? 1 : Math.min(1, localT / 0.42);
  const fadeOut =
    shot.isFinale
      ? Math.min(1, Math.max(0, (dur - localT) / 1.1))
      : Math.min(1, Math.max(0, (dur - localT) / 0.35));

  return {
    shot,
    shotProgress,
    fadeAlpha: Math.min(fadeIn, fadeOut),
  };
}
