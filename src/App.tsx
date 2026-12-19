import { useCallback, useEffect, useRef, useState } from 'react';
import { BonfireModal } from './components/BonfireModal';
import { BossSelectOverlay } from './components/BossSelectOverlay';
import { CombatHUD } from './components/CombatHUD';
import { InventoryModal } from './components/InventoryModal';
import { TrailerModal } from './components/TrailerModal';
import { combatAudio } from './game/audio';
import { NocturneEngine } from './game/engine';
import {
  computeKnightStats,
  DEFAULT_INVENTORY_STATE,
  GearItem,
  getBossDropIds,
  getItemById,
  InventoryState,
} from './game/items';
import {
  BOSS_ROSTER,
  BossId,
  DEFAULT_SOUL_ATTRIBUTES,
  getNextLevelSoulCost,
  getSoulLevel,
  HudState,
  RecordsMap,
  SoulAttributes,
} from './game/types';

const RECORDS_STORAGE_KEY = 'nocturne_vigil_records_v1';
const INVENTORY_STORAGE_KEY = 'nocturne_vigil_inventory_v1';
const SOULS_STORAGE_KEY = 'nocturne_vigil_souls_v1';

interface SoulsSaveState {
  souls: number;
  attrs: SoulAttributes;
}

const DEFAULT_SOULS_SAVE: SoulsSaveState = {
  souls: 0,
  attrs: { ...DEFAULT_SOUL_ATTRIBUTES },
};

const BOSS_REWARD_SILVER: Record<BossId, number> = {
  vaelen: 160,
  seraphina: 210,
  nyxara: 250,
  malakor: 290,
  ignis: 340,
  drakath: 380,
  rotmaw: 410,
  morvath: 440,
  tharok: 470,
  sylvara: 495,
  solaris: 540,
  aurelius: 420,
  santa: 450,
};

const BOSS_REWARD_SOULS: Record<BossId, number> = {
  vaelen: 220,
  seraphina: 320,
  nyxara: 420,
  malakor: 540,
  ignis: 680,
  drakath: 800,
  rotmaw: 920,
  morvath: 1020,
  tharok: 1140,
  sylvara: 1220,
  solaris: 1400,
  aurelius: 900,
  santa: 980,
};

const DEFAULT_RECORDS: RecordsMap = {
  vaelen: { victories: 0, bestTimeSec: null, bestParries: 0 },
  seraphina: { victories: 0, bestTimeSec: null, bestParries: 0 },
  nyxara: { victories: 0, bestTimeSec: null, bestParries: 0 },
  malakor: { victories: 0, bestTimeSec: null, bestParries: 0 },
  ignis: { victories: 0, bestTimeSec: null, bestParries: 0 },
  drakath: { victories: 0, bestTimeSec: null, bestParries: 0 },
  rotmaw: { victories: 0, bestTimeSec: null, bestParries: 0 },
  morvath: { victories: 0, bestTimeSec: null, bestParries: 0 },
  tharok: { victories: 0, bestTimeSec: null, bestParries: 0 },
  sylvara: { victories: 0, bestTimeSec: null, bestParries: 0 },
  solaris: { victories: 0, bestTimeSec: null, bestParries: 0 },
  aurelius: { victories: 0, bestTimeSec: null, bestParries: 0 },
  santa: { victories: 0, bestTimeSec: null, bestParries: 0 },
};

