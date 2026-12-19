import React, { useCallback, useRef, useState } from 'react';
import { Crosshair, Shield, Sparkles, Sword, Zap } from 'lucide-react';
import { InventoryState } from '../game/items';
import { HudState } from '../game/types';
import { ItemArtwork, MushroomCapIcon } from './ItemArtwork';

type ConsumableId = keyof InventoryState['consumables'];

interface MobileControlsProps {
  hud: HudState;
  consumables: InventoryState['consumables'];
  onMove: (x: number, y: number) => void;
  onLightAttack: () => void;
  onFireHold: (held: boolean) => void;
  onHeavyAttack: () => void;
  onBowShot: () => void;
  onGuardHold: (held: boolean) => void;
  onDodge: () => void;
  onHeal: () => void;
  onActivateMushroom: () => void;
  onMinigunHold: (held: boolean) => void;
  onUseConsumable: (id: ConsumableId) => void;
}

const JOYSTICK_RADIUS = 44;

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  consumables,
  onMove,
  onLightAttack,
  onFireHold,
  onHeavyAttack,
  onBowShot,
  onGuardHold,
  onDodge,
  onHeal,
  onActivateMushroom,
  onMinigunHold,
  onUseConsumable,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);

  const updateStick = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > JOYSTICK_RADIUS) {
        dx = (dx / dist) * JOYSTICK_RADIUS;
        dy = (dy / dist) * JOYSTICK_RADIUS;
      }
      setKnobOffset({ x: dx, y: dy });
      // Screen y is down, engine forward is positive y
      onMove(dx / JOYSTICK_RADIUS, -dy / JOYSTICK_RADIUS);
    },
    [onMove]
  );

  const resetStick = useCallback(() => {
    activePointerId.current = null;
    setStickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  }, [onMove]);

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setStickActive(true);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerId.current) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerId.current) return;
    e.preventDefault();
    resetStick();
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-2 select-none">
      {/* Left Thumb Zone: Mushroom + Consumables + Analog Joystick */}
      <div className="flex flex-col items-start gap-2.5">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onActivateMushroom();
            }}
            aria-label="Activate Mushroom 10-Hit Power"
            className={`touch-none min-h-[44px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-transform active:scale-95 ${
              hud.mushroomHitsRemaining > 0
                ? 'bg-[#210b13]/95 border-rose-400/80 text-rose-100'
                : 'bg-[#090c14]/88 border-white/15 text-stone-200'
            }`}
          >
            <MushroomCapIcon className="w-6 h-6 shrink-0" active={hud.mushroomHitsRemaining > 0} />
            <span className="font-mono-num">
              {hud.mushroomHitsRemaining > 0 ? `${hud.mushroomHitsRemaining}/10` : '10-Hit'}
            </span>
          </button>

          {consumables.whetstone_oil > 0 && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onUseConsumable('whetstone_oil');
              }}
              aria-label="Use Ember Oil"
              className={`touch-none min-h-[44px] min-w-[44px] flex flex-col items-center justify-center rounded-xl border text-[10px] font-mono-num font-semibold active:scale-95 ${
                hud.oilBuffSec > 0
                  ? 'bg-orange-950/90 border-orange-400/75 text-orange-200'
                  : 'bg-[#090c14]/88 border-white/15 text-orange-300'
              }`}
            >
              <span>Oil</span>
              <span className="text-[9px] text-stone-300">
                {hud.oilBuffSec > 0 ? `${Math.ceil(hud.oilBuffSec)}s` : `x${consumables.whetstone_oil}`}
              </span>
            </button>
          )}
        </div>

        {/* Analog Joystick Base */}
        <div
          ref={baseRef}
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickEnd}
          onPointerCancel={handleStickEnd}
          className={`pointer-events-auto touch-none relative w-[122px] h-[122px] rounded-full border transition-colors ${
            stickActive
              ? 'bg-[#0c1220]/70 border-amber-400/55'
              : 'bg-[#090c14]/55 border-white/18'
          } backdrop-blur-sm flex items-center justify-center`}
          aria-label="Movement joystick"
        >
          {/* Subtle cardinal ticks */}
          <span className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white/30" />
          <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-white/30" />
          <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-white/30" />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-white/30" />
          <div
            style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
            className={`pointer-events-none w-[52px] h-[52px] rounded-full border shadow-lg ${
              stickActive
                ? 'bg-amber-400/35 border-amber-300'
                : 'bg-stone-200/20 border-white/35'
            }`}
          />
        </div>
      </div>

      {/* Right Thumb Zone: Compact Combat Action Pad */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {/* Top utility row: Minigun + Bow + Heal */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onMinigunHold(true);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              onMinigunHold(false);
            }}
            onPointerCancel={() => onMinigunHold(false)}
            onPointerLeave={() => onMinigunHold(false)}
            aria-label="Hold to fire Minigun"
            className={`touch-none min-h-[46px] px-2.5 inline-flex items-center gap-1.5 rounded-full border text-[10px] font-semibold active:scale-95 ${
              hud.isMinigunEquipped
                ? 'bg-[#1a1409]/95 border-amber-400/80 text-amber-100'
                : 'bg-[#090c14]/88 border-white/18 text-amber-200'
            }`}
          >
            <ItemArtwork visualKey="minigun" className="w-5 h-5 shrink-0" />
            <span>Gun</span>
          </button>

          {!hud.playerIsZombie && (
            <button
              type="button"
              disabled={hud.bowCooldownSec > 0}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onBowShot();
              }}
              aria-label="Shoot Bow"
              className="touch-none w-12 h-12 rounded-full bg-[#090c14]/88 border border-white/20 disabled:opacity-45 text-amber-200 flex flex-col items-center justify-center active:scale-95"
            >
              <Crosshair className="w-4 h-4" />
              <span className="text-[9px] font-mono-num mt-0.5">
                {hud.bowCooldownSec > 0 ? hud.bowCooldownSec.toFixed(1) : 'Bow'}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={hud.flasks <= 0}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onHeal();
            }}
            aria-label="Use Heal Vial"
            className="touch-none w-12 h-12 rounded-full bg-rose-950/85 border border-rose-400/45 disabled:opacity-35 text-rose-100 flex flex-col items-center justify-center active:scale-95"
          >
            <Zap className="w-4 h-4 text-rose-300" />
            <span className="text-[9px] font-mono-num font-semibold mt-0.5">
              {hud.flasks}/{hud.maxFlasks}
            </span>
          </button>
        </div>

        {/* Middle row: Parry/Guard + Dodge + Heavy/Riposte */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onGuardHold(true);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              onGuardHold(false);
            }}
            onPointerCancel={() => onGuardHold(false)}
            onPointerLeave={() => onGuardHold(false)}
            aria-label="Hold to Guard or tap to Parry"
            className={`touch-none w-14 h-14 rounded-full border flex flex-col items-center justify-center active:scale-95 ${
              hud.isGuarding
                ? 'bg-sky-900/95 border-sky-300 text-sky-100'
                : 'bg-[#090c14]/88 border-white/22 text-sky-200'
            }`}
          >
            <Shield className="w-5 h-5" />
            <span className="text-[9px] font-semibold mt-0.5">Parry</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDodge();
            }}
            aria-label="Dodge Roll"
            className="touch-none w-14 h-14 rounded-full bg-[#090c14]/88 border border-white/22 text-emerald-200 flex flex-col items-center justify-center active:scale-95"
          >
            <span className="text-[11px] font-bold">Roll</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onHeavyAttack();
            }}
            aria-label="Heavy Attack or Riposte"
            className={`touch-none w-14 h-14 rounded-full border flex flex-col items-center justify-center active:scale-95 ${
              hud.riposteReady
                ? 'bg-amber-500 border-amber-200 text-stone-950 font-bold shadow-[0_0_16px_rgba(251,191,36,0.65)]'
                : 'bg-[#090c14]/88 border-amber-400/40 text-amber-200'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span className="text-[9px] font-semibold mt-0.5">
              {hud.riposteReady ? 'Riposte' : 'Heavy'}
            </span>
          </button>
        </div>

        {/* Bottom Primary Slash Button (largest easy thumb target) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onFireHold(true);
            onLightAttack();
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            onFireHold(false);
          }}
          onPointerCancel={() => onFireHold(false)}
          onPointerLeave={() => onFireHold(false)}
          aria-label={hud.isMinigunEquipped ? 'Hold to Fire Minigun' : 'Light Attack Slash'}
          className="touch-none w-[74px] h-[74px] rounded-full bg-gradient-to-br from-sky-500/85 to-indigo-700/90 border-2 border-sky-200/75 text-white shadow-[0_6px_22px_rgba(14,165,233,0.45)] flex flex-col items-center justify-center active:scale-95"
        >
          <Sword className="w-6 h-6" />
          <span className="text-[10px] font-bold tracking-wide mt-0.5">
            {hud.isMinigunEquipped ? 'Fire' : 'Slash'}
          </span>
        </button>
      </div>
    </div>
  );
};
