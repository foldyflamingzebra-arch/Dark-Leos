import React, { useMemo, useState } from 'react';
import { Check, Lock, Shield, Sparkles, Swords, Weight, X } from 'lucide-react';
import {
  computeKnightStats,
  GearItem,
  getItemById,
  InventoryState,
  ITEM_CATALOG,
  ItemCategory,
} from '../game/items';
import { ALL_BOSSES, SoulAttributes } from '../game/types';
import { ItemArtwork } from './ItemArtwork';

interface InventoryModalProps {
  open: boolean;
  isFighting: boolean;
  inventory: InventoryState;
  soulAttrs: SoulAttributes;
  onClose: () => void;
  onEquipItem: (item: GearItem) => void;
  onUnlockOrBuyItem: (item: GearItem) => void;
  onUseConsumable: (id: 'whetstone_oil' | 'ironbark_draft' | 'stamina_tonic') => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | ItemCategory; label: string }> = [
  { id: 'all', label: 'All Gear' },
  { id: 'weapon', label: 'Weapons' },
  { id: 'shield', label: 'Shields' },
  { id: 'armor', label: 'Armor' },
  { id: 'bow', label: 'Bows' },
  { id: 'talisman', label: 'Rings' },
  { id: 'consumable', label: 'Satchel' },
];

