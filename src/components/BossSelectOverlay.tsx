import React from 'react';
import { Backpack, CheckCircle2, Crown, Flame, RotateCcw, Shield, Snowflake, Swords, Trophy } from 'lucide-react';
import { BOSS_ROSTER, BossId, HudState, LIMITED_BOSS, RecordsMap, SECRET_BOSS } from '../game/types';

interface BossSelectOverlayProps {
  hud: HudState;
  records: RecordsMap;
  inventoryOpen: boolean;
  bonfireOpen: boolean;
  silver: number;
  souls: number;
  soulLevel: number;
  onOpenInventory: () => void;
  onOpenBonfire: () => void;
  onPreviewBossZone: (bossId: BossId) => void;
  onStartBoss: (bossId: BossId, gauntlet?: boolean) => void;
  onResume: () => void;
  onReturnMenu: () => void;
}

function formatSec(sec: number | null): string {
  if (sec === null) return '—';
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1);
  return `${m > 0 ? `${m}m ` : ''}${s}s`;
}

export const BossSelectOverlay: React.FC<BossSelectOverlayProps> = ({
  hud,
  records,
  inventoryOpen,
  bonfireOpen,
  silver,
  souls,
  soulLevel,
  onOpenInventory,
  onOpenBonfire,
  onPreviewBossZone,
  onStartBoss,
  onResume,
  onReturnMenu,
}) => {
  if (inventoryOpen || bonfireOpen || hud.phase === 'fighting' || hud.phase === 'exploring') return null;

  const recommendedBoss = BOSS_ROSTER.find((b) => records[b.id].victories === 0) ?? BOSS_ROSTER[0];
  const currentRosterIdx = BOSS_ROSTER.findIndex((b) => b.id === hud.activeBossId);
  const nextLevelBoss =
    currentRosterIdx >= 0 && currentRosterIdx < BOSS_ROSTER.length - 1
      ? BOSS_ROSTER[currentRosterIdx + 1]
      : currentRosterIdx === BOSS_ROSTER.length - 1
      ? SECRET_BOSS
      : null;

  if (hud.phase === 'paused') {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#05070e]/75 p-4">
        <div className="w-full max-w-md bg-[#0b0f19] border border-white/12 rounded-xl p-6 text-center">
          <div className="text-xs text-amber-300/90 mb-1">{hud.zoneName}</div>
          <h2 className="font-display text-2xl font-semibold text-stone-100 mb-1">Duel Paused</h2>
          <p className="text-sm text-stone-400 mb-6">
            Facing {hud.bossName}, {hud.bossTitle}
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-amber-600 hover:bg-amber-500 text-stone-950 rounded-lg transition-colors cursor-pointer"
            >
              Resume Fight
            </button>
            <button
              type="button"
              onClick={onOpenInventory}
              className="w-full py-2.5 px-4 text-sm font-medium bg-stone-800 hover:bg-stone-700 text-amber-200 border border-amber-400/25 rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Backpack className="w-4 h-4" />
              <span>Open Armory &amp; Satchel [I]</span>
            </button>
            <button
              type="button"
              onClick={() => onStartBoss(hud.activeBossId, hud.isGauntlet)}
              className="w-full py-2.5 px-4 text-sm font-medium bg-stone-800 hover:bg-stone-700 text-stone-100 border border-white/10 rounded-lg transition-colors cursor-pointer"
            >
              Restart Duel
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="w-full py-2.5 px-4 text-sm font-medium bg-transparent hover:bg-white/5 text-stone-300 border border-white/10 rounded-lg transition-colors cursor-pointer"
            >
              Return to Bonfire Courtyard
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'victory' || hud.phase === 'defeat') {
    const isVictory = hud.phase === 'victory';
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#05070e]/80 p-4">
        <div className="w-full max-w-lg bg-[#0b0f19] border border-white/12 rounded-xl p-6 sm:p-8 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-white/5 border border-white/10 mb-4">
            {isVictory ? (
              <Trophy className="w-6 h-6 text-amber-400" />
            ) : (
              <Shield className="w-6 h-6 text-rose-400" />
            )}
          </div>

          <div className="text-xs font-medium text-amber-300/85 mb-1">{hud.zoneName}</div>
          <h2
            className={`font-display text-3xl font-bold mb-1 ${
              isVictory ? 'text-amber-300' : 'text-rose-400'
            }`}
          >
            {isVictory
              ? hud.isGauntlet
                ? 'Night Gauntlet Conquered'
                : 'Heir of Fire Destroyed'
              : 'You Died'}
          </h2>
          <p className="text-sm text-stone-400 mb-6">
            {isVictory
              ? `${hud.bossName}, ${hud.bossTitle} fell—unlocking their full 5-piece Relic Set, Silver, and Souls.`
              : `${hud.bossName} overwhelmed your guard. Level up at the Bonfire or arm the Citadel Minigun in the Armory.`}
          </p>

          <div className="grid grid-cols-4 gap-3 border-y border-white/10 py-4 mb-6 text-center">
            <div>
              <div className="text-[11px] text-stone-400">Time</div>
              <div className="font-mono-num text-base font-semibold text-stone-100 mt-0.5">
                {hud.elapsedTime.toFixed(1)}s
              </div>
            </div>
            <div>
              <div className="text-[11px] text-stone-400">Parries</div>
              <div className="font-mono-num text-base font-semibold text-amber-300 mt-0.5">
                {hud.parries}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-stone-400">Perfect Dodges</div>
              <div className="font-mono-num text-base font-semibold text-sky-300 mt-0.5">
                {hud.dodges}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-stone-400">Hits Landed</div>
              <div className="font-mono-num text-base font-semibold text-stone-100 mt-0.5">
                {hud.hitsLanded}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-center">
            {isVictory && nextLevelBoss && (
              <button
                type="button"
                onClick={() => onStartBoss(nextLevelBoss.id, false)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>
                  {nextLevelBoss.id === SECRET_BOSS.id
                    ? 'Enter Secret Level'
                    : `Next: Level ${nextLevelBoss.levelNumber}`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartBoss(hud.activeBossId, hud.isGauntlet)}
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                isVictory && nextLevelBoss
                  ? 'bg-stone-800 hover:bg-stone-700 text-stone-100 border border-white/15'
                  : 'bg-amber-600 hover:bg-amber-500 text-stone-950'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isVictory ? 'Replay Level' : 'Retry Level'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenBonfire}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-orange-950/75 hover:bg-orange-900/80 text-orange-200 border border-orange-500/35 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Flame className="w-4 h-4 text-orange-400" />
              <span>Bonfire (SL {soulLevel})</span>
            </button>
            <button
              type="button"
              onClick={onOpenInventory}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-stone-800 hover:bg-stone-700 text-amber-200 border border-amber-400/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Backpack className="w-4 h-4" />
              <span>Armory</span>
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium bg-stone-800 hover:bg-stone-700 text-stone-100 border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Levels
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Main Menu / Dark Souls Level & Boss Selection over live 3D Citadel
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-[#05070e]/68 p-5 sm:p-8 overflow-y-auto">
      <div className="max-w-5xl w-full mx-auto my-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium tracking-wide text-amber-400/90 mb-1">
              Dark Souls Citadel Progression · Levels I–XI, Secret Sanctum &amp; Limited Event
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-stone-100 text-balance">
              Nocturne Vigil
            </h1>
            <p className="text-sm sm:text-base text-stone-300 mt-2 max-w-2xl">
              Conquer eleven Citadel bosses—including the colossal plague-zombie Rotmaw and the extended 85m Dragon Bridge—rest at the Bonfire to raise your Soul Level, and arm blades, bows, or the Gatling Minigun.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="px-3 py-2 bg-[#0b0f19]/90 border border-white/10 rounded-lg text-xs">
              <span className="text-stone-400 mr-1.5">Souls:</span>
              <span className="font-mono-num font-semibold text-orange-300">{souls}</span>
              <span className="text-stone-600 mx-2">|</span>
              <span className="text-stone-400 mr-1.5">Silver:</span>
              <span className="font-mono-num font-semibold text-amber-300">{silver}</span>
            </div>
            <button
              type="button"
              onClick={onOpenBonfire}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium bg-[#180d08]/95 hover:bg-orange-950 text-orange-200 border border-orange-500/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Flame className="w-4 h-4 text-orange-400" />
              <span>Bonfire · SL {soulLevel} [B]</span>
            </button>
            <button
              type="button"
              onClick={onOpenInventory}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium bg-[#0b0f19]/95 hover:bg-stone-800 text-amber-200 border border-amber-400/35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Backpack className="w-4 h-4" />
              <span>Armory [I]</span>
            </button>
            <button
              type="button"
              onClick={() => onStartBoss(recommendedBoss.id, false)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Swords className="w-4 h-4" />
              <span>Enter Level {recommendedBoss.levelNumber}</span>
            </button>
            <button
              type="button"
              onClick={() => onStartBoss('vaelen', true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-stone-800 hover:bg-stone-700 text-amber-200 border border-amber-400/35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>11-Boss Gauntlet</span>
            </button>
          </div>
        </div>

        {/* 11 Dark Souls Level Zones */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-5">
          {BOSS_ROSTER.map((boss) => {
            const rec = records[boss.id];
            const cleared = rec.victories > 0;
            const isRecommended = boss.id === recommendedBoss.id;
            return (
              <div
                key={boss.id}
                onMouseEnter={() => onPreviewBossZone(boss.id)}
                className={`bg-[#0b0f19]/92 border rounded-xl p-5 flex flex-col justify-between transition-colors ${
                  isRecommended
                    ? 'border-amber-400/55 hover:border-amber-300/80'
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                    <span className="font-semibold text-amber-300/95">
                      {boss.zoneName}
                    </span>
                    {cleared && (
                      <span className="inline-flex items-center gap-1 text-emerald-300 font-medium shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Cleared</span>
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-stone-400 mb-2">{boss.zoneSubtitle}</div>

                  <div className="flex items-center gap-2 text-xs text-stone-400 mb-1">
                    <span style={{ color: boss.accentHex }} className="font-semibold">
                      {boss.difficulty}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{boss.weaponName}</span>
                  </div>

                  <h3 className="font-display text-xl font-semibold text-stone-100">
                    {boss.name}
                  </h3>
                  <p className="text-xs text-stone-400 mb-3">{boss.title}</p>

                  <p className="text-xs leading-relaxed text-stone-300 mb-3">
                    {boss.lore}
                  </p>

                  <div className="border-t border-white/10 pt-2.5 mb-3">
                    <div className="text-[11px] font-semibold text-stone-200 mb-0.5">
                      Signature Dash: {boss.dashName}
                    </div>
                    <p className="text-[11px] leading-relaxed text-stone-400">
                      {boss.dashDescription}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] text-stone-400 mb-3 font-mono-num">
                    <span>Wins: {rec.victories}</span>
                    <span>Best: {formatSec(rec.bestTimeSec)}</span>
                    <span>Parries: {rec.bestParries}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartBoss(boss.id, false)}
                    className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      boss.id === recommendedBoss.id
                        ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                        : 'bg-stone-800 hover:bg-stone-700 text-stone-100 border border-white/12'
                    }`}
                  >
                    Enter Level {boss.levelNumber} · {boss.name}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Secret Boss Level */}
        <div
          onMouseEnter={() => onPreviewBossZone(SECRET_BOSS.id)}
          className="bg-[#14110b]/94 border border-amber-400/35 rounded-xl p-4 sm:p-5 mb-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:border-amber-300/60 transition-colors"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-amber-950/60 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Crown className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400 mb-0.5">
                <span className="font-semibold text-amber-300">{SECRET_BOSS.zoneName}</span>
                <span aria-hidden="true">·</span>
                <span>{SECRET_BOSS.weaponName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-stone-300">
                  Wins: {records[SECRET_BOSS.id].victories} · Best: {formatSec(records[SECRET_BOSS.id].bestTimeSec)}
                </span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-semibold text-stone-100">
                {SECRET_BOSS.name}, {SECRET_BOSS.title}
              </h3>
              <p className="text-xs text-stone-300 mt-1 max-w-2xl">
                {SECRET_BOSS.lore} <span className="text-amber-300/90">Dash: {SECRET_BOSS.dashName}.</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStartBoss(SECRET_BOSS.id, false)}
            className="px-5 py-2.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Enter Secret Level
          </button>
        </div>

        {/* Limited-Time Holiday Event Boss */}
        <div
          onMouseEnter={() => onPreviewBossZone(LIMITED_BOSS.id)}
          className="bg-[#160b10]/94 border border-rose-500/45 rounded-xl p-4 sm:p-5 mb-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:border-sky-300/70 transition-colors"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-rose-950/75 border border-sky-300/40 flex items-center justify-center shrink-0">
              <Snowflake className="w-6 h-6 text-sky-200" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400 mb-0.5">
                <span className="font-semibold text-rose-300">{LIMITED_BOSS.zoneName}</span>
                <span aria-hidden="true">·</span>
                <span className="text-sky-200 font-medium">Limited Time</span>
                <span aria-hidden="true">·</span>
                <span>{LIMITED_BOSS.weaponName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-stone-300">
                  Wins: {records[LIMITED_BOSS.id].victories} · Best: {formatSec(records[LIMITED_BOSS.id].bestTimeSec)}
                </span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-semibold text-stone-100">
                {LIMITED_BOSS.name}, {LIMITED_BOSS.title}
              </h3>
              <p className="text-xs text-stone-300 mt-1 max-w-2xl">
                {LIMITED_BOSS.lore} <span className="text-sky-200/90">Dash: {LIMITED_BOSS.dashName}.</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStartBoss(LIMITED_BOSS.id, false)}
            className="px-5 py-2.5 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-stone-50 border border-sky-200/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Enter Limited Event
          </button>
        </div>

        {/* Concise Combat Guide Footer */}
        <div className="bg-[#0b0f19]/90 border border-white/10 rounded-lg px-4 py-3 mb-[env(safe-area-inset-bottom)] flex flex-wrap items-center justify-between gap-3 text-xs text-stone-300">
          <div className="flex sm:hidden flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              <strong className="text-stone-100">Left Thumb:</strong> Joystick to move
            </span>
            <span className="text-stone-600" aria-hidden="true">·</span>
            <span>
              <strong className="text-stone-100">Right Thumb:</strong> Slash, Heavy, Parry, Roll, Bow, Vial
            </span>
            <span className="text-stone-600" aria-hidden="true">·</span>
            <span>
              <strong className="text-stone-100">Pinch:</strong> Zoom 1st/3rd/Far
            </span>
          </div>
          <div className="hidden sm:flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              <strong className="text-stone-100">Move:</strong> WASD / Arrows
            </span>
            <span className="text-stone-600" aria-hidden="true">·</span>
            <span>
              <strong className="text-stone-100">Attack:</strong> J / Left Click
            </span>
            <span className="text-stone-600" aria-hidden="true">·</span>
            <span>
              <strong className="text-stone-100">Minigun (10-Hit):</strong> Hold O
            </span>
            <span className="text-stone-600" aria-hidden="true">·</span>
            <span>
              <strong className="text-stone-100">Heavy / Fog Gate:</strong> K or E
            </span>
            <span className="text-stone-600" aria-hidden="true">·</span>
            <span>
              <strong className="text-stone-100">Bow:</strong> C
            </span>
            <span className="text-stone-600" aria-hidden="true">·</span>
            <span>
              <strong className="text-stone-100">Parry:</strong> Q / F / RMB
            </span>
            <span className="text-stone-600" aria-hidden="true">·</span>
            <span>
              <strong className="text-stone-100">Bonfire / Armory:</strong> B · I
            </span>
          </div>
          <span className="hidden sm:inline text-amber-300/90">Walk each Dark Souls bridge to the Fog Gate or hold [O] for Minigun</span>
        </div>
      </div>
    </div>
  );
};