function loadRecords(): RecordsMap {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return DEFAULT_RECORDS;
    const parsed = JSON.parse(raw) as Partial<RecordsMap>;
    return {
      vaelen: { ...DEFAULT_RECORDS.vaelen, ...parsed.vaelen },
      seraphina: { ...DEFAULT_RECORDS.seraphina, ...parsed.seraphina },
      nyxara: { ...DEFAULT_RECORDS.nyxara, ...parsed.nyxara },
      malakor: { ...DEFAULT_RECORDS.malakor, ...parsed.malakor },
      ignis: { ...DEFAULT_RECORDS.ignis, ...parsed.ignis },
      drakath: { ...DEFAULT_RECORDS.drakath, ...parsed.drakath },
      rotmaw: { ...DEFAULT_RECORDS.rotmaw, ...parsed.rotmaw },
      morvath: { ...DEFAULT_RECORDS.morvath, ...parsed.morvath },
      tharok: { ...DEFAULT_RECORDS.tharok, ...parsed.tharok },
      sylvara: { ...DEFAULT_RECORDS.sylvara, ...parsed.sylvara },
      solaris: { ...DEFAULT_RECORDS.solaris, ...parsed.solaris },
      aurelius: { ...DEFAULT_RECORDS.aurelius, ...parsed.aurelius },
      santa: { ...DEFAULT_RECORDS.santa, ...parsed.santa },
    };
  } catch {
    return DEFAULT_RECORDS;
  }
}

function loadInventory(): InventoryState {
  try {
    const raw = localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (!raw) return DEFAULT_INVENTORY_STATE;
    const parsed = JSON.parse(raw) as Partial<InventoryState>;
    const mergedUnlocked = Array.from(
      new Set([...DEFAULT_INVENTORY_STATE.unlockedIds, ...(parsed.unlockedIds ?? [])])
    );
    return {
      silver: typeof parsed.silver === 'number' ? parsed.silver : DEFAULT_INVENTORY_STATE.silver,
      unlockedIds: mergedUnlocked,
      loadout: {
        ...DEFAULT_INVENTORY_STATE.loadout,
        ...(parsed.loadout ?? {}),
      },
      consumables: {
        ...DEFAULT_INVENTORY_STATE.consumables,
        ...(parsed.consumables ?? {}),
      },
    };
  } catch {
    return DEFAULT_INVENTORY_STATE;
  }
}

