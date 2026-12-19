export type BossId =
  | 'vaelen'
  | 'seraphina'
  | 'nyxara'
  | 'malakor'
  | 'ignis'
  | 'drakath'
  | 'rotmaw'
  | 'morvath'
  | 'tharok'
  | 'sylvara'
  | 'solaris'
  | 'aurelius'
  | 'santa';

export type ArenaZoneId =
  | 'high_wall'
  | 'pale_cathedral'
  | 'eclipse_parapet'
  | 'sunken_keep'
  | 'cinder_kiln'
  | 'dragonspire_bridge'
  | 'plague_mire'
  | 'bone_ossuary'
  | 'storm_bastion'
  | 'emerald_grove'
  | 'astral_spire'
  | 'gilded_sanctum'
  | 'frost_citadel';

export type GamePhase =
  | 'menu'
  | 'intro'
  | 'exploring'
  | 'fighting'
  | 'paused'
  | 'victory'
  | 'defeat';

export interface SoulAttributes {
  vigor: number;
  endurance: number;
  strength: number;
  dexterity: number;
}

export const DEFAULT_SOUL_ATTRIBUTES: SoulAttributes = {
  vigor: 10,
  endurance: 10,
  strength: 10,
  dexterity: 10,
};

export function getSoulLevel(attrs: SoulAttributes): number {
  return (
    1 +
    Math.max(0, attrs.vigor - 10) +
    Math.max(0, attrs.endurance - 10) +
    Math.max(0, attrs.strength - 10) +
    Math.max(0, attrs.dexterity - 10)
  );
}

export function getNextLevelSoulCost(soulLevel: number): number {
  return 100 + Math.max(0, soulLevel - 1) * 65;
}

export interface BossConfig {
  id: BossId;
  levelNumber: number;
  zoneId: ArenaZoneId;
  zoneName: string;
  zoneSubtitle: string;
  name: string;
  title: string;
  weaponName: string;
  difficulty: 'Initiate' | 'Veteran' | 'Warlord' | 'Sovereign' | 'Dragon' | 'Secret' | 'Limited';
  maxHp: number;
  riderHp?: number;
  maxPosture: number;
  scale: number;
  moveSpeed: number;
  dashName: string;
  dashDescription: string;
  signatureMoves: string[];
  accentHex: string;
  primaryColor: number;
  trimColor: number;
  emissiveColor: number;
  lore: string;
}

