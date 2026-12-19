import React from 'react';
import { Flame, Plus, Sparkles, X } from 'lucide-react';
import {
  getNextLevelSoulCost,
  getSoulLevel,
  SoulAttributes,
} from '../game/types';

interface BonfireModalProps {
  open: boolean;
  souls: number;
  soulAttrs: SoulAttributes;
  onClose: () => void;
  onLevelStat: (stat: keyof SoulAttributes) => void;
}

const STAT_META: Array<{
  key: keyof SoulAttributes;
  label: string;
  effect: string;
  accentClass: string;
}> = [
  {
    key: 'vigor',
    label: 'Vigor',
    effect: '+9 Max Vitality (HP) per level',
    accentClass: 'text-rose-300',
  },
  {
    key: 'endurance',
    label: 'Endurance',
    effect: '+5 Stamina, +1.1 Regen/s, +0.5 kg Load per level',
    accentClass: 'text-emerald-300',
  },
  {
    key: 'strength',
    label: 'Strength',
    effect: '+4.5% Sword & Minigun Attack per level',
    accentClass: 'text-amber-300',
  },
  {
    key: 'dexterity',
    label: 'Dexterity',
    effect: '+4.5% Bow Damage & +1.2% Swing Speed per level',
    accentClass: 'text-sky-300',
  },
];

export const BonfireModal: React.FC<BonfireModalProps> = ({
  open,
  souls,
  soulAttrs,
  onClose,
  onLevelStat,
}) => {
  if (!open) return null;

  const soulLevel = getSoulLevel(soulAttrs);
  const nextCost = getNextLevelSoulCost(soulLevel);
  const canAfford = souls >= nextCost;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#05070e]/82 p-4">
      <div className="w-full max-w-lg bg-[#090c14] border border-orange-500/35 rounded-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#120b08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-950/80 border border-orange-500/40 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold text-stone-100">
                Bonfire Shrine · Level Up
              </h2>
              <p className="text-xs text-stone-400">
                Channel fallen boss Souls to raise your Soul Level
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-stone-800 hover:bg-stone-700 text-stone-200 border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Leave [B]</span>
          </button>
        </div>

        {/* Soul Summary */}
        <div className="grid grid-cols-3 gap-3 px-5 py-3.5 border-b border-white/10 bg-[#0c101a] text-center">
          <div>
            <div className="text-[11px] text-stone-400">Soul Level</div>
            <div className="font-mono-num text-lg font-bold text-amber-300">SL {soulLevel}</div>
          </div>
          <div>
            <div className="text-[11px] text-stone-400">Held Souls</div>
            <div className="font-mono-num text-lg font-bold text-orange-300">{souls}</div>
          </div>
          <div>
            <div className="text-[11px] text-stone-400">Next Level Cost</div>
            <div
              className={`font-mono-num text-lg font-bold ${
                canAfford ? 'text-emerald-300' : 'text-stone-400'
              }`}
            >
              {nextCost}
            </div>
          </div>
        </div>

        {/* Attributes List */}
        <div className="p-5 space-y-2.5">
          {STAT_META.map((stat) => {
            const val = soulAttrs[stat.key];
            return (
              <div
                key={stat.key}
                className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0d121f] border border-white/10"
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2.5">
                    <span className={`text-sm font-semibold ${stat.accentClass}`}>
                      {stat.label}
                    </span>
                    <span className="font-mono-num text-sm font-bold text-stone-100">
                      {val}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400 mt-0.5">{stat.effect}</div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onLevelStat(stat.key)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-orange-600 hover:bg-orange-500 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Level Up</span>
                </button>
              </div>
            );
          })}

          <div className="pt-2 flex items-center justify-between text-[11px] text-stone-400">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              <span>Defeat bosses across Levels I–V &amp; Secret Sanctum to harvest Souls.</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