function saveInventory(next: InventoryState): void {
  try {
    localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function loadSoulsState(): SoulsSaveState {
  try {
    const raw = localStorage.getItem(SOULS_STORAGE_KEY);
    if (!raw) return DEFAULT_SOULS_SAVE;
    const parsed = JSON.parse(raw) as Partial<SoulsSaveState>;
    return {
      souls: typeof parsed.souls === 'number' ? Math.max(0, parsed.souls) : 0,
      attrs: {
        ...DEFAULT_SOUL_ATTRIBUTES,
        ...(parsed.attrs ?? {}),
      },
    };
  } catch {
    return DEFAULT_SOULS_SAVE;
  }
}

function saveSoulsState(next: SoulsSaveState): void {
  try {
    localStorage.setItem(SOULS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

const INITIAL_HUD: HudState = {
  phase: 'menu',
  activeBossId: 'vaelen',
  zoneName: BOSS_ROSTER[0].zoneName,
  levelNumber: BOSS_ROSTER[0].levelNumber,
  isGauntlet: false,
  gauntletIndex: 0,
  playerHp: 100,
  playerMaxHp: 100,
  playerStamina: 100,
  playerMaxStamina: 100,
  flasks: 3,
  maxFlasks: 3,
  bossHp: BOSS_ROSTER[0].maxHp,
  bossMaxHp: BOSS_ROSTER[0].maxHp,
  bossPosture: 0,
  bossMaxPosture: BOSS_ROSTER[0].maxPosture,
  bossName: BOSS_ROSTER[0].name,
  bossTitle: BOSS_ROSTER[0].title,
  bossPhase2: false,
  bossStaggered: false,
  bossMoveWarning: null,
  lockOn: true,
  isGuarding: false,
  riposteReady: false,
  isMinigunEquipped: false,
  musicEnabled: true,
  enemiesRemaining: 0,
  enemiesTotal: 0,
  nearBonfire: false,
  nearFogGate: false,
  elapsedTime: 0,
  parries: 0,
  dodges: 0,
  hitsLanded: 0,
  damageTaken: 0,
  oilBuffSec: 0,
  ironbarkBuffSec: 0,
  tonicBuffSec: 0,
  mushroomHitsRemaining: 0,
  bowCooldownSec: 0,
  zombieBites: 0,
  playerIsZombie: false,
  aiKnightLevelName: null,
  cureLiquidDropped: false,
  nearCureLiquid: false,
  nextAiKnightSec: 0,
  aiKnightWave: 0,
  cameraZoom: 1,
  comboCount: 0,
  comboTimerPct: 0,
  comboBonusPct: 0,
  damageFlash: 0,
  damageNumbers: [],
  callout: null,
};

function isTrailerUrl(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    new URLSearchParams(window.location.search).has('trailer') ||
    window.location.hash.toLowerCase() === '#trailer'
  );
}

export function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NocturneEngine | null>(null);
  const wasFightingBeforeModalRef = useRef(false);

  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [records, setRecords] = useState<RecordsMap>(loadRecords);
  const [inventory, setInventory] = useState<InventoryState>(loadInventory);
  const [soulsState, setSoulsState] = useState<SoulsSaveState>(loadSoulsState);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [bonfireOpen, setBonfireOpen] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState<boolean>(isTrailerUrl);
  const [muted, setMuted] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [isMobileMode, setIsMobileMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth < 1024
    );
  });
  const pinchDistRef = useRef<number | null>(null);

  const inventoryOpenRef = useRef(inventoryOpen);
  const bonfireOpenRef = useRef(bonfireOpen);
  const trailerOpenRef = useRef(trailerOpen);
  const phaseRef = useRef(hud.phase);
  const playerIsZombieRef = useRef(hud.playerIsZombie);
  const inventoryRef = useRef(inventory);
  const soulsAttrsRef = useRef(soulsState.attrs);

  const soulLevel = getSoulLevel(soulsState.attrs);

  useEffect(() => {
    inventoryOpenRef.current = inventoryOpen;
  }, [inventoryOpen]);

  useEffect(() => {
    bonfireOpenRef.current = bonfireOpen;
  }, [bonfireOpen]);

  useEffect(() => {
    trailerOpenRef.current = trailerOpen;
  }, [trailerOpen]);

  useEffect(() => {
    const onHashOrPop = () => {
      setTrailerOpen(isTrailerUrl());
    };
    window.addEventListener('hashchange', onHashOrPop);
    window.addEventListener('popstate', onHashOrPop);
    return () => {
      window.removeEventListener('hashchange', onHashOrPop);
      window.removeEventListener('popstate', onHashOrPop);
    };
  }, []);

  const handleCloseTrailer = useCallback(() => {
    setTrailerOpen(false);
    if (typeof window !== 'undefined' && isTrailerUrl()) {
      const url = new URL(window.location.href);
      url.searchParams.delete('trailer');
      if (url.hash.toLowerCase() === '#trailer') url.hash = '';
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  }, []);

  useEffect(() => {
    phaseRef.current = hud.phase;
    playerIsZombieRef.current = hud.playerIsZombie;
  }, [hud.phase, hud.playerIsZombie]);

  useEffect(() => {
    inventoryRef.current = inventory;
  }, [inventory]);

  useEffect(() => {
    soulsAttrsRef.current = soulsState.attrs;
  }, [soulsState.attrs]);

  const syncLoadoutToEngine = useCallback((inv: InventoryState, attrs: SoulAttributes) => {
    const engine = engineRef.current;
    if (!engine) return;
    const stats = computeKnightStats(inv, attrs);
    const weapon = getItemById(inv.loadout.weaponId);
    const shield = getItemById(inv.loadout.shieldId);
    const armor = getItemById(inv.loadout.armorId);
    const bow = getItemById(inv.loadout.bowId);
    engine.applyLoadout(stats, weapon.visualKey, shield.visualKey, armor.visualKey, bow.visualKey);
  }, []);

  const handleBossDefeated = useCallback((bossId: BossId, timeSec: number, parries: number) => {
    setRecords((prev) => {
      const current = prev[bossId];
      const nextBestTime =
        current.bestTimeSec === null ? timeSec : Math.min(current.bestTimeSec, timeSec);
      const updated: RecordsMap = {
        ...prev,
        [bossId]: {
          victories: current.victories + 1,
          bestTimeSec: nextBestTime,
          bestParries: Math.max(current.bestParries, parries),
        },
      };
      try {
        localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      return updated;
    });

    setInventory((prev) => {
      const rewardSilver = BOSS_REWARD_SILVER[bossId] + parries * 15;
      const dropIds = getBossDropIds(bossId);
      const nextUnlocked = Array.from(new Set([...prev.unlockedIds, ...dropIds]));
      const updated: InventoryState = {
        ...prev,
        silver: prev.silver + rewardSilver,
        unlockedIds: nextUnlocked,
      };
      saveInventory(updated);
      return updated;
    });

    setSoulsState((prev) => {
      const rewardSouls = BOSS_REWARD_SOULS[bossId] + parries * 20;
      const updated: SoulsSaveState = {
        ...prev,
        souls: prev.souls + rewardSouls,
      };
      saveSoulsState(updated);
      return updated;
    });
  }, []);

  const handleEnemyDefeated = useCallback((souls: number, silver: number) => {
    setSoulsState((prev) => {
      const updated: SoulsSaveState = { ...prev, souls: prev.souls + souls };
      saveSoulsState(updated);
      return updated;
    });
    setInventory((prev) => {
      const updated: InventoryState = { ...prev, silver: prev.silver + silver };
      saveInventory(updated);
      return updated;
    });
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new NocturneEngine(mountEl, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onBossDefeated: handleBossDefeated,
      onEnemyDefeated: handleEnemyDefeated,
      onContextLost: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;
    syncLoadoutToEngine(inventoryRef.current, soulsAttrsRef.current);

    return () => {
      engine.dispose();
      engineRef.current = null;
      combatAudio.dispose();
    };
  }, [handleBossDefeated, handleEnemyDefeated, syncLoadoutToEngine]);

  useEffect(() => {
    saveInventory(inventory);
    saveSoulsState(soulsState);
    syncLoadoutToEngine(inventory, soulsState.attrs);
  }, [inventory, soulsState, syncLoadoutToEngine]);

  const openInventory = useCallback(() => {
    if (playerIsZombieRef.current) return;
    const engine = engineRef.current;
    if (!engine) return;
    if (phaseRef.current === 'fighting' || phaseRef.current === 'exploring') {
      wasFightingBeforeModalRef.current = true;
      engine.setPaused(true);
    } else if (!bonfireOpenRef.current) {
      wasFightingBeforeModalRef.current = false;
    }
    engine.setFireHeld(false);
    engine.setMinigunHeld(false);
    setBonfireOpen(false);
    engine.setInventoryInspectMode(true);
    setInventoryOpen(true);
  }, []);

  const closeInventory = useCallback(() => {
    const engine = engineRef.current;
    if (engine) {
      engine.setInventoryInspectMode(false);
      if (wasFightingBeforeModalRef.current && phaseRef.current === 'paused') {
        engine.setPaused(false);
      }
    }
    wasFightingBeforeModalRef.current = false;
    setInventoryOpen(false);
  }, []);

  const toggleInventory = useCallback(() => {
    if (inventoryOpenRef.current) {
      closeInventory();
    } else {
      openInventory();
    }
  }, [closeInventory, openInventory]);

  const openBonfire = useCallback(() => {
    if (playerIsZombieRef.current) return;
    const engine = engineRef.current;
    if (!engine) return;
    if (phaseRef.current === 'exploring') {
      engine.restAtBonfire();
    }
    if (phaseRef.current === 'fighting' || phaseRef.current === 'exploring') {
      wasFightingBeforeModalRef.current = true;
      engine.setPaused(true);
    } else if (!inventoryOpenRef.current) {
      wasFightingBeforeModalRef.current = false;
    }
    engine.setFireHeld(false);
    engine.setMinigunHeld(false);
    engine.setInventoryInspectMode(false);
    setInventoryOpen(false);
    setBonfireOpen(true);
  }, []);

  const closeBonfire = useCallback(() => {
    const engine = engineRef.current;
    if (engine && wasFightingBeforeModalRef.current && phaseRef.current === 'paused') {
      engine.setPaused(false);
    }
    wasFightingBeforeModalRef.current = false;
    setBonfireOpen(false);
  }, []);

  const toggleBonfire = useCallback(() => {
    if (bonfireOpenRef.current) {
      closeBonfire();
    } else {
      openBonfire();
    }
  }, [closeBonfire, openBonfire]);

  const handleLevelStat = useCallback((stat: keyof SoulAttributes) => {
    combatAudio.unlock();
    setSoulsState((prev) => {
      const sl = getSoulLevel(prev.attrs);
      const cost = getNextLevelSoulCost(sl);
      if (prev.souls < cost) return prev;
      combatAudio.playBonfireLevelUp();
      return {
        souls: prev.souls - cost,
        attrs: {
          ...prev.attrs,
          [stat]: prev.attrs[stat] + 1,
        },
      };
    });
  }, []);

  const handleEquipItem = useCallback((item: GearItem) => {
    if (item.category === 'consumable') return;
    combatAudio.unlock();
    combatAudio.playEquip();
    setInventory((prev) => {
      if (!prev.unlockedIds.includes(item.id)) return prev;
      const nextLoadout = { ...prev.loadout };
      if (item.category === 'weapon') nextLoadout.weaponId = item.id;
      else if (item.category === 'shield') nextLoadout.shieldId = item.id;
      else if (item.category === 'armor') nextLoadout.armorId = item.id;
      else if (item.category === 'bow') nextLoadout.bowId = item.id;
      else if (item.category === 'talisman') nextLoadout.talismanId = item.id;
      return { ...prev, loadout: nextLoadout };
    });
  }, []);

  const handleUnlockOrBuyItem = useCallback((item: GearItem) => {
    combatAudio.unlock();
    combatAudio.playEquip();
    setInventory((prev) => {
      if (prev.silver < item.priceSilver) return prev;
      if (item.category === 'consumable') {
        const key = item.id as keyof InventoryState['consumables'];
        return {
          ...prev,
          silver: prev.silver - item.priceSilver,
          consumables: {
            ...prev.consumables,
            [key]: (prev.consumables[key] ?? 0) + 1,
          },
        };
      }
      if (prev.unlockedIds.includes(item.id) || item.bossDrop) return prev;
      const nextLoadout = { ...prev.loadout };
      if (item.category === 'weapon') nextLoadout.weaponId = item.id;
      else if (item.category === 'shield') nextLoadout.shieldId = item.id;
      else if (item.category === 'armor') nextLoadout.armorId = item.id;
      else if (item.category === 'bow') nextLoadout.bowId = item.id;
      else if (item.category === 'talisman') nextLoadout.talismanId = item.id;

      return {
        ...prev,
        silver: prev.silver - item.priceSilver,
        unlockedIds: [...prev.unlockedIds, item.id],
        loadout: nextLoadout,
      };
    });
  }, []);

  const handleUseConsumable = useCallback(
    (id: 'whetstone_oil' | 'ironbark_draft' | 'stamina_tonic') => {
      const count = inventoryRef.current.consumables[id] ?? 0;
      if (count <= 0) return;

      const engine = engineRef.current;
      if (!engine) return;

      // If activated from inside paused Armory during a fight, resume briefly or apply directly
      if (inventoryOpenRef.current && wasFightingBeforeModalRef.current) {
        engine.setInventoryInspectMode(false);
        engine.setPaused(false);
        wasFightingBeforeModalRef.current = false;
        setInventoryOpen(false);
      }

      const applied = engine.useConsumableBuff(id);
      if (!applied) return;

      setInventory((prev) => ({
        ...prev,
        consumables: {
          ...prev.consumables,
          [id]: Math.max(0, (prev.consumables[id] ?? 0) - 1),
        },
      }));
    },
    []
  );

  const handleMinigunHold = useCallback(
    (held: boolean) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (held) {
        if (inventoryRef.current.loadout.weaponId !== 'citadel_minigun') {
          const nextInv: InventoryState = {
            ...inventoryRef.current,
            unlockedIds: Array.from(new Set([...inventoryRef.current.unlockedIds, 'citadel_minigun'])),
            loadout: {
              ...inventoryRef.current.loadout,
              weaponId: 'citadel_minigun',
            },
          };
          setInventory(nextInv);
          syncLoadoutToEngine(nextInv, soulsAttrsRef.current);
        }
        engine.setMinigunHeld(true);
        engine.triggerMinigunBurst();
      } else {
        engine.setMinigunHeld(false);
      }
    },
    [syncLoadoutToEngine]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (trailerOpenRef.current) {
        if (e.code === 'Escape' && !e.repeat) {
          handleCloseTrailer();
        }
        return;
      }

      if (e.code === 'KeyI' && !e.repeat) {
        e.preventDefault();
        toggleInventory();
        return;
      }

      if (e.code === 'KeyB' && !e.repeat) {
        e.preventDefault();
        toggleBonfire();
        return;
      }

      if (e.code === 'Escape' && !e.repeat) {
        if (bonfireOpenRef.current) {
          closeBonfire();
        } else if (inventoryOpenRef.current) {
          closeInventory();
        } else {
          setHud((current) => {
            if (current.phase === 'fighting' || current.phase === 'exploring') engine.setPaused(true);
            else if (current.phase === 'paused') engine.setPaused(false);
            return current;
          });
        }
        return;
      }

      if (inventoryOpenRef.current || bonfireOpenRef.current) return;

      engine.setKey(e.code, true);

      if (e.repeat) return;

      if (e.code === 'KeyO') {
        handleMinigunHold(true);
      } else if (e.code === 'KeyJ') {
        engine.triggerLightAttack();
      } else if (e.code === 'KeyK' || e.code === 'KeyE') {
        engine.triggerHeavyAttack();
      } else if (e.code === 'KeyC') {
        engine.triggerBowShot();
      } else if (e.code === 'Space' || e.code === 'ShiftLeft') {
        e.preventDefault();
        engine.triggerDodge();
      } else if (e.code === 'KeyQ' || e.code === 'KeyF') {
        engine.setGuard(true);
      } else if (e.code === 'KeyR') {
        engine.triggerHeal();
      } else if (e.code === 'Digit1') {
        handleUseConsumable('whetstone_oil');
      } else if (e.code === 'Digit2') {
        handleUseConsumable('ironbark_draft');
      } else if (e.code === 'Digit3') {
        handleUseConsumable('stamina_tonic');
      } else if (e.code === 'KeyM') {
        engine.activateMushroomPower();
      } else if (e.code === 'Tab' || e.code === 'KeyL') {
        e.preventDefault();
        engine.toggleLockOn();
      } else if (e.code === 'KeyH') {
        setControlsCollapsed((prev) => !prev);
      } else if (e.code === 'KeyV') {
        engine.cycleCameraZoom();
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        engine.adjustCameraZoom(0.35);
      } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        engine.adjustCameraZoom(-0.35);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.setKey(e.code, false);
      if (e.code === 'KeyO') {
        handleMinigunHold(false);
      } else if (e.code === 'KeyQ' || e.code === 'KeyF') {
        engine.setGuard(false);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (inventoryOpenRef.current || bonfireOpenRef.current || trailerOpenRef.current) return;
      const engine = engineRef.current;
      if (!engine) return;
      if (Math.abs(e.deltaY) < 1) return;
      engine.adjustCameraZoom(e.deltaY > 0 ? 0.25 : -0.25);
    };

    const onWindowBlur = () => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.setFireHeld(false);
      engine.setMinigunHeld(false);
      engine.setGuard(false);
      engine.setVirtualMove(0, 0);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [closeBonfire, closeInventory, handleCloseTrailer, handleMinigunHold, handleUseConsumable, toggleBonfire, toggleInventory]);

  const handleToggleMute = useCallback(() => {
    combatAudio.unlock();
    const next = !combatAudio.isMuted();
    combatAudio.setMuted(next);
    setMuted(next);
  }, []);

  const handleRestartGame = useCallback(() => {
    try {
      localStorage.removeItem(RECORDS_STORAGE_KEY);
      localStorage.removeItem(INVENTORY_STORAGE_KEY);
      localStorage.removeItem(SOULS_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }

    const freshRecords: RecordsMap = Object.fromEntries(
      Object.entries(DEFAULT_RECORDS).map(([key, value]) => [key, { ...value }])
    ) as RecordsMap;
    const freshInventory: InventoryState = {
      ...DEFAULT_INVENTORY_STATE,
      unlockedIds: [...DEFAULT_INVENTORY_STATE.unlockedIds],
      loadout: { ...DEFAULT_INVENTORY_STATE.loadout },
      consumables: { ...DEFAULT_INVENTORY_STATE.consumables },
    };
    const freshSouls: SoulsSaveState = {
      souls: 0,
      attrs: { ...DEFAULT_SOUL_ATTRIBUTES },
    };

    setRecords(freshRecords);
    setInventory(freshInventory);
    setSoulsState(freshSouls);
    setInventoryOpen(false);
    setBonfireOpen(false);
    wasFightingBeforeModalRef.current = false;

    const engine = engineRef.current;
    if (engine) {
      engine.setInventoryInspectMode(false);
      engine.setFireHeld(false);
      engine.setMinigunHeld(false);
      engine.setGuard(false);
      engine.resetZombieCurse();
      syncLoadoutToEngine(freshInventory, freshSouls.attrs);
      engine.returnToMenu();
      engine.previewZone('vaelen');
    }
  }, [syncLoadoutToEngine]);

  const handleStartBoss = useCallback((bossId: BossId, gauntlet = false) => {
    setInventoryOpen(false);
    setBonfireOpen(false);
    wasFightingBeforeModalRef.current = false;
    engineRef.current?.setInventoryInspectMode(false);
    engineRef.current?.startFight(bossId, gauntlet);
  }, []);

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#06080f]">
      {/* Dedicated WebGL Mount Container (never contains React HUD children) */}
      <div
        ref={canvasMountRef}
        className="w-full h-full touch-none"
        onMouseDown={(e) => {
          if (isMobileMode) return;
          if ((hud.phase !== 'fighting' && hud.phase !== 'exploring') || inventoryOpen || bonfireOpen) return;
          if (e.button === 0) {
            engineRef.current?.setFireHeld(true);
            engineRef.current?.triggerLightAttack();
          } else if (e.button === 2) {
            engineRef.current?.setGuard(true);
          }
        }}
        onMouseUp={(e) => {
          if (e.button === 0) {
            engineRef.current?.setFireHeld(false);
          } else if (e.button === 2) {
            engineRef.current?.setGuard(false);
          }
        }}
        onMouseLeave={() => {
          engineRef.current?.setFireHeld(false);
          engineRef.current?.setMinigunHeld(false);
          engineRef.current?.setGuard(false);
        }}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            pinchDistRef.current = Math.hypot(dx, dy);
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2 && pinchDistRef.current !== null) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const dist = Math.hypot(dx, dy);
            const delta = pinchDistRef.current - dist;
            if (Math.abs(delta) > 4) {
              engineRef.current?.adjustCameraZoom(delta * 0.012);
              pinchDistRef.current = dist;
            }
          }
        }}
        onTouchEnd={() => {
          pinchDistRef.current = null;
        }}
        onTouchCancel={() => {
          pinchDistRef.current = null;
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#06080f]/95 text-center p-6">
          <div className="max-w-sm border border-white/15 rounded-xl p-6 bg-[#0b0f19]">
            <h2 className="font-display text-xl text-stone-100 mb-2">Graphics Context Paused</h2>
            <p className="text-sm text-stone-400">
              Restoring the 3D arena renderer. If it does not resume automatically, reload the page.
            </p>
          </div>
        </div>
      )}

      <CombatHUD
        hud={hud}
        muted={muted}
        isMobileMode={isMobileMode}
        controlsCollapsed={controlsCollapsed}
        inventoryOpen={inventoryOpen || bonfireOpen || trailerOpen}
        consumables={inventory.consumables}
        souls={soulsState.souls}
        soulLevel={soulLevel}
        onToggleMute={handleToggleMute}
        onToggleMobileMode={() => setIsMobileMode((prev) => !prev)}
        onRestartGame={handleRestartGame}
        onTogglePause={() => engineRef.current?.setPaused(hud.phase !== 'paused')}
        onToggleLockOn={() => engineRef.current?.toggleLockOn()}
        onZoomIn={() => engineRef.current?.adjustCameraZoom(-0.35)}
        onZoomOut={() => engineRef.current?.adjustCameraZoom(0.35)}
        onCycleCameraView={() => engineRef.current?.cycleCameraZoom()}
        onToggleControls={() => setControlsCollapsed((p) => !p)}
        onOpenInventory={openInventory}
        onOpenBonfire={openBonfire}
        onEnterBossArena={() => engineRef.current?.enterBossArena()}
        onDrinkCureLiquid={() => engineRef.current?.drinkCureLiquid()}
        onVirtualMove={(x, y) => engineRef.current?.setVirtualMove(x, y)}
        onFireHold={(held) => engineRef.current?.setFireHeld(held)}
        onGuardHold={(held) => engineRef.current?.setGuard(held)}
        onLightAttack={() => engineRef.current?.triggerLightAttack()}
        onHeavyAttack={() => engineRef.current?.triggerHeavyAttack()}
        onBowShot={() => engineRef.current?.triggerBowShot()}
        onParryTap={() => engineRef.current?.triggerParryTap()}
        onDodge={() => engineRef.current?.triggerDodge()}
        onHeal={() => engineRef.current?.triggerHeal()}
        onUseConsumable={handleUseConsumable}
        onActivateMushroom={() => engineRef.current?.activateMushroomPower()}
        onMinigunHold={handleMinigunHold}
      />

      {!trailerOpen && (
        <BossSelectOverlay
          hud={hud}
          records={records}
          inventoryOpen={inventoryOpen}
          bonfireOpen={bonfireOpen}
          silver={inventory.silver}
          souls={soulsState.souls}
          soulLevel={soulLevel}
          onOpenInventory={openInventory}
          onOpenBonfire={openBonfire}
          onPreviewBossZone={(id) => engineRef.current?.previewZone(id)}
          onStartBoss={handleStartBoss}
          onResume={() => engineRef.current?.setPaused(false)}
          onReturnMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      <TrailerModal
        open={trailerOpen}
        engineRef={engineRef}
        onClose={handleCloseTrailer}
      />

      <InventoryModal
        open={inventoryOpen}
        isFighting={hud.phase === 'fighting' || hud.phase === 'exploring' || wasFightingBeforeModalRef.current}
        inventory={inventory}
        soulAttrs={soulsState.attrs}
        onClose={closeInventory}
        onEquipItem={handleEquipItem}
        onUnlockOrBuyItem={handleUnlockOrBuyItem}
        onUseConsumable={handleUseConsumable}
      />

      <BonfireModal
        open={bonfireOpen}
        souls={soulsState.souls}
        soulAttrs={soulsState.attrs}
        onClose={closeBonfire}
        onLevelStat={handleLevelStat}
      />
    </div>
  );
}

export default App;