export const BOSS_ROSTER: BossConfig[] = [
  {
    id: 'vaelen',
    levelNumber: 1,
    zoneId: 'high_wall',
    zoneName: 'Level I · High Wall Courtyard',
    zoneSubtitle: 'Moonlit Outer Bailey & Iron Braziers',
    name: 'Vaelen',
    title: 'The Hollow Vanguard',
    weaponName: 'Obsidian Greatsword',
    difficulty: 'Initiate',
    maxHp: 1100,
    maxPosture: 100,
    scale: 1.32,
    moveSpeed: 4.3,
    dashName: 'Shadow Lunge',
    dashDescription: 'Drops low into a crimson telegraph, then rockets across the courtyard in a blinding sword dash.',
    signatureMoves: ['Shadow Lunge Dash', 'Twin Cleave', 'Ember Phase II Double Dash'],
    accentHex: '#e11d48',
    primaryColor: 0x1b1e26,
    trimColor: 0x8b93a6,
    emissiveColor: 0xff3b30,
    lore: 'Once sworn to guard the outer gate at midnight, Vaelen now tests all challengers with relentless greatsword lunges.',
  },
  {
    id: 'seraphina',
    levelNumber: 2,
    zoneId: 'pale_cathedral',
    zoneName: 'Level II · Cathedral of the Pale Moon',
    zoneSubtitle: 'Silver-Frost Sanctuary & Choir Columns',
    name: 'Seraphina',
    title: 'Ashen Valkyrie',
    weaponName: 'Moonlit Crescent Halberd',
    difficulty: 'Veteran',
    maxHp: 1350,
    maxPosture: 115,
    scale: 1.28,
    moveSpeed: 5.4,
    dashName: 'Phantom Blitz',
    dashDescription: 'Glides laterally into a blind-spot flank dash before whipping a wide crescent halberd sweep.',
    signatureMoves: ['Phantom Blitz Dash', 'Vaulting Lance Dive', 'Crescent Whirlwind'],
    accentHex: '#60a5fa',
    primaryColor: 0x262c3a,
    trimColor: 0xcbd5e1,
    emissiveColor: 0x60a5fa,
    lore: 'A swift nocturnal sentinel whose silvered halberd carves moonlit arcs faster than the untrained eye can track.',
  },
  {
    id: 'nyxara',
    levelNumber: 3,
    zoneId: 'eclipse_parapet',
    zoneName: 'Level III · Eclipse Parapet',
    zoneSubtitle: 'Star-Lit Belltower & Amethyst Obelisks',
    name: 'Nyxara',
    title: 'The Eclipse Huntress',
    weaponName: 'Umbral Eclipse Blade',
    difficulty: 'Veteran',
    maxHp: 1520,
    maxPosture: 122,
    scale: 1.35,
    moveSpeed: 5.35,
    dashName: 'Eclipse Blink-Strike',
    dashDescription: 'Sidesteps beneath a violet lunar veil before lunging across the courtyard with twin-arc precision.',
    signatureMoves: ['Eclipse Blink-Strike', 'Crescent Leap Slam', 'Midnight Flurry'],
    accentHex: '#c084fc',
    primaryColor: 0x1c1830,
    trimColor: 0xa78bfa,
    emissiveColor: 0xa855f7,
    lore: 'Master stalker of the starless parapets. Her lunar steel and umbral warbow strike from angles unseen.',
  },
  {
    id: 'malakor',
    levelNumber: 4,
    zoneId: 'sunken_keep',
    zoneName: 'Level IV · Sunken Abyssal Keep',
    zoneSubtitle: 'Ash-Stricken Ruins & Runed Monoliths',
    name: 'Malakor',
    title: 'Dread Sovereign',
    weaponName: 'Runed Abyssal Greataxe',
    difficulty: 'Sovereign',
    maxHp: 1750,
    maxPosture: 140,
    scale: 1.56,
    moveSpeed: 3.9,
    dashName: 'Juggernaut Charge',
    dashDescription: 'Lowers his horned iron crown and bulldozes across the flagstones with stone-shattering momentum.',
    signatureMoves: ['Juggernaut Charge Dash', 'Cataclysmic Shockwave Slam', 'Runic Berserk Combo'],
    accentHex: '#f59e0b',
    primaryColor: 0x161414,
    trimColor: 0xb4823e,
    emissiveColor: 0xf59e0b,
    lore: 'Lord of the sunken keep. Parrying his towering greataxe or sidestepping his bull charge is the only path to survival.',
  },
  {
    id: 'ignis',
    levelNumber: 5,
    zoneId: 'cinder_kiln',
    zoneName: 'Level V · Kiln of the First Cinder',
    zoneSubtitle: 'Smoldering Basalt Crucible & Ember Furnaces',
    name: 'Ignis',
    title: 'The Cinder Executioner',
    weaponName: 'Cinderwake Flameblade',
    difficulty: 'Warlord',
    maxHp: 1960,
    maxPosture: 148,
    scale: 1.52,
    moveSpeed: 4.35,
    dashName: 'Cinderwake Charge',
    dashDescription: 'Scrapes his superheated blade along the flagstones, trailing sparks before an explosive overhead cleave.',
    signatureMoves: ['Cinderwake Charge', 'Kiln-Breaker Slam', 'Blazing Execution'],
    accentHex: '#fb923c',
    primaryColor: 0x1f1412,
    trimColor: 0xf97316,
    emissiveColor: 0xf97316,
    lore: 'Forgemaster turned executioner of the lower foundry. His furnace-plate burns brightest when his foes falter.',
  },
  {
    id: 'drakath',
    levelNumber: 6,
    zoneId: 'dragonspire_bridge',
    zoneName: 'Level VI · Long Bridge of Wyrmspire',
    zoneSubtitle: 'Extended 85m Dragon Causeway & 6 Citadel Guards',
    name: 'Drakath & Kaelen',
    title: 'Four-Eyed Dragon & Wyrm-Rider',
    weaponName: 'Wyrmfang Claws & Rider Lance',
    difficulty: 'Dragon',
    maxHp: 1650,
    riderHp: 1200,
    maxPosture: 145,
    scale: 1.48,
    moveSpeed: 4.65,
    dashName: 'Skyfire Flight & Wyrm Rush',
    dashDescription:
      'Drakath takes to the sky flapping his massive wings, unleashing a roaring jet of dragonfire before slamming down! Slay him and Rider Kaelen leaps down to fight.',
    signatureMoves: ['Skyfire Flight & Fire Breath', 'Four-Eyed Wyrm Rush', 'Stage II: Rider Kaelen Dismount'],
    accentHex: '#f43f5e',
    primaryColor: 0x1c1419,
    trimColor: 0xd97706,
    emissiveColor: 0xef4444,
    lore: 'A twin-horned, four-eyed dread dragon ridden by Knight Kaelen across the longest bridge in the realm. Slay the beast, then defeat its rider.',
  },
  {
    id: 'rotmaw',
    levelNumber: 7,
    zoneId: 'plague_mire',
    zoneName: "Level VII · Gravedigger's Mire",
    zoneSubtitle: 'Rotting Swamp Flagstones, Bone Piles & Spore Braziers',
    name: 'Rotmaw',
    title: 'The Colossal Plague-Zombie',
    weaponName: 'Tombstone Greatclub & Iron Chain',
    difficulty: 'Warlord',
    maxHp: 2180,
    maxPosture: 158,
    scale: 1.82,
    moveSpeed: 3.75,
    dashName: 'Corpse-Lunge Charge',
    dashDescription:
      'Hunches low with a guttural zombie groan and barrels across the mire swinging his chained gravestone greatclub.',
    signatureMoves: ['Corpse-Lunge Charge', 'Graveyard Quake', 'Rotting Slam Combo'],
    accentHex: '#84cc16',
    primaryColor: 0x4d5c38,
    trimColor: 0xd6d3c4,
    emissiveColor: 0x84cc16,
    lore: 'A towering, swollen giant risen from the citadel plague-pits. Rib-bones jut through rotting green flesh as it drags a chained tombstone.',
  },
  {
    id: 'morvath',
    levelNumber: 8,
    zoneId: 'bone_ossuary',
    zoneName: 'Level VIII · Ossuary of the Pale Bone',
    zoneSubtitle: 'Soul-Lit Crypt Arches & Whispering Urns',
    name: 'Morvath',
    title: 'The Lich-King of Ash',
    weaponName: 'Soul-Scythe of the Crypt',
    difficulty: 'Sovereign',
    maxHp: 2320,
    maxPosture: 152,
    scale: 1.48,
    moveSpeed: 4.95,
    dashName: "Reaper's Phase-Glide",
    dashDescription:
      'Skims swiftly across the crypt floor behind a veil of cyan soul-fire before sweeping his curved greatscythe.',
    signatureMoves: ["Reaper's Phase-Glide", 'Soul-Shatter Harvest', 'Crypt Scythe Flurry'],
    accentHex: '#2dd4bf',
    primaryColor: 0x1e293b,
    trimColor: 0xe2e8f0,
    emissiveColor: 0x14b8a6,
    lore: 'Crowned skeleton sovereign of the ancient catacombs, bound together by turquoise soul-fire and an endless hunger for fallen knights.',
  },
  {
    id: 'tharok',
    levelNumber: 9,
    zoneId: 'storm_bastion',
    zoneName: 'Level IX · Sunken Storm-Bastion',
    zoneSubtitle: 'Rain-Slick Slate, Lightning Coils & Thunder Clouds',
    name: 'Tharok',
    title: 'The Tempest Colossus',
    weaponName: 'Thunderhead Warhammer',
    difficulty: 'Sovereign',
    maxHp: 2540,
    maxPosture: 168,
    scale: 1.66,
    moveSpeed: 4.25,
    dashName: 'Lightning Bull-Rush',
    dashDescription:
      'Charges his shoulder storm-coils and rockets forward beneath a thunderclap, smashing down with his colossal warhammer.',
    signatureMoves: ['Lightning Bull-Rush', 'Thunderclap Crater', 'Tempest Smash Combo'],
    accentHex: '#38bdf8',
    primaryColor: 0x1e293b,
    trimColor: 0x94a3b8,
    emissiveColor: 0x38bdf8,
    lore: 'A bronze-and-slate juggernaut whose back-mounted coils drink directly from the raging storm over the broken keep.',
  },
  {
    id: 'sylvara',
    levelNumber: 10,
    zoneId: 'emerald_grove',
    zoneName: 'Level X · Verdant Blighted Grove',
    zoneSubtitle: 'Overgrown Ruins, Glowing Spores & Living Roots',
    name: 'Sylvara',
    title: 'The Thornbound Dryad-Knight',
    weaponName: 'Bramblefang Spear',
    difficulty: 'Warlord',
    maxHp: 2400,
    maxPosture: 150,
    scale: 1.44,
    moveSpeed: 5.2,
    dashName: 'Briar-Lunge Thrust',
    dashDescription:
      'Vaults forward with antlered grace and drives her venomous living-wood spear cleanly across the mossy stones.',
    signatureMoves: ['Briar-Lunge Thrust', 'Root-Spike Eruption', 'Thorn Sweep Combo'],
    accentHex: '#34d399',
    primaryColor: 0x14532d,
    trimColor: 0xa16207,
    emissiveColor: 0x10b981,
    lore: 'Once guardian of the royal courtyard orchard, Sylvara wears ancient bark-plate and branching antlers wreathed in emerald thorns.',
  },
  {
    id: 'solaris',
    levelNumber: 11,
    zoneId: 'astral_spire',
    zoneName: 'Level XI · Obsidian Astral Spire',
    zoneSubtitle: 'Star-Forged Marble, Golden Halo & Eclipse Sky',
    name: 'Solaris',
    title: 'The Star-Forged Warden',
    weaponName: 'Comet-Edge Greatsword',
    difficulty: 'Sovereign',
    maxHp: 2820,
    maxPosture: 175,
    scale: 1.6,
    moveSpeed: 4.85,
    dashName: 'Meteor Lance-Blink',
    dashDescription:
      'Blazes across the obsidian summit beneath his orbiting golden halo to cleave down with comet-forged fury.',
    signatureMoves: ['Meteor Lance-Blink', 'Supernova Cleave', 'Eclipse Three-Fold Combo'],
    accentHex: '#fbbf24',
    primaryColor: 0x0f172a,
    trimColor: 0xf59e0b,
    emissiveColor: 0xfde047,
    lore: 'Keeper of the highest spire beneath the eternal eclipse. His orbiting solar halo heralds every devastating downward arc.',
  },
];