function rarityTextClass(rarity: GearItem['rarity']): string {
  switch (rarity) {
    case 'Relic':
      return 'text-amber-300';
    case 'Silvered':
      return 'text-sky-300';
    case 'Tempered':
      return 'text-emerald-300';
    default:
      return 'text-stone-400';
  }
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  open,
  isFighting,
  inventory,
  soulAttrs,
  onClose,
  onEquipItem,
  onUnlockOrBuyItem,
  onUseConsumable,
}) => {
  const [filter, setFilter] = useState<'all' | ItemCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(inventory.loadout.weaponId);

  const stats = useMemo(() => computeKnightStats(inventory, soulAttrs), [inventory, soulAttrs]);

  if (!open) return null;

  const filteredItems =
    filter === 'all' ? ITEM_CATALOG : ITEM_CATALOG.filter((item) => item.category === filter);

  const selectedItem = getItemById(selectedId);
  const isUnlocked = inventory.unlockedIds.includes(selectedItem.id);
  const isEquipped =
    inventory.loadout.weaponId === selectedItem.id ||
    inventory.loadout.shieldId === selectedItem.id ||
    inventory.loadout.armorId === selectedItem.id ||
    inventory.loadout.bowId === selectedItem.id ||
    inventory.loadout.talismanId === selectedItem.id;

  const equippedWeapon = getItemById(inventory.loadout.weaponId);
  const equippedShield = getItemById(inventory.loadout.shieldId);
  const equippedArmor = getItemById(inventory.loadout.armorId);
  const equippedBow = getItemById(inventory.loadout.bowId);
  const equippedTalisman = getItemById(inventory.loadout.talismanId);

  const consumableCount =
    selectedItem.category === 'consumable'
      ? inventory.consumables[selectedItem.id as keyof InventoryState['consumables']] ?? 0
      : 0;

  const bossOrigin = selectedItem.bossDrop
    ? ALL_BOSSES.find((b) => b.id === selectedItem.bossDrop)
    : null;

  const weightPct = Math.min(100, (stats.totalWeightKg / stats.maxCarryKg) * 100);

  return (
    <div className="fixed inset-0 z-30 flex justify-end pointer-events-none">
      {/* Left Viewport Showcase Caption (Live 3D Knight remains unobstructed on left) */}
      <div className="hidden lg:flex flex-1 flex-col justify-between p-6 pointer-events-none">
        <div className="max-w-xs bg-[#090c14]/88 border border-white/10 rounded-lg px-4 py-3">
          <div className="text-[11px] font-medium text-amber-400">Live 3D Armory Inspection</div>
          <div className="font-display text-lg font-semibold text-stone-100 mt-0.5">
            Vigilant Knight
          </div>
          <div className="text-xs text-stone-400 mt-0.5">
            {equippedWeapon.name} · {equippedArmor.name}
          </div>
        </div>

        <div className="max-w-xs bg-[#090c14]/88 border border-white/10 rounded-lg px-4 py-3">
          <div className="flex items-center justify-between text-xs text-stone-300 mb-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Weight className="w-3.5 h-3.5 text-stone-400" />
              <span>Encumbrance</span>
            </span>
            <span className="font-mono-num text-stone-200">
              {stats.totalWeightKg} / {stats.maxCarryKg} kg
            </span>
          </div>
          <div className="h-2 w-full bg-stone-900 rounded-sm overflow-hidden mb-1.5">
            <div
              className={`h-full transition-[width] duration-200 ${
                stats.loadClass === 'Light Load'
                  ? 'bg-emerald-500'
                  : stats.loadClass === 'Medium Load'
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${weightPct}%` }}
            />
          </div>
          <div className="text-[11px] text-stone-400">
            {stats.loadClass} —{' '}
            {stats.loadClass === 'Light Load'
              ? 'Fastest footsteps & bonus stamina recovery'
              : stats.loadClass === 'Medium Load'
              ? 'Balanced agility and armor poise'
              : 'Heavy burden: slower movement & stamina regen'}
          </div>
        </div>
      </div>

      {/* Right Split-Screen Dark Steel Armory & Satchel Panel */}
      <div className="pointer-events-auto w-full lg:w-[64%] xl:w-[60%] h-full bg-[#080b13]/96 border-l border-white/12 flex flex-col">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-stone-100">
              Knight&apos;s Armory &amp; Satchel
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Equip weapons, shields, and armor to update your 3D knight and combat stats
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right pr-3 border-r border-white/10">
              <div className="text-[11px] text-stone-400">Citadel Silver</div>
              <div className="font-mono-num text-sm font-semibold text-amber-300">
                {inventory.silver} Silver
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-stone-800 hover:bg-stone-700 text-stone-100 border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close [I]</span>
            </button>
          </div>
        </div>

        {/* Equipped Loadout + Combat Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 px-5 py-4 border-b border-white/10 bg-[#0b0f19]/60">
          {/* 5 Equipped Slots */}
          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: 'Sword', item: equippedWeapon },
              { label: 'Shield', item: equippedShield },
              { label: 'Armor', item: equippedArmor },
              { label: 'Bow', item: equippedBow },
              { label: 'Ring', item: equippedTalisman },
            ].map((slot) => (
              <button
                key={slot.label}
                type="button"
                onClick={() => setSelectedId(slot.item.id)}
                className={`text-left p-2 rounded-lg border transition-colors cursor-pointer ${
                  selectedId === slot.item.id
                    ? 'bg-stone-800/95 border-amber-400/60'
                    : 'bg-[#0d121f] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="text-[10px] text-stone-400 mb-1">{slot.label}</div>
                <div className="flex items-center gap-1.5">
                  <ItemArtwork visualKey={slot.item.visualKey} className="w-7 h-7 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-stone-100 truncate">{slot.item.name}</div>
                    <div className="font-mono-num text-[10px] text-stone-400">{slot.item.weightKg} kg</div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Real-Time Combat Telemetry */}
          <div className="md:col-span-4 grid grid-cols-3 gap-x-2.5 gap-y-2 text-xs border-t md:border-t-0 md:border-l border-white/10 pt-3 md:pt-0 md:pl-3.5">
            <div>
              <div className="text-[10px] text-stone-400">Vitality</div>
              <div className="font-mono-num font-semibold text-rose-300">{stats.maxHp} HP</div>
            </div>
            <div>
              <div className="text-[10px] text-stone-400">Sword</div>
              <div className="font-mono-num font-semibold text-stone-100">
                {stats.lightDmg}/{stats.heavyDmg}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-stone-400">Bow Arrow</div>
              <div className="font-mono-num font-semibold text-amber-300">{stats.bowDmg} DMG</div>
            </div>
            <div>
              <div className="text-[10px] text-stone-400">Block</div>
              <div className="font-mono-num font-semibold text-sky-300">
                {Math.round(stats.blockMitigation * 100)}%
              </div>
            </div>
            <div>
              <div className="text-[10px] text-stone-400">Parry</div>
              <div className="font-mono-num font-semibold text-amber-200">
                {Math.round(stats.parryWindowSec * 1000)}ms
              </div>
            </div>
            <div>
              <div className="text-[10px] text-stone-400">Resist</div>
              <div className="font-mono-num font-semibold text-emerald-300">
                {Math.round(stats.damageResist * 100)}%
              </div>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-white/10 overflow-x-auto">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-stone-100 text-stone-950'
                  : 'text-stone-400 hover:text-stone-100 hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Item Grid + Detail Inspection */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
          {/* Satchel / Gear Grid */}
          <div className="md:col-span-7 p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5 content-start border-b md:border-b-0 md:border-r border-white/10">
            {filteredItems.map((item) => {
              const unlocked = inventory.unlockedIds.includes(item.id);
              const equipped =
                inventory.loadout.weaponId === item.id ||
                inventory.loadout.shieldId === item.id ||
                inventory.loadout.armorId === item.id ||
                inventory.loadout.bowId === item.id ||
                inventory.loadout.talismanId === item.id;
              const qty =
                item.category === 'consumable'
                  ? inventory.consumables[item.id as keyof InventoryState['consumables']] ?? 0
                  : null;
              const active = selectedId === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`relative text-left p-3 rounded-lg border transition-colors flex flex-col justify-between min-h-[112px] cursor-pointer ${
                    active
                      ? 'bg-stone-800/95 border-amber-400/70'
                      : 'bg-[#0d121f]/90 border-white/10 hover:border-white/25'
                  } ${!unlocked ? 'opacity-70' : ''}`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <ItemArtwork visualKey={item.visualKey} className="w-10 h-10" />
                    <div className="text-[10px] font-mono-num text-stone-400">
                      {equipped ? (
                        <span className="text-amber-300 font-semibold">Equipped</span>
                      ) : qty !== null ? (
                        <span>x{qty}</span>
                      ) : !unlocked ? (
                        <Lock className="w-3.5 h-3.5 text-stone-500" />
                      ) : (
                        <span>{item.weightKg}kg</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2">
                    <div className="text-xs font-medium text-stone-100 leading-snug line-clamp-2">
                      {item.name}
                    </div>
                    <div className={`text-[10px] mt-0.5 ${rarityTextClass(item.rarity)}`}>
                      {item.rarity}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Item Forge & Craftsmanship Inspector */}
          <div className="md:col-span-5 p-5 flex flex-col justify-between overflow-y-auto bg-[#0a0e18]">
            <div>
              <div className="flex items-start gap-3.5 pb-4 border-b border-white/10">
                <div className="w-16 h-16 rounded-lg bg-[#111726] border border-white/10 flex items-center justify-center shrink-0">
                  <ItemArtwork visualKey={selectedItem.visualKey} className="w-13 h-13" />
                </div>
                <div className="min-w-0">
                  <div className={`text-xs font-medium ${rarityTextClass(selectedItem.rarity)}`}>
                    {selectedItem.rarity} · {selectedItem.category}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-stone-100 leading-tight mt-0.5">
                    {selectedItem.name}
                  </h3>
                  <div className="text-[11px] text-stone-400 mt-1">
                    {selectedItem.material} · <span className="font-mono-num">{selectedItem.weightKg} kg</span>
                  </div>
                </div>
              </div>

              {/* Spec Breakdown */}
              <div className="py-3.5 border-b border-white/10 space-y-1.5 text-xs">
                {selectedItem.lightDmg !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Light / Heavy Attack</span>
                    <span className="font-mono-num text-stone-100">
                      {selectedItem.lightDmg} / {selectedItem.heavyDmg}
                    </span>
                  </div>
                )}
                {selectedItem.tenHitBoss && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Boss Breaker</span>
                    <span className="font-mono-num text-rose-300 font-semibold">
                      10-Hit Any Boss
                    </span>
                  </div>
                )}
                {selectedItem.bowDmg !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Arrow Attack / Posture</span>
                    <span className="font-mono-num text-amber-300">
                      {selectedItem.bowDmg} DMG · {selectedItem.bowPostureDmg ?? 0}
                    </span>
                  </div>
                )}
                {selectedItem.postureDmg !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Posture Break</span>
                    <span className="font-mono-num text-amber-300">{selectedItem.postureDmg}</span>
                  </div>
                )}
                {selectedItem.swingSpeed !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Swing Speed / Reach</span>
                    <span className="font-mono-num text-stone-200">
                      {selectedItem.swingSpeed.toFixed(2)}x · {selectedItem.reach?.toFixed(1)}m
                    </span>
                  </div>
                )}
                {selectedItem.blockMitigation !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Block Mitigation</span>
                    <span className="font-mono-num text-sky-300">
                      {Math.round(selectedItem.blockMitigation * 100)}%
                    </span>
                  </div>
                )}
                {selectedItem.parryWindowBonusSec !== undefined && selectedItem.parryWindowBonusSec !== 0 && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Parry Window Modifier</span>
                    <span className="font-mono-num text-amber-300">
                      {selectedItem.parryWindowBonusSec > 0 ? '+' : ''}
                      {Math.round(selectedItem.parryWindowBonusSec * 1000)} ms
                    </span>
                  </div>
                )}
                {selectedItem.maxHpBonus !== undefined && selectedItem.maxHpBonus !== 0 && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Max Vitality</span>
                    <span className="font-mono-num text-rose-300">
                      {selectedItem.maxHpBonus > 0 ? '+' : ''}
                      {selectedItem.maxHpBonus} HP
                    </span>
                  </div>
                )}
                {selectedItem.damageResist !== undefined && selectedItem.damageResist > 0 && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Physical Damage Reduction</span>
                    <span className="font-mono-num text-emerald-300">
                      +{Math.round(selectedItem.damageResist * 100)}%
                    </span>
                  </div>
                )}
                {selectedItem.dodgeIFrameBonusSec !== undefined && selectedItem.dodgeIFrameBonusSec !== 0 && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Dodge Evade Window</span>
                    <span className="font-mono-num text-sky-300">
                      {selectedItem.dodgeIFrameBonusSec > 0 ? '+' : ''}
                      {Math.round(selectedItem.dodgeIFrameBonusSec * 1000)} ms
                    </span>
                  </div>
                )}
                {selectedItem.riposteBonus !== undefined && selectedItem.riposteBonus > 0 && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Riposte Critical Bonus</span>
                    <span className="font-mono-num text-amber-300">+{selectedItem.riposteBonus} DMG</span>
                  </div>
                )}
                {selectedItem.parryHealHp !== undefined && selectedItem.parryHealHp > 0 && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Vitality on Timed Parry</span>
                    <span className="font-mono-num text-emerald-300">+{selectedItem.parryHealHp} HP</span>
                  </div>
                )}
                {selectedItem.category === 'consumable' && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">Carried in Satchel</span>
                    <span className="font-mono-num text-stone-100">{consumableCount} units</span>
                  </div>
                )}
              </div>

              <div className="py-3.5 space-y-2.5">
                <p className="text-xs leading-relaxed text-stone-200">{selectedItem.craftNote}</p>
                <p className="text-xs leading-relaxed text-stone-400">{selectedItem.lore}</p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-4 border-t border-white/10 space-y-2">
              {selectedItem.category === 'consumable' ? (
                <>
                  {isFighting && consumableCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onUseConsumable(
                          selectedItem.id as 'whetstone_oil' | 'ironbark_draft' | 'stamina_tonic'
                        )
                      }
                      className="w-full py-2.5 px-4 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-stone-950 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Use Now ({consumableCount} left)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={inventory.silver < selectedItem.priceSilver}
                    onClick={() => onUnlockOrBuyItem(selectedItem)}
                    className="w-full py-2.5 px-4 text-xs font-semibold bg-stone-800 hover:bg-stone-700 disabled:opacity-45 text-stone-100 border border-white/12 rounded-lg transition-colors cursor-pointer"
                  >
                    Restock +1 ({selectedItem.priceSilver} Silver)
                  </button>
                </>
              ) : isUnlocked ? (
                <button
                  type="button"
                  disabled={isEquipped}
                  onClick={() => onEquipItem(selectedItem)}
                  className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer ${
                    isEquipped
                      ? 'bg-stone-800 text-amber-300 border border-amber-400/30 cursor-default'
                      : 'bg-amber-600 hover:bg-amber-500 text-stone-950'
                  }`}
                >
                  {isEquipped ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Currently Equipped</span>
                    </>
                  ) : (
                    <>
                      {selectedItem.category === 'shield' ? (
                        <Shield className="w-4 h-4" />
                      ) : (
                        <Swords className="w-4 h-4" />
                      )}
                      <span>Equip {selectedItem.name}</span>
                    </>
                  )}
                </button>
              ) : bossOrigin ? (
                <div className="w-full py-2.5 px-4 text-xs font-medium text-center bg-stone-900 border border-white/10 text-stone-300 rounded-lg">
                  Boss Relic: Defeat {bossOrigin.name} ({bossOrigin.title}) to claim
                </div>
              ) : (
                <button
                  type="button"
                  disabled={inventory.silver < selectedItem.priceSilver}
                  onClick={() => onUnlockOrBuyItem(selectedItem)}
                  className="w-full py-2.5 px-4 text-xs font-semibold bg-amber-600 hover:bg-amber-500 disabled:opacity-45 text-stone-950 rounded-lg transition-colors cursor-pointer"
                >
                  Forge &amp; Acquire ({selectedItem.priceSilver} Silver)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
