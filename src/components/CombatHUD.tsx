import React from 'react';
import { Backpack, ChevronDown, ChevronUp, Crosshair, DoorOpen, Flame, Pause, RotateCcw, Shield, ShieldPlus, Smartphone, Sparkles, Sword, Volume2, VolumeX, Zap, ZoomIn, ZoomOut } from 'lucide-react';
import { InventoryState } from '../game/items';
import { HudState } from '../game/types';
import { ItemArtwork, MushroomCapIcon } from './ItemArtwork';
import { MobileControls } from './MobileControls';

type ConsumableId = keyof InventoryState['consumables'];

interface CombatHUDProps {
  hud: HudState;
  muted: boolean;
  isMobileMode: boolean;
  controlsCollapsed: boolean;
  inventoryOpen: boolean;
  consumables: InventoryState['consumables'];
  souls: number;
  soulLevel: number;
  onToggleMute: () => void;
  onToggleMobileMode: () => void;
  onRestartGame: () => void;
  onTogglePause: () => void;
  onToggleLockOn: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onCycleCameraView: () => void;
  onToggleControls: () => void;
  onOpenInventory: () => void;
  onOpenBonfire: () => void;
  onEnterBossArena: () => void;
  onDrinkCureLiquid: () => void;
  onVirtualMove: (x: number, y: number) => void;
  onFireHold: (held: boolean) => void;
  onGuardHold: (held: boolean) => void;
  onLightAttack: () => void;
  onHeavyAttack: () => void;
  onBowShot: () => void;
  onParryTap: () => void;
  onDodge: () => void;
  onHeal: () => void;
  onUseConsumable: (id: ConsumableId) => void;
  onActivateMushroom: () => void;
  onMinigunHold: (held: boolean) => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export const CombatHUD: React.FC<CombatHUDProps> = ({
  hud,
  muted,
  isMobileMode,
  controlsCollapsed,
  inventoryOpen,
  consumables,
  souls,
  soulLevel,
  onToggleMute,
  onToggleMobileMode,
  onRestartGame,
  onTogglePause,
  onToggleLockOn,
  onZoomIn,
  onZoomOut,
  onCycleCameraView,
  onToggleControls,
  onOpenInventory,
  onOpenBonfire,
  onEnterBossArena,
  onDrinkCureLiquid,
  onVirtualMove,
  onFireHold,
  onGuardHold,
  onLightAttack,
  onHeavyAttack,
  onBowShot,
  onParryTap,
  onDodge,
  onHeal,
  onUseConsumable,
  onActivateMushroom,
  onMinigunHold,
}) => {
  if (inventoryOpen) return null;

  const isFighting = hud.phase === 'fighting';
  const isExploring = hud.phase === 'exploring';
  const isPlayable = isFighting || isExploring;
  const hpPct = Math.max(0, Math.min(100, (hud.playerHp / hud.playerMaxHp) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.playerStamina / hud.playerMaxStamina) * 100));
  const bossHpPct = Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100));
  const bossPosturePct = Math.max(0, Math.min(100, (hud.bossPosture / hud.bossMaxPosture) * 100));

  const hasAnyBuff = hud.oilBuffSec > 0 || hud.ironbarkBuffSec > 0 || hud.tonicBuffSec > 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
      {/* Crimson Screen-Edge Damage Flash Vignette */}
      {isPlayable && hud.damageFlash > 0.01 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-75"
          style={{
            opacity: Math.min(1, hud.damageFlash),
            background:
              'radial-gradient(ellipse at center, transparent 48%, rgba(190, 18, 60, 0.34) 82%, rgba(159, 18, 57, 0.62) 100%)',
          }}
        />
      )}

      {/* Floating 3D-Projected Damage Numbers */}
      {isPlayable && hud.damageNumbers.length > 0 && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
          {hud.damageNumbers.map((n) => (
            <span
              key={n.id}
              style={{ left: `${n.xPct}%`, top: `${n.yPct}%` }}
              className={`animate-float-damage absolute font-mono-num font-bold tracking-tight select-none whitespace-nowrap drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
                n.big ? 'text-2xl sm:text-3xl' : 'text-base sm:text-lg'
              } ${
                n.tone === 'gold'
                  ? 'text-amber-300'
                  : n.tone === 'crimson'
                  ? 'text-rose-400'
                  : n.tone === 'lime'
                  ? 'text-lime-300'
                  : n.tone === 'emerald'
                  ? 'text-emerald-300'
                  : 'text-stone-100'
              }`}
            >
              {n.text}
            </span>
          ))}
        </div>
      )}

      {/* Mid-Right Combo Streak Counter & Bonus Damage */}
      {isPlayable && hud.comboCount >= 2 && (
        <div
          className={`pointer-events-none fixed right-3 sm:right-6 z-20 rounded-lg border px-2.5 sm:px-3 py-1.5 sm:py-2 text-right transition-colors ${
            isMobileMode ? 'top-36 w-28' : 'top-1/2 -translate-y-1/2 w-36'
          } ${
            hud.comboCount >= 10
              ? 'bg-[#1a1207]/90 border-amber-400/70 shadow-[0_0_20px_rgba(251,191,36,0.35)]'
              : 'bg-[#090c14]/88 border-white/15'
          }`}
        >
          <div className="flex items-baseline justify-end gap-1.5 leading-none">
            <span
              className={`font-display text-2xl sm:text-3xl font-bold font-mono-num ${
                hud.comboCount >= 10 ? 'text-amber-300' : 'text-stone-100'
              }`}
            >
              {hud.comboCount}
            </span>
            <span className="text-[11px] font-semibold tracking-wider text-stone-300">HIT</span>
          </div>
          <div className="mt-1.5 h-1 w-full rounded-sm bg-stone-900 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${
                hud.comboCount >= 10
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                  : 'bg-gradient-to-r from-sky-500 to-amber-300'
              }`}
              style={{ width: `${hud.comboTimerPct}%` }}
            />
          </div>
          <div
            className={`mt-1 font-mono-num text-[11px] font-semibold ${
              hud.comboBonusPct > 0
                ? hud.comboCount >= 10
                  ? 'text-amber-300'
                  : 'text-sky-300'
                : 'text-stone-400'
            }`}
          >
            +{hud.comboBonusPct}% DMG
          </div>
        </div>
      )}

      {/* Top Row: Player Vitals | Boss Health Bar | Utility Controls */}
      <div className="relative z-10 flex flex-wrap md:flex-nowrap items-start justify-between gap-2 sm:gap-4 pt-[env(safe-area-inset-top)]">
        {/* Top-Left: Player Vitals */}
        {isPlayable ? (
          <div className="pointer-events-auto w-44 sm:w-64 md:w-72 bg-[#090c14]/88 border border-white/10 rounded-lg p-2 sm:p-3.5 order-1">
            <div className="flex items-baseline justify-between mb-1.5">
              <span className="text-xs font-semibold tracking-wide text-stone-200">
                Vigilant Knight · SL {soulLevel}
              </span>
              <span className="font-mono-num text-xs text-stone-400">
                {hud.playerHp} / {hud.playerMaxHp} HP
              </span>
            </div>
            <div className="h-2.5 w-full bg-stone-900 rounded-sm overflow-hidden mb-2 border border-white/5">
              <div
                className="h-full bg-gradient-to-r from-rose-800 to-rose-500 transition-[width] duration-150"
                style={{ width: `${hpPct}%` }}
              />
            </div>

            <div className="flex items-baseline justify-between mb-1">
              <span className="text-[11px] text-stone-400">Stamina</span>
              <span className="font-mono-num text-[11px] text-stone-400">{hud.playerStamina}</span>
            </div>
            <div className="h-1.5 w-full bg-stone-900 rounded-sm overflow-hidden mb-2.5">
              <div
                className="h-full bg-gradient-to-r from-emerald-700 to-emerald-400 transition-[width] duration-75"
                style={{ width: `${stamPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-stone-300 border-t border-white/10 pt-2">
              <span>
                Vials <span className="font-mono-num font-semibold text-rose-400">{hud.flasks}/{hud.maxFlasks}</span>
              </span>
              <span className="text-stone-500" aria-hidden="true">·</span>
              <span>
                Souls <span className="font-mono-num font-semibold text-orange-300">{souls}</span>
              </span>
              <span className="text-stone-500" aria-hidden="true">·</span>
              <span className="font-mono-num text-stone-300">{formatTime(hud.elapsedTime)}</span>
            </div>

            {hasAnyBuff && (
              <div className="mt-2 pt-1.5 border-t border-white/10 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono-num">
                {hud.oilBuffSec > 0 && (
                  <span className="text-orange-300">Ember +{Math.ceil(hud.oilBuffSec)}s</span>
                )}
                {hud.ironbarkBuffSec > 0 && (
                  <span className="text-emerald-300">Ironbark {Math.ceil(hud.ironbarkBuffSec)}s</span>
                )}
                {hud.tonicBuffSec > 0 && (
                  <span className="text-sky-300">Tonic {Math.ceil(hud.tonicBuffSec)}s</span>
                )}
              </div>
            )}
            {hud.zombieBites > 0 && !hud.playerIsZombie && (
              <div className="mt-2 pt-1.5 border-t border-lime-500/30 flex items-center justify-between text-[11px] font-semibold text-lime-300">
                <span>Zombie Infection</span>
                <span className="font-mono-num">Bites: {hud.zombieBites}</span>
              </div>
            )}
            {hud.playerIsZombie && (
              <div className="mt-2 pt-1.5 border-t border-lime-400/40 text-[11px] font-semibold text-lime-300">
                Playing as Rotmaw · Beat AI Knight #{Math.max(1, hud.aiKnightWave)}
              </div>
            )}
          </div>
        ) : (
          <div className="pointer-events-auto">
            <span className="font-display text-lg sm:text-xl font-semibold tracking-wider text-stone-100">
              Nocturne Vigil
            </span>
          </div>
        )}

        {/* Top-Center: Level Exploration Banner OR Boss Health & Posture */}
        {isExploring && (
          <div className="pointer-events-auto w-full md:flex-1 max-w-xl mx-auto flex flex-col items-center order-3 md:order-2">
            <div className="w-full bg-[#090c14]/90 border border-amber-400/25 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold tracking-wide text-amber-300">
                  {hud.zoneName}
                </div>
                <div className="text-xs text-stone-300 mt-0.5">
                  {hud.activeBossId === 'drakath'
                    ? 'March the 85m Dragon Bridge north to the Fog Gate'
                    : 'Walk north to the Fog Gate'}{' '}
                  · {hud.activeBossId === 'rotmaw' ? 'Zombies left:' : 'Guards left:'}{' '}
                  <span className={`font-mono-num font-semibold ${hud.activeBossId === 'rotmaw' ? 'text-lime-300' : 'text-amber-200'}`}>
                    {hud.enemiesRemaining} / {hud.enemiesTotal}
                  </span>
                </div>
              </div>
              {!hud.playerIsZombie && (
                <div className="flex items-center gap-2 shrink-0">
                  {hud.nearBonfire && (
                    <button
                      type="button"
                      onClick={onOpenBonfire}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-orange-600 hover:bg-orange-500 text-stone-950 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>Bonfire [B]</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onEnterBossArena}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      hud.nearFogGate
                        ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                        : 'bg-stone-800 hover:bg-stone-700 text-amber-200 border border-amber-400/30'
                    }`}
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span>{hud.nearFogGate ? 'Traverse Fog [E]' : 'Enter Boss Fog'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {isFighting && (
          <div className="w-full md:flex-1 max-w-xl mx-auto flex flex-col items-center order-3 md:order-2">
            <div className="text-[11px] font-medium tracking-wide text-amber-300/85 mb-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              {hud.zoneName}
            </div>
            <div className="w-full bg-[#090c14]/88 border border-white/10 rounded-lg px-4 py-3">
              <div className="flex items-baseline justify-between gap-3 mb-1.5">
                <div className="flex items-baseline gap-2 min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-semibold text-stone-100 truncate">
                    {hud.bossName}
                  </h2>
                  <span className="hidden sm:inline text-xs text-stone-400 truncate">
                    {hud.bossTitle}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-xs">
                  {hud.bossPhase2 && (
                    <span className="text-rose-400 font-medium">
                      {hud.activeBossId === 'drakath' ? 'Stage II · Rider' : 'Phase II'}
                    </span>
                  )}
                  <span className="font-mono-num text-stone-300">
                    {hud.bossHp} / {hud.bossMaxHp}
                  </span>
                </div>
              </div>

              <div className="h-3 w-full bg-stone-950 rounded-sm overflow-hidden border border-white/10 mb-1.5">
                <div
                  className="h-full bg-gradient-to-r from-red-900 via-rose-700 to-amber-600 transition-[width] duration-150"
                  style={{ width: `${bossHpPct}%` }}
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] text-amber-300/80 shrink-0">Posture</span>
                <div className="h-1.5 flex-1 bg-stone-950 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-100 ${
                      hud.bossStaggered ? 'bg-amber-300' : 'bg-amber-500'
                    }`}
                    style={{ width: `${bossPosturePct}%` }}
                  />
                </div>
              </div>
            </div>

            {hud.bossMoveWarning && (
              <div className="mt-2 px-3.5 py-1 bg-[#19090d]/95 border border-rose-500/40 rounded text-xs font-semibold tracking-wide text-rose-200">
                {hud.bossMoveWarning}
              </div>
            )}
          </div>
        )}

        {/* Top-Right: Clean Utility Actions */}
        <div className="pointer-events-auto flex flex-wrap md:flex-nowrap items-center justify-end gap-1.5 sm:gap-2 shrink-0 order-2 md:order-3">
          {isPlayable && !hud.playerIsZombie && (
            <>
              <button
                type="button"
                onClick={onOpenBonfire}
                aria-label="Bonfire"
                className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs font-medium rounded-lg bg-[#160d09]/90 border border-orange-500/35 text-orange-200 hover:text-white hover:border-orange-400/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                <span className="hidden lg:inline">Bonfire [B]</span>
              </button>
              <button
                type="button"
                onClick={onOpenInventory}
                aria-label="Armory"
                className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs font-medium rounded-lg bg-[#090c14]/90 border border-white/10 text-amber-200 hover:text-white hover:border-amber-400/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Backpack className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Armory [I]</span>
              </button>
              <button
                type="button"
                onClick={onToggleLockOn}
                aria-label={hud.lockOn ? 'Lock-On' : 'Free Cam'}
                className={`inline-flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  hud.lockOn
                    ? 'bg-slate-800/95 border-sky-400/40 text-sky-200'
                    : 'bg-[#090c14]/90 border-white/10 text-stone-300 hover:text-white'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{hud.lockOn ? 'Lock-On' : 'Free Cam'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onToggleMobileMode}
            aria-label={isMobileMode ? 'Switch to keyboard controls' : 'Switch to mobile touch controls'}
            title={isMobileMode ? 'Hide touch controls' : 'Show touch controls'}
            className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isMobileMode
                ? 'bg-sky-950/90 border-sky-400/50 text-sky-200'
                : 'bg-[#090c14]/90 border-white/10 text-stone-300 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{isMobileMode ? 'Touch' : 'Touch'}</span>
          </button>
          <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#090c14]/90 overflow-hidden shrink-0">
            <button
              type="button"
              onClick={onZoomIn}
              aria-label="Zoom in"
              title="Zoom in toward first-person (=)"
              className="px-2 py-2 text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onCycleCameraView}
              title="Switch camera view: 1st Person / 3rd Person / Far / Very Far (V)"
              className="px-2.5 py-2 text-xs font-medium text-sky-200 hover:text-white hover:bg-white/10 border-x border-white/10 transition-colors whitespace-nowrap cursor-pointer"
            >
              {hud.cameraZoom <= 0.12
                ? '1st Person'
                : hud.cameraZoom < 1.5
                ? '3rd Person'
                : hud.cameraZoom < 2.6
                ? 'Far View'
                : 'Very Far'}
            </button>
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Zoom out"
              title="Zoom out to far view (-)"
              className="px-2 py-2 text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={onRestartGame}
            aria-label="Restart whole game"
            title="Restart the whole game and reset progress"
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hud.playerIsZombie
                ? 'bg-lime-950/90 border-lime-400 text-lime-100 hover:bg-lime-900 shadow-[0_0_16px_rgba(132,204,22,0.45)] animate-pulse'
                : 'bg-[#090c14]/90 border-rose-400/30 text-rose-200 hover:text-white hover:border-rose-300/60 hover:bg-rose-950/60'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{hud.playerIsZombie ? 'Restart to Return' : 'Restart'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#090c14]/90 border border-white/10 text-stone-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Audio'}</span>
          </button>
          {isPlayable && !hud.playerIsZombie && (
            <button
              type="button"
              onClick={onTogglePause}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#090c14]/90 border border-white/10 text-stone-200 hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Pause</span>
            </button>
          )}
        </div>
      </div>

      {/* Subtle Upper-Center Callout (never blocks the duel) */}
      {isPlayable && hud.callout && (
        <div className="pointer-events-none self-center -mt-4 text-center">
          <div
            className={`font-display text-xl sm:text-2xl font-bold tracking-wider drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] ${
              hud.callout.tone === 'gold'
                ? 'text-amber-300'
                : hud.callout.tone === 'crimson'
                ? 'text-rose-400'
                : hud.callout.tone === 'emerald'
                ? 'text-emerald-300'
                : 'text-sky-200'
            }`}
          >
            {hud.callout.text}
          </div>
          {hud.callout.subtext && (
            <div className="text-xs font-medium text-stone-200 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
              {hud.callout.subtext}
            </div>
          )}
        </div>
      )}

      {/* Bottom-Center Rotmaw / Cure Liquid Banner + Collapsible Combat Dock */}
      {isPlayable && hud.playerIsZombie && (
        <div className="pointer-events-auto self-center max-w-xl mb-2 bg-[#0b1614]/92 border border-teal-400/50 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row items-center gap-3 shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
          <div className="text-center sm:text-left">
            <div className="font-display text-sm font-bold tracking-wide text-teal-200">
              {hud.cureLiquidDropped
                ? 'Cure Liquid Dropped!'
                : `You Are Rotmaw — Fight AI Knight #${Math.max(1, hud.aiKnightWave)}`}
            </div>
            <div className="text-xs text-stone-200 mt-0.5">
              {hud.cureLiquidDropped
                ? hud.nextAiKnightSec > 0
                  ? `Drink the liquid now or another AI Knight comes in ${hud.nextAiKnightSec}s!`
                  : 'Walk onto the glowing liquid or press [E] to return to your Knight!'
                : 'Defeat the AI Knight to make him drop the Cure Liquid!'}
            </div>
          </div>
          {hud.cureLiquidDropped && (
            <button
              type="button"
              onClick={onDrinkCureLiquid}
              className="px-3.5 py-2 text-xs font-bold rounded-lg bg-teal-400 hover:bg-teal-300 text-stone-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_0_16px_rgba(45,212,191,0.5)]"
            >
              Drink Cure Liquid [E]
            </button>
          )}
        </div>
      )}

      {isPlayable && isMobileMode && (
        <MobileControls
          hud={hud}
          consumables={consumables}
          onMove={onVirtualMove}
          onLightAttack={onLightAttack}
          onFireHold={onFireHold}
          onHeavyAttack={onHeavyAttack}
          onBowShot={onBowShot}
          onGuardHold={onGuardHold}
          onDodge={onDodge}
          onHeal={onHeal}
          onActivateMushroom={onActivateMushroom}
          onMinigunHold={onMinigunHold}
          onUseConsumable={onUseConsumable}
        />
      )}

      {isPlayable && !isMobileMode && (
        <div className="pointer-events-auto self-center flex flex-col items-center max-w-[95vw]">
          <button
            type="button"
            onClick={onToggleControls}
            className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium text-stone-300 bg-[#090c14]/90 border border-white/10 rounded-t-md hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            {controlsCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            <span>{controlsCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
          </button>

          {!controlsCollapsed && (
            <div className="bg-[#090c14]/92 border border-white/10 rounded-xl px-3 py-2.5 flex flex-col items-center gap-2">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onLightAttack}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-stone-800/90 hover:bg-stone-700 text-stone-100 border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Sword className="w-3.5 h-3.5 text-sky-300" />
                  <span>{hud.isMinigunEquipped ? 'Fire Minigun (10-Hit)' : 'Slash'}</span>
                  <span className="font-mono-num text-[10px] text-stone-400">
                    {hud.isMinigunEquipped ? 'Hold J / Click' : 'J / Click'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onHeavyAttack}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    hud.riposteReady
                      ? 'bg-amber-600 hover:bg-amber-500 text-stone-950 border-amber-300 font-semibold'
                      : 'bg-stone-800/90 hover:bg-stone-700 text-stone-100 border-white/10'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>{hud.riposteReady ? 'Riposte!' : 'Heavy'}</span>
                  <span className={`font-mono-num text-[10px] ${hud.riposteReady ? 'text-stone-900' : 'text-stone-400'}`}>
                    K / E
                  </span>
                </button>

                <button
                  type="button"
                  disabled={hud.bowCooldownSec > 0}
                  onClick={onBowShot}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-stone-800/90 hover:bg-stone-700 disabled:opacity-55 text-stone-100 border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5 text-amber-300" />
                  <span>{hud.bowCooldownSec > 0 ? `Draw ${hud.bowCooldownSec.toFixed(1)}s` : 'Shoot Bow'}</span>
                  <span className="font-mono-num text-[10px] text-stone-400">C</span>
                </button>

                <button
                  type="button"
                  onClick={onParryTap}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    hud.isGuarding
                      ? 'bg-sky-900/90 border-sky-400 text-sky-100'
                      : 'bg-stone-800/90 hover:bg-stone-700 text-stone-100 border-white/10'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 text-amber-300" />
                  <span>Parry / Guard</span>
                  <span className="font-mono-num text-[10px] text-stone-400">Q / F / RMB</span>
                </button>

                <button
                  type="button"
                  onClick={onDodge}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-stone-800/90 hover:bg-stone-700 text-stone-100 border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Dodge Roll</span>
                  <span className="font-mono-num text-[10px] text-stone-400">Space</span>
                </button>

                <button
                  type="button"
                  onClick={onHeal}
                  disabled={hud.flasks <= 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-rose-950/80 hover:bg-rose-900 disabled:opacity-40 text-rose-100 border border-rose-500/30 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Heal Vial ({hud.flasks})</span>
                  <span className="font-mono-num text-[10px] text-rose-300">R</span>
                </button>

                <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-white/10 text-[11px] text-stone-400 whitespace-nowrap">
                  <span>Move: WASD</span>
                  <span aria-hidden="true">·</span>
                  <span>Lock: Tab</span>
                </div>
              </div>

              {/* 3-Slot Consumable Quick-Belt */}
              <div className="w-full pt-1.5 border-t border-white/8 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={consumables.whetstone_oil <= 0}
                  onClick={() => onUseConsumable('whetstone_oil')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    hud.oilBuffSec > 0
                      ? 'bg-orange-950/85 border-orange-400/60 text-orange-200'
                      : 'bg-stone-900/90 hover:bg-stone-800 border-white/10 text-stone-200'
                  }`}
                >
                  <Flame className="w-3 h-3 text-orange-400" />
                  <span>Ember Oil (x{consumables.whetstone_oil})</span>
                  <span className="font-mono-num text-[10px] text-stone-400">
                    {hud.oilBuffSec > 0 ? `${Math.ceil(hud.oilBuffSec)}s` : '[1]'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={consumables.ironbark_draft <= 0}
                  onClick={() => onUseConsumable('ironbark_draft')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    hud.ironbarkBuffSec > 0
                      ? 'bg-emerald-950/85 border-emerald-400/60 text-emerald-200'
                      : 'bg-stone-900/90 hover:bg-stone-800 border-white/10 text-stone-200'
                  }`}
                >
                  <ShieldPlus className="w-3 h-3 text-emerald-400" />
                  <span>Ironbark (x{consumables.ironbark_draft})</span>
                  <span className="font-mono-num text-[10px] text-stone-400">
                    {hud.ironbarkBuffSec > 0 ? `${Math.ceil(hud.ironbarkBuffSec)}s` : '[2]'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={consumables.stamina_tonic <= 0}
                  onClick={() => onUseConsumable('stamina_tonic')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    hud.tonicBuffSec > 0
                      ? 'bg-sky-950/85 border-sky-400/60 text-sky-200'
                      : 'bg-stone-900/90 hover:bg-stone-800 border-white/10 text-stone-200'
                  }`}
                >
                  <Zap className="w-3 h-3 text-sky-400" />
                  <span>Stamina Tonic (x{consumables.stamina_tonic})</span>
                  <span className="font-mono-num text-[10px] text-stone-400">
                    {hud.tonicBuffSec > 0 ? `${Math.ceil(hud.tonicBuffSec)}s` : '[3]'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom-Left Corner Mushroom Power Button (Desktop only; mobile has left thumb button) */}
      {isPlayable && !isMobileMode && (
        <button
          type="button"
          onClick={onActivateMushroom}
          title="Press to empower your weapon so any boss falls in 10 hits"
          className={`pointer-events-auto fixed bottom-4 left-4 sm:bottom-6 sm:left-6 inline-flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
            hud.mushroomHitsRemaining > 0
              ? 'bg-[#210b13]/95 border-rose-400/70 text-rose-100'
              : 'bg-[#090c14]/92 border-white/15 text-stone-200 hover:border-rose-400/50 hover:text-white'
          }`}
        >
          <MushroomCapIcon className="w-7 h-7 shrink-0" active={hud.mushroomHitsRemaining > 0} />
          <div className="text-left leading-tight">
            <div className="text-xs font-semibold">
              {hud.mushroomHitsRemaining > 0 ? 'Spore Fury' : 'Mushroom'}
            </div>
            <div className="font-mono-num text-[10px] text-rose-300">
              {hud.mushroomHitsRemaining > 0
                ? `${hud.mushroomHitsRemaining}/10 hits [M]`
                : '10-Hit Boss [M]'}
            </div>
          </div>
        </button>
      )}

      {/* Bottom-Right Corner Dedicated Minigun Button (Desktop only; mobile has right thumb button) */}
      {isPlayable && !isMobileMode && (
        <button
          type="button"
          onMouseDown={() => onMinigunHold(true)}
          onMouseUp={() => onMinigunHold(false)}
          onMouseLeave={() => onMinigunHold(false)}
          onTouchStart={(e) => {
            e.preventDefault();
            onMinigunHold(true);
          }}
          onTouchEnd={() => onMinigunHold(false)}
          title="Hold O or press here to equip and fire the 10-Hit Citadel Gatling Minigun"
          className={`pointer-events-auto fixed bottom-4 right-4 sm:bottom-6 sm:right-6 inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border transition-colors whitespace-nowrap cursor-pointer select-none ${
            hud.isMinigunEquipped
              ? 'bg-[#1a1409]/95 border-amber-400/75 text-amber-100'
              : 'bg-[#090c14]/92 border-white/15 text-stone-200 hover:border-amber-400/55 hover:text-white'
          }`}
        >
          <ItemArtwork visualKey="minigun" className="w-7 h-7 shrink-0" />
          <div className="text-left leading-tight">
            <div className="text-xs font-semibold">Minigun</div>
            <div className="font-mono-num text-[10px] text-amber-300">Hold [O] · 10-Hit</div>
          </div>
        </button>
      )}
    </div>
  );
};