export const SECRET_BOSS: BossConfig = {
  id: 'aurelius',
  levelNumber: 12,
  zoneId: 'gilded_sanctum',
  zoneName: 'Secret Level · Sanctum of the Gilded Lion',
  zoneSubtitle: 'Ivory-Marble Throne & Crimson Banners',
  name: 'Aurelius',
  title: 'The Gilded Lionguard',
  weaponName: 'Lionheart Cleaver & Greatshield',
  difficulty: 'Secret',
  maxHp: 2250,
  maxPosture: 155,
  scale: 1.56,
  moveSpeed: 4.8,
  dashName: "Lion's Vanguard Charge",
  dashDescription:
    'Raises his ivory-gold tower shield and rockets forward before cleaving with his massive broadblade.',
  signatureMoves: ["Lion's Vanguard Charge", 'Tower Shield Slam', 'Three-Fold Cleaver Combo'],
  accentHex: '#e5b857',
  primaryColor: 0xd8dce3,
  trimColor: 0xd4af5a,
  emissiveColor: 0xdc2626,
  lore: 'An undefeated paladin sovereign clad in ivory plate, golden lion relief, and a tattered crimson cloak.',
};

export const LIMITED_BOSS: BossConfig = {
  id: 'santa',
  levelNumber: 13,
  zoneId: 'frost_citadel',
  zoneName: 'Limited Event · Northspire Frost Courtyard',
  zoneSubtitle: 'Snowfall Keep, Pine Braziers & Crimson Banners',
  name: 'Santa',
  title: 'The Winter Sovereign',
  weaponName: 'Solstice Candy-Cleaver & Bell Shield',
  difficulty: 'Limited',
  maxHp: 2150,
  maxPosture: 150,
  scale: 1.54,
  moveSpeed: 4.55,
  dashName: 'Sleigh-Ride Blitz',
  dashDescription:
    'Rushes across the snowy flagstones behind his frosted crimson shield before crashing down with a jingle-bell shockwave.',
  signatureMoves: ['Sleigh-Ride Blitz', 'Jingle-Bell Shockwave', 'Candy-Cleaver Combo'],
  accentHex: '#ef4444',
  primaryColor: 0x991b1b,
  trimColor: 0xf8fafc,
  emissiveColor: 0x38bdf8,
  lore: 'Limited-time winter boss! Draped in crimson velvet and snow-white fur, this towering saint brings frost-forged steel to the midnight citadel.',
};

export const ALL_BOSSES: BossConfig[] = [...BOSS_ROSTER, SECRET_BOSS, LIMITED_BOSS];

export interface CombatCallout {
  id: number;
  text: string;
  subtext?: string;
  tone: 'gold' | 'crimson' | 'steel' | 'emerald';
}

export interface HudState {
  phase: GamePhase;
  activeBossId: BossId;
  zoneName: string;
  levelNumber: number;
  isGauntlet: boolean;
  gauntletIndex: number;
  playerHp: number;
  playerMaxHp: number;
  playerStamina: number;
  playerMaxStamina: number;
  flasks: number;
  maxFlasks: number;
  bossHp: number;
  bossMaxHp: number;
  bossPosture: number;
  bossMaxPosture: number;
  bossName: string;
  bossTitle: string;
  bossPhase2: boolean;
  bossStaggered: boolean;
  bossMoveWarning: string | null;
  lockOn: boolean;
  isGuarding: boolean;
  riposteReady: boolean;
  isMinigunEquipped: boolean;
  musicEnabled: boolean;
  enemiesRemaining: number;
  enemiesTotal: number;
  nearBonfire: boolean;
  nearFogGate: boolean;
  elapsedTime: number;
  parries: number;
  dodges: number;
  hitsLanded: number;
  damageTaken: number;
  callout: CombatCallout | null;
  oilBuffSec: number;
  ironbarkBuffSec: number;
  tonicBuffSec: number;
  mushroomHitsRemaining: number;
  bowCooldownSec: number;
  zombieBites: number;
  playerIsZombie: boolean;
  aiKnightLevelName: string | null;
  cureLiquidDropped: boolean;
  nearCureLiquid: boolean;
  nextAiKnightSec: number;
  aiKnightWave: number;
  cameraZoom: number;
  comboCount: number;
  comboTimerPct: number;
  comboBonusPct: number;
  damageFlash: number;
  damageNumbers: DamageNumber[];
}

export interface DamageNumber {
  id: number;
  text: string;
  xPct: number;
  yPct: number;
  tone: 'steel' | 'gold' | 'crimson' | 'emerald' | 'lime';
  big?: boolean;
}

export interface BossRecord {
  victories: number;
  bestTimeSec: number | null;
  bestParries: number;
}

export type RecordsMap = Record<BossId, BossRecord>;
