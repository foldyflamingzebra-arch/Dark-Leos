import * as THREE from 'three';
import { combatAudio, MusicMode } from './audio';
import { TrailerFxKind, TrailerShotKind } from './trailer';
import {
  applyKnightLoadout,
  ArenaEnvironment,
  buildArenaEnvironment,
  buildArrowMesh,
  buildBossModel,
  buildBulletTracerMesh,
  buildDragonRiderDismountedModel,
  buildKnightModel,
  buildLevelGuardModel,
  buildNocturnalEnvTexture,
  buildZombieGuardModel,
  CharacterRig,
} from './models';
import { ComputedKnightStats, computeKnightStats, DEFAULT_INVENTORY_STATE } from './items';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { ALL_BOSSES, ArenaZoneId, BOSS_ROSTER, BossConfig, BossId, CombatCallout, DamageNumber, GamePhase, HudState } from './types';

// Pre-allocated scratch math objects (zero-GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _swordTipWorld = new THREE.Vector3();
const _swordBaseWorld = new THREE.Vector3();

type PlayerAction =
  | 'idle'
  | 'light1'
  | 'light2'
  | 'heavy'
  | 'dodge'
  | 'heal'
  | 'hitstun'
  | 'riposte'
  | 'dead';

type BossAction =
  | 'idle'
  | 'pursue'
  | 'swingWindup'
  | 'swingExecute'
  | 'swingRecover'
  | 'dashWindup'
  | 'dashExecute'
  | 'dashRecover'
  | 'slamWindup'
  | 'slamExecute'
  | 'slamRecover'
  | 'flyTakeoff'
  | 'fireBreath'
  | 'fireLand'
  | 'staggered'
  | 'dead';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

interface LevelGuard {
  rig: CharacterRig;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  elite: boolean;
  action: 'idle' | 'pursue' | 'windup' | 'execute' | 'recover' | 'dead';
  actionTimer: number;
  actionDuration: number;
  didHit: boolean;
  cooldown: number;
  walkCycle: number;
  fadeTimer: number;
  isZombie?: boolean;
}

class WeaponRibbonTrail {
  public readonly mesh: THREE.Mesh;
  private readonly segments = 12;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private baseHistory: THREE.Vector3[] = [];
  private tipHistory: THREE.Vector3[] = [];
  private activeTimer = 0;

  constructor(colorHex: number) {
    for (let i = 0; i <= this.segments; i++) {
      this.baseHistory.push(new THREE.Vector3());
      this.tipHistory.push(new THREE.Vector3());
    }
    const vertCount = (this.segments + 1) * 2;
    this.positions = new Float32Array(vertCount * 3);
    this.colors = new Float32Array(vertCount * 3);

    const indices: number[] = [];
    for (let i = 0; i < this.segments; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geo.setIndex(indices);

    this.mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  public emit(base: THREE.Vector3, tip: THREE.Vector3): void {
    if (this.activeTimer <= 0) {
      for (let i = 0; i <= this.segments; i++) {
        this.baseHistory[i].copy(base);
        this.tipHistory[i].copy(tip);
      }
    } else {
      for (let i = this.segments; i > 0; i--) {
        this.baseHistory[i].copy(this.baseHistory[i - 1]);
        this.tipHistory[i].copy(this.tipHistory[i - 1]);
      }
      this.baseHistory[0].copy(base);
      this.tipHistory[0].copy(tip);
    }
    this.activeTimer = 0.16;
    this.mesh.visible = true;
    this.syncBuffer(1);
  }

  public update(dt: number): void {
    if (this.activeTimer <= 0) return;
    this.activeTimer -= dt;
    if (this.activeTimer <= 0) {
      this.mesh.visible = false;
      return;
    }
    this.syncBuffer(this.activeTimer / 0.16);
  }

  private syncBuffer(alpha: number): void {
    for (let i = 0; i <= this.segments; i++) {
      const fade = (1 - i / this.segments) * alpha;
      const b = this.baseHistory[i];
      const t = this.tipHistory[i];

      const bi = i * 2;
      const ti = bi + 1;

      this.positions[bi * 3] = b.x;
      this.positions[bi * 3 + 1] = b.y;
      this.positions[bi * 3 + 2] = b.z;

      this.positions[ti * 3] = t.x;
      this.positions[ti * 3 + 1] = t.y;
      this.positions[ti * 3 + 2] = t.z;

      this.colors[bi * 3] = fade * 0.3;
      this.colors[bi * 3 + 1] = fade * 0.3;
      this.colors[bi * 3 + 2] = fade * 0.35;

      this.colors[ti * 3] = fade;
      this.colors[ti * 3 + 1] = fade;
      this.colors[ti * 3 + 2] = fade;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }

  public setColor(hex: number): void {
    this.mat.color.setHex(hex);
  }

  public dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

function detectSoftwareWebGL(): boolean {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) || '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onBossDefeated: (bossId: BossId, timeSec: number, parries: number) => void;
  onEnemyDefeated?: (souls: number, silver: number, elite: boolean) => void;
  onContextLost: (lost: boolean) => void;
}

export class NocturneEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private arena: ArenaEnvironment;
  private pmremTexture: THREE.Texture;

  private playerRig: CharacterRig;
  private bossRig: CharacterRig | null = null;
  private fallenDragonRoot: THREE.Group | null = null;
  private activeBossConfig: BossConfig = BOSS_ROSTER[0];

  // Weapon trails & dynamic clash flash light
  private playerTrail: WeaponRibbonTrail;
  private bossTrail: WeaponRibbonTrail;
  private clashLight: THREE.PointLight;
  private clashLightIntensity = 0;

  // Ground telegraph & shockwave meshes
  private dashTelegraph: THREE.Mesh;
  private dashTelegraphMat: THREE.MeshBasicMaterial;
  private shockwaveRing: THREE.Mesh;
  private shockwaveMat: THREE.MeshBasicMaterial;
  private shockwaveTimer = 0;
  private shockwaveMaxRadius = 6.5;

  // Dragonfire breath cone & light (Drakath aerial & ground breath)
  private dragonFireGroup: THREE.Group;
  private dragonFireOuter: THREE.Mesh;
  private dragonFireCore: THREE.Mesh;
  private dragonFireOuterMat: THREE.MeshBasicMaterial;
  private dragonFireCoreMat: THREE.MeshBasicMaterial;
  private dragonFireLight: THREE.PointLight;
  private bFireTickTimer = 0;
  private bFireTarget = new THREE.Vector3(0, 0, 0);
  private bFireMouthScratch = new THREE.Vector3(0, 0, 0);
  private bFireDirScratch = new THREE.Vector3(0, 0, 1);

  // Particle system (sparks, dust, embers)
  private readonly MAX_PARTICLES = 240;
  private particles: Particle[] = [];
  private particlePositions: Float32Array;
  private particleColors: Float32Array;
  private particleGeo: THREE.BufferGeometry;
  private particlePoints: THREE.Points;

  // Input state
  private keys = new Set<string>();
  private guardHeld = false;
  private guardStartTime = -10;
  private lockOn = true;

  // Game State
  private phase: GamePhase = 'menu';
  private isGauntlet = false;
  private gauntletIndex = 0;
  private elapsedTime = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private hudSyncAccum = 0;
  private calloutIdCounter = 1;
  private currentCallout: CombatCallout | null = null;
  private calloutClearTimer = 0;

  // Player state
  private pPos = new THREE.Vector3(0, 0, 8);
  private pYaw = Math.PI;
  private pHp = 100;
  private pMaxHp = 100;
  private pStamina = 100;
  private pMaxStamina = 100;
  private flasks = 3;
  private readonly maxFlasks = 3;
  private knightStats: ComputedKnightStats = computeKnightStats(DEFAULT_INVENTORY_STATE);
  private inventoryInspectMode = false;
  private trailerActive = false;
  private trailerBossId: BossId | null = null;
  private trailerGuardsShown = false;
  private trailerShotKind: TrailerShotKind = 'courtyard_sweep';
  private trailerShotProgress = 0;
  private afterRenderHook: (() => void) | null = null;
  private oilBuffSec = 0;
  private ironbarkBuffSec = 0;
  private tonicBuffSec = 0;
  private mushroomHitsRemaining = 0;
  private pAction: PlayerAction = 'idle';
  private pActionTimer = 0;
  private pActionDuration = 0;
  private pDidHitThisSwing = false;
  private pComboQueued = false;
  private dodgeDir = new THREE.Vector3(0, 0, 1);
  private iFrameTimer = 0;
  private walkCycle = 0;
  private prevWalkStepSign = 1;
  private bowVisualKey = 'yew_bow';
  private bowCooldownSec = 0;
  private arrows: Array<{
    mesh: THREE.Group;
    vel: THREE.Vector3;
    dmg: number;
    postureDmg: number;
    life: number;
  }> = [];
  private activeZoneId: ArenaZoneId = 'high_wall';
  private phaseBeforePause: 'fighting' | 'exploring' = 'fighting';
  private levelGuards: LevelGuard[] = [];
  private levelGuardsTotal = 0;
  private zombieBites = 0;
  private zombieBiteThreshold = 0;
  private playerIsZombie = false;
  private rotmawPlayerRig: CharacterRig | null = null;
  private savedWeaponKey = 'iron_sword';
  private savedShieldKey = 'heater_shield';
  private savedArmorKey = 'night_steel';
  private savedBowKey = 'yew_bow';
  private aiKnightWave = 0;
  private cureLiquidDropped = false;
  private cureLiquidPos = new THREE.Vector3(0, 0, 0);
  private cureLiquidMesh: THREE.Group | null = null;
  private cureLiquidPickupGrace = 0;
  private nextAiKnightTimer = 0;
  private cameraZoom = 1.0; // 0 = 1st person, 1 = 3rd person, 3.4 = very far away
  private minigunCooldownSec = 0;
  private minigunSpinSpeed = 0;
  private fireButtonHeld = false;
  private minigunButtonHeld = false;
  private bullets: Array<{
    mesh: THREE.Group;
    vel: THREE.Vector3;
    dmg: number;
    postureDmg: number;
    tenHitBoss: boolean;
    life: number;
  }> = [];

  // Boss state
  private bPos = new THREE.Vector3(0, 0, -7);
  private bYaw = 0;
  private bHp = 1100;
  private bMaxHp = 1100;
  private bPosture = 0;
  private bMaxPosture = 100;
  private bAction: BossAction = 'idle';
  private bActionTimer = 0;
  private bActionDuration = 0;
  private bDidHitThisMove = false;
  private bPhase2 = false;
  private bMountStage: 'none' | 'dragon' | 'rider' = 'none';
  private bMoveWarning: string | null = null;
  private bDashDir = new THREE.Vector3(0, 0, 1);
  private bDashSpeed = 24;
  private bComboRemaining = 0;
  private bAttackCooldown = 1.2;
  private bWalkCycle = 0;
  private prevBossStepSign = 1;

  // Stats
  private parries = 0;
  private dodges = 0;
  private hitsLanded = 0;
  private damageTaken = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private damageFlash = 0;
  private damageNumberId = 1;
  private damageNumbers: Array<DamageNumber & { life: number }> = [];

  // Loop management
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private cameraPosCurrent = new THREE.Vector3(0, 5.5, 16.5);
  private cameraLookCurrent = new THREE.Vector3(0, 1.5, 0);

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.1, 240);
    this.camera.position.copy(this.cameraPosCurrent);

    // Authentic Moonlit + Brazier Night Environment Map for PBR Armor Reflections
    this.pmremTexture = buildNocturnalEnvTexture(this.renderer);
    this.scene.environment = this.pmremTexture;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // 3-Point Nocturnal Lighting Rig
    const hemi = new THREE.HemisphereLight(0x4a69a8, 0x161210, 0.95);
    this.scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0xcbe0ff, 2.45);
    moonKey.position.set(-18, 28, -22);
    moonKey.castShadow = !this.isSoftwareGl;
    moonKey.shadow.mapSize.width = 2048;
    moonKey.shadow.mapSize.height = 2048;
    moonKey.shadow.camera.near = 2;
    moonKey.shadow.camera.far = 75;
    const d = 24;
    moonKey.shadow.camera.left = -d;
    moonKey.shadow.camera.right = d;
    moonKey.shadow.camera.top = d;
    moonKey.shadow.camera.bottom = -d;
    moonKey.shadow.bias = -0.0005;
    moonKey.shadow.normalBias = 0.02;
    this.scene.add(moonKey);

    const rimLight = new THREE.DirectionalLight(0xff944d, 1.05);
    rimLight.position.set(16, 10, 20);
    this.scene.add(rimLight);

    // Transient Dynamic Clash Light (lights armor plates when swords/shields strike)
    this.clashLight = new THREE.PointLight(0xffc066, 0, 15, 1.7);
    this.scene.add(this.clashLight);

    this.arena = buildArenaEnvironment(this.scene, this.textures, this.isSoftwareGl);

    // Build Player Knight & Blade Trail
    this.playerRig = buildKnightModel(this.textures);
    this.playerRig.root.position.copy(this.pPos);
    this.playerRig.root.rotation.y = this.pYaw;
    this.scene.add(this.playerRig.root);

    this.playerTrail = new WeaponRibbonTrail(0x93c5fd);
    this.bossTrail = new WeaponRibbonTrail(0xf43f5e);
    this.scene.add(this.playerTrail.mesh, this.bossTrail.mesh);

    // Build Telegraph Lane & Shockwave Ring
    const dashGeo = new THREE.PlaneGeometry(2.2, 16);
    dashGeo.rotateX(-Math.PI / 2);
    dashGeo.translate(0, 0.04, 8);
    this.dashTelegraphMat = new THREE.MeshBasicMaterial({
      color: 0xe11d48,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.dashTelegraph = new THREE.Mesh(dashGeo, this.dashTelegraphMat);
    this.dashTelegraph.visible = false;
    this.scene.add(this.dashTelegraph);

    const swGeo = new THREE.RingGeometry(0.75, 1.0, 48);
    swGeo.rotateX(-Math.PI / 2);
    this.shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shockwaveRing = new THREE.Mesh(swGeo, this.shockwaveMat);
    this.shockwaveRing.position.y = 0.05;
    this.shockwaveRing.visible = false;
    this.scene.add(this.shockwaveRing);

    // Double-layer additive Dragonfire breath cone (base at origin, expands toward +Z)
    this.dragonFireGroup = new THREE.Group();
    this.dragonFireGroup.visible = false;

    const outerConeGeo = new THREE.ConeGeometry(1.65, 1.0, 20, 1, true);
    outerConeGeo.rotateX(-Math.PI / 2);
    outerConeGeo.translate(0, 0, 0.5);
    this.dragonFireOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.dragonFireOuter = new THREE.Mesh(outerConeGeo, this.dragonFireOuterMat);

    const coreConeGeo = new THREE.ConeGeometry(0.85, 0.92, 16, 1, true);
    coreConeGeo.rotateX(-Math.PI / 2);
    coreConeGeo.translate(0, 0, 0.46);
    this.dragonFireCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.dragonFireCore = new THREE.Mesh(coreConeGeo, this.dragonFireCoreMat);

    this.dragonFireLight = new THREE.PointLight(0xff7b24, 0, 24, 1.4);
    this.dragonFireLight.position.set(0, 0.2, 0.72);

    this.dragonFireGroup.add(this.dragonFireOuter, this.dragonFireCore, this.dragonFireLight);
    this.scene.add(this.dragonFireGroup);

    // Particle Pool
    this.particlePositions = new Float32Array(this.MAX_PARTICLES * 3);
    this.particleColors = new Float32Array(this.MAX_PARTICLES * 3);
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        r: 1,
        g: 0.8,
        b: 0.4,
      });
      this.particlePositions[i * 3 + 1] = -50;
    }
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.46,
      map: this.textures.sparkSprite,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // Spawn initial boss preview in the courtyard
    this.spawnBoss('vaelen');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.clock.start();
    this.emitHud();
    this.tick();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLost(false);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public previewZone(bossId: BossId): void {
    if (this.phase !== 'menu' || this.trailerActive) return;
    this.spawnBoss(bossId);
    this.emitHud();
  }

  public getWebGLCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public setAfterRenderHook(cb: (() => void) | null): void {
    this.afterRenderHook = cb;
  }

  public setTrailerMode(active: boolean): void {
    this.trailerActive = active;
    if (active) {
      this.inventoryInspectMode = false;
      this.clearArrows();
      this.clearBullets();
      this.dashTelegraph.visible = false;
      this.shockwaveRing.visible = false;
      this.trailerBossId = null;
      this.trailerGuardsShown = false;
      this.phase = 'menu';
      combatAudio.unlock();
    } else {
      this.clearLevelGuards();
      this.trailerBossId = null;
      this.trailerGuardsShown = false;
      this.pPos.set(0, 0, 8);
      this.pYaw = Math.PI;
      this.pAction = 'idle';
      this.playerRig.root.position.copy(this.pPos);
      this.playerRig.root.rotation.y = this.pYaw;
      this.playerRig.root.visible = true;
      this.playerRig.bodyPivot.rotation.set(0, 0, 0);
      this.playerRig.bodyPivot.position.set(0, 0, 0);
      this.dragonFireGroup.visible = false;
      this.dragonFireLight.intensity = 0;
      this.bPos.y = 0;
      this.arena.fogGateMat.uniforms.uOpacity.value = 0.28;
      this.syncMusicMode();
      this.emitHud();
    }
  }

  public applyTrailerScene(
    bossId: BossId,
    musicMode: MusicMode,
    shotKind: TrailerShotKind,
    shotProgress: number,
    showGuards = false
  ): void {
    this.trailerShotKind = shotKind;
    this.trailerShotProgress = shotProgress;
    combatAudio.setMusicMode(musicMode);

    if (this.trailerBossId !== bossId) {
      this.spawnBoss(bossId);
      this.trailerBossId = bossId;
      this.arena.fogGateMat.uniforms.uOpacity.value = showGuards ? 0.85 : 0.28;
    }

    if (showGuards !== this.trailerGuardsShown) {
      this.trailerGuardsShown = showGuards;
      if (showGuards) {
        this.spawnLevelGuards();
        this.arena.fogGateMat.uniforms.uOpacity.value = 0.85;
      } else {
        this.clearLevelGuards();
        this.arena.fogGateMat.uniforms.uOpacity.value = 0.28;
      }
    }

    // Position the Knight hero cleanly for each cinematic composition
    if (shotKind === 'bridge_march') {
      const z = THREE.MathUtils.lerp(this.arena.corridorZMax - 8, this.arena.arenaRadius + 10, shotProgress);
      this.pPos.set(0, 0, z);
      this.pYaw = Math.PI;
      this.playerRig.root.visible = true;
    } else if (shotKind === 'courtyard_sweep') {
      this.pPos.set(0, 0, 8.2);
      this.pYaw = Math.PI;
      this.playerRig.root.visible = true;
    } else if (shotKind === 'boss_orbit' || shotKind === 'boss_low_push' || shotKind === 'dragon_reveal') {
      this.pPos.set(-2.2, 0, 2.2);
      this.pYaw = Math.atan2(this.bPos.x - this.pPos.x, this.bPos.z - this.pPos.z);
      this.playerRig.root.visible = true;
    } else if (shotKind === 'arsenal_clash') {
      const arc = (shotProgress - 0.5) * 0.9;
      this.pPos.set(Math.sin(arc) * 2.6, 0, -2.5 + Math.cos(arc) * 2.2);
      this.pYaw = Math.atan2(this.bPos.x - this.pPos.x, this.bPos.z - this.pPos.z);
      this.playerRig.root.visible = true;
    } else if (shotKind === 'inventory_showcase') {
      this.pPos.set(0, 0, 8.0);
      this.pYaw = Math.PI + Math.sin(shotProgress * Math.PI * 2) * 0.48 - 0.15;
      this.playerRig.root.visible = true;
    } else if (shotKind === 'finale_pullback') {
      this.pPos.set(0, 0, 2.8);
      this.pYaw = Math.PI;
      this.playerRig.root.visible = true;
    }
    this.playerRig.root.position.copy(this.pPos);
    this.playerRig.root.rotation.y = this.pYaw;
  }

  public triggerTrailerFx(fx: TrailerFxKind): void {
    const bx = this.bPos.x;
    const bz = this.bPos.z;
    if (fx === 'bell') {
      combatAudio.playTrailerBell(146.83);
      this.spawnBurst(bx, 2.2, bz, 22, 1.0, 0.72, 0.25, 4.2);
    } else if (fx === 'roar') {
      combatAudio.playDragonRoar();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.36);
      this.spawnBurst(bx, 2.8, bz + 1.4, 42, 1.0, 0.35, 0.16, 7.6);
      this.triggerClashFlash(bx, 2.6, bz + 1.2, 0xf43f5e, 34);
    } else if (fx === 'slam') {
      combatAudio.playBossSlam();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);
      this.shockwaveRing.visible = true;
      this.shockwaveRing.position.set(bx, 0.06, bz);
      this.shockwaveTimer = 0.48;
      this.shockwaveMaxRadius = 7.4;
      this.spawnBurst(bx, 0.35, bz, 36, 1.0, 0.62, 0.2, 6.8);
      this.triggerClashFlash(bx, 1.0, bz, this.activeBossConfig.emissiveColor, 28);
    } else if (fx === 'parry') {
      combatAudio.playParry();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
      const cx = (this.pPos.x + bx) * 0.5;
      const cz = (this.pPos.z + bz) * 0.5;
      this.spawnBurst(cx, 1.45, cz, 32, 1.0, 0.9, 0.42, 6.8);
      this.triggerClashFlash(cx, 1.5, cz, 0xffe484, 30);
    } else if (fx === 'burst') {
      this.spawnBurst(this.pPos.x, 1.4, this.pPos.z - 2.0, 20, 1.0, 0.65, 0.22, 4.4);
    }
  }

  private clearFallenDragon(): void {
    if (!this.fallenDragonRoot) return;
    this.scene.remove(this.fallenDragonRoot);
    this.fallenDragonRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
    this.fallenDragonRoot = null;
  }

  private syncMusicMode(): void {
    if (this.phase === 'exploring') {
      combatAudio.setMusicMode('exploring');
    } else if (this.phase === 'fighting') {
      combatAudio.setMusicMode(this.bPhase2 || this.bMountStage === 'rider' ? 'boss_phase2' : 'boss');
    } else {
      combatAudio.setMusicMode('menu');
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    combatAudio.unlock();
    combatAudio.setMusicEnabled(enabled);
    this.emitHud();
  }

  private spawnBoss(bossId: BossId): void {
    this.clearFallenDragon();
    if (this.bossRig) {
      this.scene.remove(this.bossRig.root);
      this.bossRig = null;
    }
    const cfg = ALL_BOSSES.find((b) => b.id === bossId) || BOSS_ROSTER[0];
    this.activeBossConfig = cfg;

    if (cfg.zoneId !== this.activeZoneId) {
      this.arena.dispose();
      this.arena = buildArenaEnvironment(this.scene, this.textures, this.isSoftwareGl, cfg.zoneId);
      this.activeZoneId = cfg.zoneId;
    }

    this.bossRig = buildBossModel(cfg, this.textures);
    this.bPos.set(0, 0, -7.5);
    this.bYaw = 0;
    this.bossRig.root.position.copy(this.bPos);
    this.bossRig.root.rotation.y = this.bYaw;
    this.scene.add(this.bossRig.root);

    this.bHp = cfg.maxHp;
    this.bMaxHp = cfg.maxHp;
    this.bPosture = 0;
    this.bMaxPosture = cfg.maxPosture;
    this.bPhase2 = false;
    this.bMountStage = cfg.id === 'drakath' ? 'dragon' : 'none';
    this.bMoveWarning = null;
    this.bAction = 'idle';
    this.bActionTimer = 0;
    this.bAttackCooldown = 1.1;
    this.dragonFireGroup.visible = false;
    this.dragonFireLight.intensity = 0;
    this.dashTelegraphMat.color.setHex(cfg.emissiveColor);
    this.shockwaveMat.color.setHex(cfg.emissiveColor);
    this.bossTrail.setColor(cfg.emissiveColor);
  }

  public startFight(bossId: BossId, gauntlet = false, directToBoss = false): void {
    if (this.playerIsZombie) {
      this.triggerCallout('Curse Unbreakable', 'Restart the whole game to return to your Knight', 'emerald');
      return;
    }
    combatAudio.unlock();
    this.isGauntlet = gauntlet;
    this.gauntletIndex = gauntlet ? BOSS_ROSTER.findIndex((b) => b.id === bossId) : 0;
    if (this.gauntletIndex < 0) this.gauntletIndex = 0;

    this.spawnBoss(bossId);
    this.elapsedTime = 0;
    this.parries = 0;
    this.dodges = 0;
    this.hitsLanded = 0;
    this.damageTaken = 0;
    this.dashTelegraph.visible = false;
    this.shockwaveRing.visible = false;

    if (gauntlet || directToBoss) {
      this.clearLevelGuards();
      this.resetPlayerForFight(false);
      this.phase = 'fighting';
      this.bAction = 'pursue';
      this.arena.fogGateMat.uniforms.uOpacity.value = 0.28;
      this.triggerCallout(this.activeBossConfig.name, this.activeBossConfig.title, 'steel');
      if (this.activeBossConfig.id === 'drakath') {
        combatAudio.playDragonRoar();
      } else if (this.activeBossConfig.id === 'santa') {
        combatAudio.playSantaSleighBell();
      } else if (this.activeBossConfig.id === 'rotmaw') {
        combatAudio.playZombieGroan();
      } else if (this.activeBossConfig.id === 'tharok') {
        combatAudio.playThunderCrack();
      } else if (this.activeBossConfig.id === 'morvath' || this.activeBossConfig.id === 'solaris') {
        combatAudio.playSoulChime();
      }
    } else {
      this.resetPlayerForFight(true);
      this.spawnLevelGuards();
      this.phase = 'exploring';
      this.bAction = 'idle';
      this.arena.fogGateMat.uniforms.uOpacity.value = 0.82;
      this.triggerCallout(
        this.activeBossConfig.zoneName,
        this.activeBossConfig.zoneId === 'dragonspire_bridge'
          ? 'March the 85m Dragon Bridge to the Fog Gate'
          : 'Walk to the Fog Gate · Defeat Guards or Hold [O] Minigun',
        'gold'
      );
    }

    this.syncMusicMode();
    this.emitHud();
  }

  public enterBossArena(): void {
    if (this.phase !== 'exploring') return;
    this.enterBossArenaInternal();
  }

  private enterBossArenaInternal(): void {
    if (this.phase !== 'exploring') return;
    combatAudio.unlock();
    combatAudio.playFogTraverse();
    this.clearLevelGuards();
    this.clearArrows();
    this.clearBullets();
    const gateZ = this.arena.arenaRadius - 0.3;
    this.pPos.set(0, 0, gateZ - 6.7);
    this.pYaw = Math.PI;
    this.pAction = 'idle';
    this.pActionTimer = 0;
    this.bAction = 'pursue';
    this.phase = 'fighting';
    this.arena.fogGateMat.uniforms.uOpacity.value = 0.28;
    this.spawnBurst(0, 1.8, gateZ - 0.5, 36, 0.85, 0.9, 1.0, 5.2);
    if (this.activeBossConfig.id === 'drakath') {
      combatAudio.playDragonRoar();
    } else if (this.activeBossConfig.id === 'santa') {
      combatAudio.playSantaSleighBell();
    } else if (this.activeBossConfig.id === 'rotmaw') {
      combatAudio.playZombieGroan();
    } else if (this.activeBossConfig.id === 'tharok') {
      combatAudio.playThunderCrack();
    } else if (this.activeBossConfig.id === 'morvath' || this.activeBossConfig.id === 'solaris') {
      combatAudio.playSoulChime();
    }
    this.triggerCallout(this.activeBossConfig.name, this.activeBossConfig.title, 'steel');
    this.syncMusicMode();
    this.emitHud();
  }

  public restAtBonfire(): void {
    if (this.phase !== 'exploring' && this.phase !== 'menu' && this.phase !== 'paused') return;
    this.pHp = this.pMaxHp;
    this.pStamina = this.pMaxStamina;
    this.flasks = this.maxFlasks;
    const bp = this.arena.bonfirePos;
    this.spawnBurst(bp.x, 0.9, bp.z, 26, 1.0, 0.65, 0.22, 3.8);
    this.triggerCallout('Bonfire Rested', 'Vitality & Flasks Restored', 'gold');
    this.emitHud();
  }

  public applyLoadout(
    stats: ComputedKnightStats,
    weaponKey: string,
    shieldKey: string,
    armorKey: string,
    bowKey = 'yew_bow'
  ): void {
    const prevMaxHp = this.pMaxHp;
    this.knightStats = stats;
    this.bowVisualKey = bowKey;
    this.pMaxHp = stats.maxHp;
    this.pMaxStamina = stats.maxStamina;
    if (this.phase === 'menu') {
      this.pHp = this.pMaxHp;
      this.pStamina = this.pMaxStamina;
    } else {
      const hpDiff = stats.maxHp - prevMaxHp;
      if (hpDiff > 0) this.pHp = Math.min(this.pMaxHp, this.pHp + hpDiff);
      else this.pHp = Math.min(this.pMaxHp, this.pHp);
      this.pStamina = Math.min(this.pMaxStamina, this.pStamina);
    }
    this.savedWeaponKey = weaponKey;
    this.savedShieldKey = shieldKey;
    this.savedArmorKey = armorKey;
    this.savedBowKey = bowKey;
    applyKnightLoadout(this.playerRig, weaponKey, shieldKey, armorKey, bowKey);
    this.emitHud();
  }

  public setInventoryInspectMode(active: boolean): void {
    this.inventoryInspectMode = active;
  }

  public useConsumableBuff(id: 'whetstone_oil' | 'ironbark_draft' | 'stamina_tonic'): boolean {
    if (this.phase !== 'fighting' && this.phase !== 'exploring') return false;
    combatAudio.unlock();
    combatAudio.playBuff();
    if (id === 'whetstone_oil') {
      this.oilBuffSec = 20;
      this.playerRig.weaponEdgeMat.emissive.setHex(0xf97316);
      this.playerRig.weaponEdgeMat.emissiveIntensity = 1.65;
      this.playerTrail.setColor(0xf97316);
      this.spawnBurst(this.pPos.x, 1.1, this.pPos.z, 22, 1.0, 0.55, 0.15, 3.6);
      this.triggerCallout('Ember Whetstone', '+22% Weapon Damage (20s)', 'gold');
    } else if (id === 'ironbark_draft') {
      this.ironbarkBuffSec = 18;
      this.spawnBurst(this.pPos.x, 1.1, this.pPos.z, 20, 0.65, 0.85, 0.45, 3.2);
      this.triggerCallout('Ironbark Elixir', '+28% Damage Resistance (18s)', 'emerald');
    } else {
      this.tonicBuffSec = 15;
      this.pStamina = Math.min(this.pMaxStamina, this.pStamina + 55);
      this.spawnBurst(this.pPos.x, 1.1, this.pPos.z, 20, 0.45, 0.85, 1.0, 3.4);
      this.triggerCallout('Quicksilver Tonic', '+55 Stamina & Rapid Recovery', 'steel');
    }
    this.emitHud();
    return true;
  }

  public activateMushroomPower(): void {
    if (this.phase !== 'fighting' && this.phase !== 'exploring') return;
    combatAudio.unlock();
    combatAudio.playBuff();
    this.mushroomHitsRemaining = 10;
    this.playerRig.weaponEdgeMat.emissive.setHex(0xf43f5e);
    this.playerRig.weaponEdgeMat.emissiveIntensity = 1.85;
    this.playerTrail.setColor(0xf43f5e);
    this.spawnBurst(this.pPos.x, 1.15, this.pPos.z, 26, 0.95, 0.25, 0.45, 4.2);
    this.spawnBurst(this.pPos.x, 1.15, this.pPos.z, 18, 0.2, 0.9, 0.78, 3.6);
    this.triggerCallout('Mushroom Power!', '10 Hits to Fell Any Boss', 'crimson');
    this.emitHud();
  }

  private clearArrows(): void {
    for (const arrow of this.arrows) {
      this.scene.remove(arrow.mesh);
      arrow.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    }
    this.arrows = [];
  }

  private clearBullets(): void {
    for (const b of this.bullets) {
      this.scene.remove(b.mesh);
      b.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    }
    this.bullets = [];
  }

  private clearLevelGuards(): void {
    for (const g of this.levelGuards) {
      this.scene.remove(g.rig.root);
      g.rig.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    }
    this.levelGuards = [];
    this.levelGuardsTotal = 0;
  }

  private spawnLevelGuards(): void {
    this.clearLevelGuards();
    const cfg = this.activeBossConfig;
    const baseHp = 150 + (cfg.levelNumber - 1) * 45;
    const specs: Array<{ x: number; z: number; elite: boolean }> =
      cfg.zoneId === 'dragonspire_bridge'
        ? [
            { x: -1.8, z: 88.0, elite: false },
            { x: 1.9, z: 77.0, elite: false },
            { x: 0, z: 65.0, elite: true },
            { x: -1.7, z: 52.0, elite: false },
            { x: 1.8, z: 40.0, elite: false },
            { x: 0, z: 28.0, elite: true },
          ]
        : [
            { x: -1.5, z: 44.5, elite: false },
            { x: 1.7, z: 35.5, elite: false },
            { x: 0, z: 26.5, elite: true },
          ];
    const isRotmawZombies = cfg.id === 'rotmaw';
    for (const s of specs) {
      const rig = isRotmawZombies
        ? buildZombieGuardModel(this.textures, s.elite)
        : buildLevelGuardModel(cfg, this.textures, s.elite);
      rig.root.position.set(s.x, 0, s.z);
      rig.root.rotation.y = 0;
      this.scene.add(rig.root);
      const maxHp = s.elite ? Math.round(baseHp * 1.6) : baseHp;
      this.levelGuards.push({
        rig,
        pos: new THREE.Vector3(s.x, 0, s.z),
        yaw: 0,
        hp: maxHp,
        maxHp,
        elite: s.elite,
        action: 'idle',
        actionTimer: 0,
        actionDuration: 0.6,
        didHit: false,
        cooldown: 0.6,
        walkCycle: 0,
        fadeTimer: 1.1,
        isZombie: isRotmawZombies,
      });
    }
    this.levelGuardsTotal = this.levelGuards.length;
  }

  private resetPlayerForFight(atBonfire = false): void {
    this.clearArrows();
    this.clearBullets();
    this.bowCooldownSec = 0;
    this.minigunCooldownSec = 0;
    this.minigunSpinSpeed = 0;
    this.fireButtonHeld = false;
    this.minigunButtonHeld = false;
    this.pPos.set(0, 0, atBonfire ? this.arena.corridorZMax - 7.5 : 8.5);
    this.pYaw = Math.PI;
    this.pMaxHp = this.knightStats.maxHp;
    this.pMaxStamina = this.knightStats.maxStamina;
    this.pHp = this.pMaxHp;
    this.pStamina = this.pMaxStamina;
    this.flasks = this.maxFlasks;
    this.oilBuffSec = 0;
    this.ironbarkBuffSec = 0;
    this.tonicBuffSec = 0;
    this.mushroomHitsRemaining = 0;
    this.playerTrail.setColor(0x93c5fd);
    this.pAction = 'idle';
    this.pActionTimer = 0;
    this.iFrameTimer = 0;
    this.guardHeld = false;
    this.pComboQueued = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.damageFlash = 0;
    this.damageNumbers = [];
    this.playerRig.bodyPivot.rotation.set(0, 0, 0);
    this.playerRig.bodyPivot.position.set(0, 0, 0);
    this.playerRig.torso.rotation.set(0, 0, 0);
  }

  public setPaused(paused: boolean): void {
    if (paused) {
      if (this.phase === 'fighting' || this.phase === 'exploring') {
        this.phaseBeforePause = this.phase;
        this.phase = 'paused';
        this.syncMusicMode();
        this.emitHud();
      }
    } else if (this.phase === 'paused') {
      this.phase = this.phaseBeforePause;
      this.syncMusicMode();
      this.emitHud();
    }
  }

  private clearCureLiquid(): void {
    this.cureLiquidDropped = false;
    this.cureLiquidPickupGrace = 0;
    this.nextAiKnightTimer = 0;
    if (this.cureLiquidMesh) {
      this.scene.remove(this.cureLiquidMesh);
      this.cureLiquidMesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      this.cureLiquidMesh = null;
    }
  }

  private disposeRotmawPlayerRig(): void {
    if (this.rotmawPlayerRig) {
      this.scene.remove(this.rotmawPlayerRig.root);
      this.rotmawPlayerRig.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      this.rotmawPlayerRig = null;
    }
  }

  public resetZombieCurse(): void {
    this.clearCureLiquid();
    this.disposeRotmawPlayerRig();
    this.zombieBites = 0;
    this.zombieBiteThreshold = 0;
    this.playerIsZombie = false;
    this.aiKnightWave = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.damageFlash = 0;
    this.damageNumbers = [];
    this.playerRig.root.visible = true;
    this.playerRig.head.visible = true;
    this.playerTrail.setColor(0x93c5fd);
    this.emitHud();
  }

  public setCameraZoom(zoom: number): void {
    this.cameraZoom = THREE.MathUtils.clamp(zoom, 0, 3.4);
    this.emitHud();
  }

  public adjustCameraZoom(delta: number): void {
    this.cameraZoom = THREE.MathUtils.clamp(this.cameraZoom + delta, 0, 3.4);
    this.emitHud();
  }

  public cycleCameraZoom(): void {
    if (this.cameraZoom <= 0.15) {
      this.cameraZoom = 1.0;
      this.triggerCallout('Third-Person Camera', 'Scroll mouse wheel to zoom', 'steel');
    } else if (this.cameraZoom < 1.8) {
      this.cameraZoom = 2.2;
      this.triggerCallout('Far Camera', 'Scroll mouse wheel to zoom', 'steel');
    } else if (this.cameraZoom < 2.9) {
      this.cameraZoom = 3.4;
      this.triggerCallout('Very Far Camera', 'Panoramic arena view', 'steel');
    } else {
      this.cameraZoom = 0.0;
      this.triggerCallout('First-Person Camera', 'Press [V] or scroll to zoom out', 'steel');
    }
    this.emitHud();
  }

  public drinkCureLiquid(): void {
    if (!this.playerIsZombie || !this.cureLiquidDropped) return;
    combatAudio.unlock();
    combatAudio.playHeal();
    combatAudio.playSoulChime();

    this.spawnBurst(this.pPos.x, 1.4, this.pPos.z, 55, 0.35, 0.95, 0.85, 8.2);
    this.triggerClashFlash(this.pPos.x, 1.4, this.pPos.z, 0x5eead4, 42);
    this.shakeIntensity = 0.28;

    this.clearCureLiquid();
    this.disposeRotmawPlayerRig();
    this.playerIsZombie = false;
    this.zombieBites = 0;
    this.zombieBiteThreshold = 0;
    this.aiKnightWave = 0;
    this.playerRig.root.visible = true;
    this.pMaxHp = this.knightStats.maxHp;
    this.pMaxStamina = this.knightStats.maxStamina;
    this.pHp = this.pMaxHp;
    this.pStamina = this.pMaxStamina;
    this.flasks = this.maxFlasks;
    this.pAction = 'idle';
    this.playerTrail.setColor(0x93c5fd);

    this.spawnBoss('rotmaw');
    this.phase = 'victory';
    this.triggerCallout(
      'CURED! You Are a Knight Again!',
      'The Cure Liquid broke Rotmaw’s curse and stopped the AI Knights',
      'emerald'
    );
    this.syncMusicMode();
    this.emitHud();
  }

  public returnToMenu(): void {
    if (this.playerIsZombie) {
      this.triggerCallout(
        'Still Turned Into Rotmaw!',
        'Drink the Cure Liquid or press Restart to return to your Knight',
        'emerald'
      );
      return;
    }
    this.clearCureLiquid();
    this.zombieBites = 0;
    this.zombieBiteThreshold = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.damageFlash = 0;
    this.damageNumbers = [];
    this.phase = 'menu';
    this.dashTelegraph.visible = false;
    this.shockwaveRing.visible = false;
    this.clearLevelGuards();
    this.clearFallenDragon();
    this.resetPlayerForFight(false);
    this.spawnBoss(this.activeBossConfig.id);
    this.syncMusicMode();
    this.emitHud();
  }

  private virtualMoveX = 0;
  private virtualMoveY = 0;

  public setKey(code: string, down: boolean): void {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public toggleLockOn(): void {
    this.lockOn = !this.lockOn;
    this.triggerCallout(this.lockOn ? 'Lock-On Engaged' : 'Free Camera', undefined, 'steel');
    this.emitHud();
  }

  public setFireHeld(held: boolean): void {
    this.fireButtonHeld = held;
  }

  public setMinigunHeld(held: boolean): void {
    this.minigunButtonHeld = held;
  }

  public triggerMinigunBurst(): void {
    if (this.phase !== 'fighting' && this.phase !== 'exploring') return;
    combatAudio.unlock();
    this.fireMinigunRound();
  }

  private isCombatActive(): boolean {
    return this.phase === 'fighting' || this.phase === 'exploring';
  }

  public triggerLightAttack(): void {
    this.performLightAttack();
  }

  private performLightAttack(): void {
    if (!this.isCombatActive()) return;
    combatAudio.unlock();
    if (!this.playerIsZombie && this.knightStats.isMinigun) {
      this.fireMinigunRound();
      return;
    }
    const cost = this.knightStats.lightStaminaCost;
    if (this.pAction === 'light1' && this.pActionTimer > this.pActionDuration * 0.45) {
      this.pComboQueued = true;
      return;
    }
    if (this.pAction !== 'idle') return;
    if (this.pStamina < cost) return;

    this.pStamina -= cost;
    this.pAction = 'light1';
    this.pActionTimer = 0;
    this.pActionDuration = 0.42 / this.knightStats.swingSpeed;
    this.pDidHitThisSwing = false;
    this.pComboQueued = false;
    this.faceCombatTarget();
    combatAudio.playSwing(false);
  }

  public triggerHeavyAttack(): void {
    if (
      this.playerIsZombie &&
      this.cureLiquidDropped &&
      this.cureLiquidPickupGrace <= 0 &&
      this.pPos.distanceTo(this.cureLiquidPos) <= 4.0
    ) {
      this.drinkCureLiquid();
      return;
    }
    this.performHeavyAttack();
  }

  private performHeavyAttack(): void {
    if (!this.isCombatActive()) return;
    combatAudio.unlock();

    // Pressing E near the Cure Liquid (after brief drop delay) drinks it cleanly
    if (
      this.playerIsZombie &&
      this.cureLiquidDropped &&
      this.cureLiquidPickupGrace <= 0 &&
      this.pPos.distanceTo(this.cureLiquidPos) <= 4.0
    ) {
      this.drinkCureLiquid();
      return;
    }

    // Pressing E near the Fog Gate traverses straight into the Boss Arena
    const gateZ = this.arena.arenaRadius - 0.3;
    if (this.phase === 'exploring' && this.pPos.z <= gateZ + 4.3) {
      this.enterBossArenaInternal();
      return;
    }

    if (this.pAction !== 'idle') return;

    const dist = this.pPos.distanceTo(this.bPos);
    if (this.phase === 'fighting' && this.bAction === 'staggered' && dist < 4.35) {
      const riposteCost = Math.round(this.knightStats.lightStaminaCost * 1.95);
      if (this.pStamina < riposteCost) return;
      this.pStamina -= riposteCost;
      this.faceCombatTarget();
      this.pAction = 'riposte';
      this.pActionTimer = 0;
      this.pActionDuration = 0.72;
      this.pDidHitThisSwing = false;
      combatAudio.playSwing(true);
      return;
    }

    if (!this.playerIsZombie && this.knightStats.isMinigun) {
      this.fireMinigunRound();
      return;
    }

    const cost = Math.round(this.knightStats.lightStaminaCost * 1.95);
    if (this.pStamina < cost) return;

    this.pStamina -= cost;
    this.faceCombatTarget();

    this.pAction = 'heavy';
    this.pActionTimer = 0;
    this.pActionDuration = 0.68 / this.knightStats.swingSpeed;
    this.pDidHitThisSwing = false;
    combatAudio.playSwing(true);
  }

  private getNearestLivingGuard(maxRange = 18): LevelGuard | null {
    let best: LevelGuard | null = null;
    let bestDist = maxRange;
    for (const g of this.levelGuards) {
      if (g.action === 'dead') continue;
      const d = this.pPos.distanceTo(g.pos);
      if (d < bestDist) {
        bestDist = d;
        best = g;
      }
    }
    return best;
  }

  private fireMinigunRound(): void {
    if (!this.isCombatActive() || this.pAction !== 'idle') return;
    if (this.minigunCooldownSec > 0) return;
    const cost = Math.max(3, Math.round(this.knightStats.lightStaminaCost * 0.75));
    if (this.pStamina < cost) return;

    this.pStamina -= cost;
    this.minigunCooldownSec = 0.14;
    this.minigunSpinSpeed = 28;
    this.faceCombatTarget();
    combatAudio.playMinigunShot();

    this.playerRig.weaponTip.getWorldPosition(_swordTipWorld);
    const startX = _swordTipWorld.x || this.pPos.x + Math.sin(this.pYaw) * 0.9;
    const startY = Math.max(0.95, _swordTipWorld.y || 1.25);
    const startZ = _swordTipWorld.z || this.pPos.z + Math.cos(this.pYaw) * 0.9;

    const dir = new THREE.Vector3();
    if (this.phase === 'fighting') {
      const targetY = 1.24 * this.activeBossConfig.scale;
      dir.set(this.bPos.x - startX, targetY - startY, this.bPos.z - startZ);
    } else {
      const guard = this.getNearestLivingGuard(26);
      if (guard) {
        dir.set(guard.pos.x - startX, 1.22 - startY, guard.pos.z - startZ);
      } else {
        dir.set(Math.sin(this.pYaw), 0, Math.cos(this.pYaw));
      }
    }
    if (dir.lengthSq() < 0.001) {
      dir.set(Math.sin(this.pYaw), 0, Math.cos(this.pYaw));
    }
    dir.x += (Math.random() - 0.5) * 0.025;
    dir.y += (Math.random() - 0.5) * 0.015;
    dir.z += (Math.random() - 0.5) * 0.025;
    dir.normalize();

    const mesh = buildBulletTracerMesh(0xfbbf24);
    mesh.position.set(startX, startY, startZ);
    mesh.lookAt(startX + dir.x, startY + dir.y, startZ + dir.z);
    this.scene.add(mesh);

    const oilMult = this.oilBuffSec > 0 ? 1.22 : 1.0;
    this.bullets.push({
      mesh,
      vel: dir.multiplyScalar(54),
      dmg: Math.round(this.knightStats.lightDmg * oilMult),
      postureDmg: this.knightStats.postureDmg,
      tenHitBoss: true,
      life: 1.1,
    });

    this.spawnBurst(startX, startY, startZ, 5, 1.0, 0.78, 0.25, 3.2);
    this.triggerClashFlash(startX, startY, startZ, 0xfbbf24, 12);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.045);
  }

  public triggerDodge(): void {
    this.performDodge();
  }

  private performDodge(forcedDir?: THREE.Vector3): void {
    if (!this.isCombatActive()) return;
    combatAudio.unlock();
    if (this.pAction !== 'idle' && this.pAction !== 'light1' && this.pAction !== 'light2') return;
    if (this.pStamina < 18) return;

    this.pStamina -= 18;
    this.pAction = 'dodge';
    this.pActionTimer = 0;
    this.pActionDuration = 0.46;
    this.iFrameTimer = this.knightStats.dodgeIFrameSec;
    this.guardHeld = false;

    if (forcedDir && forcedDir.lengthSq() > 0.01) {
      this.dodgeDir.copy(forcedDir).normalize();
    } else {
      this.computeMoveVector(_v1);
      if (_v1.lengthSq() > 0.01) {
        this.dodgeDir.copy(_v1).normalize();
      } else {
        this.dodgeDir.set(Math.sin(this.pYaw), 0, Math.cos(this.pYaw)).negate();
      }
    }
    this.pYaw = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
    combatAudio.playDodge();
    this.spawnBurst(this.pPos.x, 0.12, this.pPos.z, 12, 0.55, 0.6, 0.68, 3.0);
  }

  public setGuard(held: boolean): void {
    if (!this.isCombatActive()) {
      this.guardHeld = false;
      return;
    }
    combatAudio.unlock();
    if (held && !this.guardHeld) {
      this.guardStartTime = this.elapsedTime;
    }
    this.guardHeld = held;
  }

  public triggerParryTap(): void {
    this.performParryTap();
  }

  private performParryTap(): void {
    if (!this.isCombatActive()) return;
    combatAudio.unlock();
    this.guardHeld = true;
    this.guardStartTime = this.elapsedTime;
    window.setTimeout(() => {
      if (!this.keys.has('KeyF') && !this.keys.has('KeyQ')) {
        this.guardHeld = false;
      }
    }, Math.round(this.knightStats.parryWindowSec * 1000) + 30);
  }

  public triggerHeal(): void {
    this.performHeal();
  }

  private performHeal(): void {
    if (!this.isCombatActive()) return;
    combatAudio.unlock();
    if (this.pAction !== 'idle' || this.flasks <= 0 || this.pHp >= this.pMaxHp) return;
    this.flasks -= 1;
    this.pAction = 'heal';
    this.pActionTimer = 0;
    this.pActionDuration = 0.65;
    const healAmt = this.knightStats.healAmount;
    this.pHp = Math.min(this.pMaxHp, this.pHp + healAmt);
    combatAudio.playHeal();
    this.spawnBurst(this.pPos.x, 1.1, this.pPos.z, 20, 0.95, 0.25, 0.35, 2.8);
    this.spawnDamageNumber(this.pPos.x, 2.25, this.pPos.z, `+${healAmt}`, 'emerald', true);
    this.triggerCallout('Crimson Vial', `+${healAmt} HP`, 'emerald');
    this.emitHud();
  }

  public triggerBowShot(): void {
    if (this.playerIsZombie) return; // Rotmaw uses heavy club swings/slams, not bows
    this.performBowShot();
  }

  private performBowShot(): void {
    if (!this.isCombatActive()) return;
    combatAudio.unlock();
    if (this.pAction !== 'idle' || this.bowCooldownSec > 0) return;
    const staminaCost = 14;
    if (this.pStamina < staminaCost) return;

    this.pStamina -= staminaCost;
    this.bowCooldownSec = 0.65;
    this.faceCombatTarget();
    combatAudio.playBowShoot();

    const arrowColor =
      this.bowVisualKey === 'nyxara_bow'
        ? 0xa855f7
        : this.bowVisualKey === 'ignis_bow'
        ? 0xf97316
        : this.bowVisualKey === 'drakath_bow'
        ? 0xef4444
        : this.bowVisualKey === 'aurelius_bow'
        ? 0xfbbf24
        : this.bowVisualKey === 'santa_bow'
        ? 0x38bdf8
        : this.bowVisualKey === 'rotmaw_bow'
        ? 0x84cc16
        : this.bowVisualKey === 'morvath_bow'
        ? 0x2dd4bf
        : this.bowVisualKey === 'tharok_bow'
        ? 0x38bdf8
        : this.bowVisualKey === 'sylvara_bow'
        ? 0x34d399
        : this.bowVisualKey === 'solaris_bow'
        ? 0xfde047
        : this.bowVisualKey === 'vaelen_bow'
        ? 0xe11d48
        : this.bowVisualKey === 'seraphina_bow'
        ? 0x60a5fa
        : this.bowVisualKey === 'malakor_bow'
        ? 0xf59e0b
        : 0xe2e8f0;

    const mesh = buildArrowMesh(arrowColor);
    const startX = this.pPos.x + Math.sin(this.pYaw) * 0.55;
    const startY = 1.35;
    const startZ = this.pPos.z + Math.cos(this.pYaw) * 0.55;
    mesh.position.set(startX, startY, startZ);

    const dir = new THREE.Vector3();
    if (this.phase === 'fighting') {
      const targetY = 1.28 * this.activeBossConfig.scale;
      dir.set(this.bPos.x - startX, targetY - startY, this.bPos.z - startZ);
    } else {
      const guard = this.getNearestLivingGuard(26);
      if (guard) {
        dir.set(guard.pos.x - startX, 1.25 - startY, guard.pos.z - startZ);
      } else {
        dir.set(Math.sin(this.pYaw), 0, Math.cos(this.pYaw));
      }
    }
    if (dir.lengthSq() < 0.001) {
      dir.set(Math.sin(this.pYaw), 0, Math.cos(this.pYaw));
    }
    dir.normalize();
    mesh.lookAt(startX + dir.x, startY + dir.y, startZ + dir.z);
    this.scene.add(mesh);

    const oilMult = this.oilBuffSec > 0 ? 1.18 : 1.0;
    this.arrows.push({
      mesh,
      vel: dir.multiplyScalar(34),
      dmg: Math.round(this.knightStats.bowDmg * oilMult),
      postureDmg: this.knightStats.bowPostureDmg,
      life: 1.4,
    });

    this.spawnBurst(startX, startY, startZ, 6, 0.9, 0.85, 0.65, 2.2);
    this.emitHud();
  }

  private faceCombatTarget(): void {
    if (this.phase === 'fighting') {
      _v1.subVectors(this.bPos, this.pPos);
      if (_v1.lengthSq() > 0.001) {
        this.pYaw = Math.atan2(_v1.x, _v1.z);
      }
      return;
    }
    const guard = this.getNearestLivingGuard(16);
    if (guard) {
      _v1.subVectors(guard.pos, this.pPos);
      if (_v1.lengthSq() > 0.001) {
        this.pYaw = Math.atan2(_v1.x, _v1.z);
      }
    }
  }

  private computeMoveVector(out: THREE.Vector3): THREE.Vector3 {
    let f = this.virtualMoveY;
    let r = this.virtualMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) r += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) r -= 1;

    out.set(0, 0, 0);
    const mag = Math.hypot(r, f);
    if (mag < 0.05) return out;

    const clampedMag = Math.min(1, mag);
    f /= mag;
    r /= mag;

    this.camera.getWorldDirection(_v2);
    _v2.y = 0;
    if (_v2.lengthSq() < 0.001) _v2.set(0, 0, -1);
    _v2.normalize();
    _v3.set(-_v2.z, 0, _v2.x);

    out.addScaledVector(_v2, f).addScaledVector(_v3, r);
    if (out.lengthSq() > 0.001) out.normalize().multiplyScalar(clampedMag);
    return out;
  }

  private getComboMultiplier(): number {
    const bonusPct = Math.min(25, Math.floor(this.comboCount / 2) * 5);
    return 1 + bonusPct / 100;
  }

  private registerComboHit(): void {
    this.comboCount += 1;
    this.comboTimer = 4.0;
  }

  private breakCombo(flashIntensity: number): void {
    this.comboCount = 0;
    this.comboTimer = 0;
    this.damageFlash = Math.max(this.damageFlash, flashIntensity);
  }

  private spawnDamageNumber(
    wx: number,
    wy: number,
    wz: number,
    text: string,
    tone: DamageNumber['tone'],
    big = false
  ): void {
    if (this.trailerActive) return;
    this.camera.updateMatrixWorld();
    _v3.set(wx, wy, wz).project(this.camera);
    if (_v3.z > 1) return; // behind camera
    const scatterX = (Math.random() - 0.5) * 4.2;
    const scatterY = (Math.random() - 0.5) * 2.8;
    const xPct = THREE.MathUtils.clamp((_v3.x * 0.5 + 0.5) * 100 + scatterX, 8, 92);
    const yPct = THREE.MathUtils.clamp((-_v3.y * 0.5 + 0.5) * 100 + scatterY, 8, 92);
    this.damageNumbers.push({
      id: this.damageNumberId++,
      text,
      xPct,
      yPct,
      tone,
      big,
      life: 0.85,
    });
    if (this.damageNumbers.length > 10) {
      this.damageNumbers.shift();
    }
  }

  private triggerCallout(text: string, subtext: string | undefined, tone: CombatCallout['tone']): void {
    this.currentCallout = {
      id: this.calloutIdCounter++,
      text,
      subtext,
      tone,
    };
    this.calloutClearTimer = 1.65;
  }

  private triggerClashFlash(x: number, y: number, z: number, colorHex: number, intensity: number): void {
    this.clashLight.position.set(x, y, z);
    this.clashLight.color.setHex(colorHex);
    this.clashLightIntensity = intensity;
    this.clashLight.intensity = intensity;
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    r: number,
    g: number,
    b: number,
    speed: number
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.MAX_PARTICLES && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x + (Math.random() - 0.5) * 0.25;
        p.y = y + (Math.random() - 0.5) * 0.25;
        p.z = z + (Math.random() - 0.5) * 0.25;
        const theta = Math.random() * Math.PI * 2;
        const up = 0.2 + Math.random() * 0.9;
        const sp = speed * (0.45 + Math.random() * 0.75);
        p.vx = Math.cos(theta) * sp;
        p.vy = up * sp;
        p.vz = Math.sin(theta) * sp;
        p.life = 0;
        p.maxLife = 0.28 + Math.random() * 0.35;
        p.r = r;
        p.g = g;
        p.b = b;
        spawned++;
      }
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = Math.min(0.05, this.clock.getDelta());
    const nowTime = this.clock.elapsedTime;

    // Flicker braziers & drift courtyard night mist
    this.arena.braziers.forEach((bz) => {
      const flick = Math.sin(nowTime * 11 + bz.phase) * 2.1 + Math.cos(nowTime * 18 + bz.phase) * 1.4;
      bz.light.intensity = bz.baseIntensity + flick;
      bz.flame.scale.y = 0.9 + Math.sin(nowTime * 14 + bz.phase) * 0.2;
      if (Math.random() < 0.08) {
        this.spawnBurst(bz.flame.position.x, 2.05, bz.flame.position.z, 1, 1.0, 0.52, 0.16, 0.95);
      }
    });
    this.arena.mistPoints.rotation.y += rawDt * (this.activeZoneId === 'frost_citadel' ? 0.04 : 0.018);
    if (this.activeZoneId === 'frost_citadel' && Math.random() < 0.55) {
      this.spawnBurst(
        (Math.random() - 0.5) * 32,
        10 + Math.random() * 5,
        this.pPos.z + (Math.random() - 0.5) * 28,
        1,
        0.92,
        0.96,
        1.0,
        1.6
      );
    } else if ((this.activeZoneId === 'plague_mire' || this.activeZoneId === 'emerald_grove') && Math.random() < 0.25) {
      this.spawnBurst(
        (Math.random() - 0.5) * 28,
        1.2 + Math.random() * 4.5,
        this.pPos.z + (Math.random() - 0.5) * 24,
        1,
        this.activeZoneId === 'plague_mire' ? 0.55 : 0.25,
        this.activeZoneId === 'plague_mire' ? 0.85 : 0.92,
        this.activeZoneId === 'plague_mire' ? 0.14 : 0.55,
        1.1
      );
    } else if (this.activeZoneId === 'storm_bastion' && Math.random() < 0.2) {
      this.spawnBurst(
        (Math.random() - 0.5) * 30,
        4 + Math.random() * 7,
        this.pPos.z + (Math.random() - 0.5) * 26,
        1,
        0.45,
        0.82,
        1.0,
        2.6
      );
    }
    this.arena.fogGateMat.uniforms.uTime.value = nowTime;

    // Decay transient clash light
    if (this.clashLightIntensity > 0.05) {
      this.clashLightIntensity = THREE.MathUtils.damp(this.clashLightIntensity, 0, 22, rawDt);
      this.clashLight.intensity = this.clashLightIntensity;
    } else {
      this.clashLight.intensity = 0;
    }

    if (this.trailerActive) {
      this.animateIdleMenu(nowTime);
      // Animate heroic cape, sword glow & dragon wings dramatically during trailer shots
      if (this.bossRig) {
        this.bossRig.eyeGlowMat.emissiveIntensity = 3.2 + Math.sin(nowTime * 5) * 0.6;
        this.bossRig.weaponEdgeMat.emissiveIntensity = 1.4 + Math.sin(nowTime * 6) * 0.35;
        if (this.bossRig.isDragonRider) {
          const isTrailerDragonShot = this.trailerShotKind === 'dragon_reveal' || this.trailerShotKind === 'finale_pullback';
          const hoverY = isTrailerDragonShot
            ? 2.25 + Math.sin(nowTime * 2.4) * 0.55
            : 0;
          this.bPos.y = THREE.MathUtils.damp(this.bPos.y, hoverY, 4.5, rawDt);
          this.bossRig.root.position.y = this.bPos.y;
          const wRate = isTrailerDragonShot ? 5.6 : 3.8;
          const wAmp = isTrailerDragonShot ? 0.52 : 0.34;
          if (this.bossRig.dragonWingL) this.bossRig.dragonWingL.rotation.z = Math.sin(nowTime * wRate) * wAmp;
          if (this.bossRig.dragonWingR) this.bossRig.dragonWingR.rotation.z = -Math.sin(nowTime * wRate) * wAmp;
          if (this.bossRig.dragonJaw) {
            this.bossRig.dragonJaw.rotation.x =
              this.trailerShotKind === 'dragon_reveal' ? 0.5 : 0.2 + Math.max(0, Math.sin(nowTime * 2.8)) * 0.3;
          }
          if (this.trailerShotKind === 'dragon_reveal' && this.trailerShotProgress > 0.14 && this.trailerShotProgress < 0.88) {
            this.updateDragonFireBeam(this.bossRig, this.pPos.x + 1.2, 0.35, this.pPos.z - 0.5, nowTime);
          } else {
            this.dragonFireGroup.visible = false;
            this.dragonFireLight.intensity = 0;
          }
        } else {
          this.dragonFireGroup.visible = false;
          this.dragonFireLight.intensity = 0;
        }
      }
      if (this.trailerGuardsShown) {
        for (const g of this.levelGuards) {
          g.rig.root.position.copy(g.pos);
          g.rig.root.rotation.y = Math.sin(nowTime * 0.7 + g.pos.z) * 0.2;
          g.rig.rightArm.rotation.x = -0.35 + Math.sin(nowTime * 1.8 + g.pos.z) * 0.1;
        }
      }
    } else if (this.phase === 'fighting' || this.phase === 'exploring') {
      if (this.bowCooldownSec > 0) {
        this.bowCooldownSec = Math.max(0, this.bowCooldownSec - rawDt);
      }
      if (this.minigunCooldownSec > 0) {
        this.minigunCooldownSec = Math.max(0, this.minigunCooldownSec - rawDt);
      }
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= rawDt;
      } else {
        this.elapsedTime += rawDt;
        this.updatePlayer(rawDt);
        this.updateArrows(rawDt);
        this.updateBullets(rawDt);
        if (this.phase === 'fighting') {
          this.updateBoss(rawDt);
        } else {
          this.updateLevelGuards(rawDt);
          this.animateIdleMenu(nowTime);
        }
        this.resolveArenaBounds();
        if (this.playerIsZombie) {
          this.updateCureLiquidAndWaves(rawDt, nowTime);
        }
      }
    } else if (this.phase === 'menu') {
      this.animateIdleMenu(nowTime);
    }

    this.playerTrail.update(rawDt);
    this.bossTrail.update(rawDt);
    this.updateParticles(rawDt);
    this.updateShockwave(rawDt);
    this.updateCamera(rawDt);

    if (this.calloutClearTimer > 0) {
      this.calloutClearTimer -= rawDt;
      if (this.calloutClearTimer <= 0) {
        this.currentCallout = null;
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= rawDt;
      if (this.comboTimer <= 0) {
        this.comboTimer = 0;
        this.comboCount = 0;
      }
    }

    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - rawDt * 3.8);
    }

    if (this.damageNumbers.length > 0) {
      for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
        this.damageNumbers[i].life -= rawDt;
        if (this.damageNumbers[i].life <= 0) {
          this.damageNumbers.splice(i, 1);
        }
      }
    }

    if (!this.trailerActive) {
      this.hudSyncAccum += rawDt;
      if (this.hudSyncAccum >= 0.05) {
        this.hudSyncAccum = 0;
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);
    if (this.afterRenderHook) {
      this.afterRenderHook();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private animateIdleMenu(time: number): void {
    this.playerRig.torso.position.y = 0.95 + Math.sin(time * 1.8) * 0.015;
    this.playerRig.cloak.rotation.x = 0.14 + Math.sin(time * 2.4) * 0.05;
    if (this.bossRig) {
      if (this.bossRig.isDragonRider) {
        this.bossRig.torso.position.y = 1.35 + Math.sin(time * 1.6) * 0.04;
        if (this.bossRig.dragonWingL) this.bossRig.dragonWingL.rotation.z = Math.sin(time * 2.1) * 0.14;
        if (this.bossRig.dragonWingR) this.bossRig.dragonWingR.rotation.z = -Math.sin(time * 2.1) * 0.14;
        if (this.bossRig.dragonNeck) this.bossRig.dragonNeck.rotation.x = Math.sin(time * 1.8) * 0.08;
        if (this.bossRig.dragonJaw) this.bossRig.dragonJaw.rotation.x = 0.12 + Math.max(0, Math.sin(time * 2.2)) * 0.18;
        if (this.bossRig.dragonTail) this.bossRig.dragonTail.rotation.y = Math.sin(time * 2.3) * 0.22;
      } else {
        this.bossRig.torso.position.y = 0.98 + Math.sin(time * 1.4 + 1) * 0.02;
        this.bossRig.cloak.rotation.x = 0.16 + Math.sin(time * 2.1) * 0.06;
      }
    }
  }

  private updatePlayer(dt: number): void {
    if (this.iFrameTimer > 0) this.iFrameTimer -= dt;

    // Update active buff timers
    if (this.oilBuffSec > 0) {
      this.oilBuffSec = Math.max(0, this.oilBuffSec - dt);
      if (Math.random() < 0.28) {
        this.playerRig.weaponTip.getWorldPosition(_swordTipWorld);
        this.spawnBurst(_swordTipWorld.x, _swordTipWorld.y, _swordTipWorld.z, 1, 1.0, 0.55, 0.15, 0.9);
      }
      if (this.oilBuffSec === 0 && this.mushroomHitsRemaining <= 0) {
        this.playerRig.weaponEdgeMat.emissive.setHex(0x1e293b);
        this.playerRig.weaponEdgeMat.emissiveIntensity = 0.15;
        this.playerTrail.setColor(0x93c5fd);
      }
    }
    if (this.ironbarkBuffSec > 0) this.ironbarkBuffSec = Math.max(0, this.ironbarkBuffSec - dt);
    if (this.tonicBuffSec > 0) this.tonicBuffSec = Math.max(0, this.tonicBuffSec - dt);

    if (this.pAction === 'idle') {
      const baseRegen = this.knightStats.staminaRegenPerSec + (this.tonicBuffSec > 0 ? 18 : 0);
      const regen = this.guardHeld ? baseRegen * 0.42 : baseRegen;
      this.pStamina = Math.min(this.pMaxStamina, this.pStamina + regen * dt);
    }

    const rig = this.playerIsZombie && this.rotmawPlayerRig ? this.rotmawPlayerRig : this.playerRig;
    this.pActionTimer += dt;

    let targetBodyPitch = 0;
    let targetBodyY = 0;
    let targetTorsoYaw = 0;
    let targetRightArmX = this.knightStats.isMinigun ? -0.34 : -0.22;
    let targetRightArmZ = this.knightStats.isMinigun ? -0.04 : -0.15;
    let targetLeftArmX = this.guardHeld ? -1.18 : -0.2;
    let targetLeftArmY = this.guardHeld ? 0.88 : 0;

    const wantsMinigun =
      !this.playerIsZombie &&
      (this.minigunButtonHeld ||
        this.keys.has('KeyO') ||
        (this.knightStats.isMinigun && (this.fireButtonHeld || this.keys.has('KeyJ'))));
    if (wantsMinigun && this.pAction === 'idle') {
      this.fireMinigunRound();
    }
    if (rig.minigunBarrelsGroup && this.minigunSpinSpeed > 0.05) {
      rig.minigunBarrelsGroup.rotation.y += this.minigunSpinSpeed * dt;
      this.minigunSpinSpeed = THREE.MathUtils.damp(this.minigunSpinSpeed, 0, 5, dt);
    }

    if (this.pAction === 'idle') {
      this.computeMoveVector(_v1);
      const nearGuard = this.phase === 'exploring' ? this.getNearestLivingGuard(9.5) : null;
      if (_v1.lengthSq() > 0.01) {
        const moveSpeed = this.guardHeld ? this.knightStats.moveSpeed * 0.6 : this.knightStats.moveSpeed;
        this.pPos.addScaledVector(_v1, moveSpeed * dt);
        if (this.lockOn && (this.phase === 'fighting' || nearGuard)) {
          this.faceCombatTarget();
        } else {
          this.pYaw = dampAngle(this.pYaw, Math.atan2(_v1.x, _v1.z), 12, dt);
        }
        this.walkCycle += dt * (this.guardHeld ? 7.5 : 11.5);
        const s = Math.sin(this.walkCycle);
        rig.leftLeg.rotation.x = s * 0.52;
        rig.rightLeg.rotation.x = -s * 0.52;
        rig.leftKnee.rotation.x = Math.max(0, -s * 0.65);
        rig.rightKnee.rotation.x = Math.max(0, s * 0.65);
        targetBodyY = Math.abs(s) * 0.045;
        targetTorsoYaw = s * 0.08;

        const sign = s >= 0 ? 1 : -1;
        if (sign !== this.prevWalkStepSign) {
          this.prevWalkStepSign = sign;
          combatAudio.playFootstep(false);
          this.spawnBurst(this.pPos.x, 0.06, this.pPos.z, 2, 0.45, 0.48, 0.55, 1.1);
        }
      } else {
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
        rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0, 10, dt);
        rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0, 10, dt);
        if (this.lockOn && (this.phase === 'fighting' || nearGuard)) this.faceCombatTarget();
      }
      const isParryReady = this.guardHeld && this.elapsedTime - this.guardStartTime <= this.knightStats.parryWindowSec;
      if (rig.shieldPivot) {
        rig.shieldPivot.position.z = isParryReady ? 0.26 : 0.13;
      }
    } else if (this.pAction === 'light1' || this.pAction === 'light2') {
      const t = this.pActionTimer / this.pActionDuration;
      const dir = this.pAction === 'light1' ? 1 : -1;
      const oilMult = this.oilBuffSec > 0 ? 1.22 : 1.0;
      if (t < 0.32) {
        targetRightArmX = -1.65;
        targetRightArmZ = -0.9 * dir;
        targetTorsoYaw = -0.38 * dir;
      } else if (t < 0.68) {
        targetRightArmX = 0.55;
        targetRightArmZ = 1.05 * dir;
        targetTorsoYaw = 0.45 * dir;
        this.pPos.x += Math.sin(this.pYaw) * 3.8 * dt;
        this.pPos.z += Math.cos(this.pYaw) * 3.8 * dt;
        rig.weaponBase.getWorldPosition(_swordBaseWorld);
        rig.weaponTip.getWorldPosition(_swordTipWorld);
        this.playerTrail.emit(_swordBaseWorld, _swordTipWorld);
        if (!this.pDidHitThisSwing) {
          this.checkPlayerHitBoss(
            Math.round(this.knightStats.lightDmg * oilMult),
            this.knightStats.postureDmg,
            this.knightStats.reach,
            false
          );
        }
      } else {
        targetRightArmX = 0.2;
      }
      if (this.pActionTimer >= this.pActionDuration) {
        const cost = this.knightStats.lightStaminaCost;
        if (this.pAction === 'light1' && this.pComboQueued && this.pStamina >= cost) {
          this.pStamina -= cost;
          this.pAction = 'light2';
          this.pActionTimer = 0;
          this.pActionDuration = 0.44 / this.knightStats.swingSpeed;
          this.pDidHitThisSwing = false;
          this.pComboQueued = false;
          this.faceCombatTarget();
          combatAudio.playSwing(false);
        } else {
          this.pAction = 'idle';
        }
      }
    } else if (this.pAction === 'heavy') {
      const t = this.pActionTimer / this.pActionDuration;
      const oilMult = this.oilBuffSec > 0 ? 1.22 : 1.0;
      if (t < 0.42) {
        targetRightArmX = -2.25;
        targetBodyPitch = -0.15;
        targetTorsoYaw = -0.45;
      } else if (t < 0.72) {
        targetRightArmX = 0.75;
        targetBodyPitch = 0.28;
        targetTorsoYaw = 0.52;
        this.pPos.x += Math.sin(this.pYaw) * 6.5 * dt;
        this.pPos.z += Math.cos(this.pYaw) * 6.5 * dt;
        rig.weaponBase.getWorldPosition(_swordBaseWorld);
        rig.weaponTip.getWorldPosition(_swordTipWorld);
        this.playerTrail.emit(_swordBaseWorld, _swordTipWorld);
        if (!this.pDidHitThisSwing) {
          this.checkPlayerHitBoss(
            Math.round(this.knightStats.heavyDmg * oilMult),
            Math.round(this.knightStats.postureDmg * 2.1),
            this.knightStats.reach + 0.3,
            true
          );
        }
      }
      if (this.pActionTimer >= this.pActionDuration) {
        this.pAction = 'idle';
      }
    } else if (this.pAction === 'riposte') {
      const t = this.pActionTimer / this.pActionDuration;
      const oilMult = this.oilBuffSec > 0 ? 1.22 : 1.0;
      if (t < 0.35) {
        targetRightArmX = -2.4;
        targetBodyPitch = -0.22;
        targetTorsoYaw = -0.5;
      } else if (t < 0.65) {
        targetRightArmX = 0.85;
        targetBodyPitch = 0.38;
        targetTorsoYaw = 0.55;
        this.pPos.x += Math.sin(this.pYaw) * 9.0 * dt;
        this.pPos.z += Math.cos(this.pYaw) * 9.0 * dt;
        rig.weaponBase.getWorldPosition(_swordBaseWorld);
        rig.weaponTip.getWorldPosition(_swordTipWorld);
        this.playerTrail.emit(_swordBaseWorld, _swordTipWorld);
        if (!this.pDidHitThisSwing) {
          this.checkPlayerHitBoss(
            Math.round((250 + this.knightStats.riposteBonus) * oilMult),
            0,
            4.35,
            true,
            true
          );
        }
      }
      if (this.pActionTimer >= this.pActionDuration) {
        this.pAction = 'idle';
      }
    } else if (this.pAction === 'dodge') {
      const t = this.pActionTimer / this.pActionDuration;
      const rollSpeed = t < 0.78 ? 13.5 : 5.5;
      this.pPos.addScaledVector(this.dodgeDir, rollSpeed * dt);
      targetBodyPitch = t * Math.PI * 2;
      targetBodyY = Math.sin(t * Math.PI) * 0.22;
      if (this.pActionTimer >= this.pActionDuration) {
        this.pAction = 'idle';
        rig.bodyPivot.rotation.x = 0;
      }
    } else if (this.pAction === 'heal') {
      targetLeftArmX = -1.6;
      if (this.pActionTimer >= this.pActionDuration) {
        this.pAction = 'idle';
      }
    } else if (this.pAction === 'hitstun') {
      targetBodyPitch = -0.32;
      if (this.pActionTimer >= this.pActionDuration) {
        this.pAction = 'idle';
      }
    } else if (this.pAction === 'dead') {
      targetBodyPitch = -Math.PI / 2;
      targetBodyY = -0.7;
    }

    rig.root.position.copy(this.pPos);
    rig.root.rotation.y = this.pYaw;
    if (this.pAction === 'dodge') {
      rig.bodyPivot.rotation.x = targetBodyPitch;
      rig.bodyPivot.position.y = targetBodyY;
    } else {
      rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, targetBodyPitch, 14, dt);
      rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, targetBodyY, 14, dt);
    }
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, targetTorsoYaw, 18, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targetRightArmX, 18, dt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetRightArmZ, 18, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, targetLeftArmX, 16, dt);
    rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, targetLeftArmY, 16, dt);
    rig.cloak.rotation.x = 0.15 + Math.sin(this.elapsedTime * 4) * 0.06 + (this.pAction === 'dodge' ? 0.45 : 0);
  }

  private checkPlayerHitBoss(
    damage: number,
    postureDamage: number,
    range: number,
    heavy: boolean,
    isRiposte = false
  ): void {
    if (this.phase === 'exploring') {
      for (const g of this.levelGuards) {
        if (g.action === 'dead') continue;
        if (this.pPos.distanceTo(g.pos) <= range) {
          this.pDidHitThisSwing = true;
          this.hitsLanded += 1;
          this.damageLevelGuard(g, damage, heavy);
          break;
        }
      }
      return;
    }

    const dist = this.pPos.distanceTo(this.bPos);
    if (dist > range) return;

    this.pDidHitThisSwing = true;
    this.hitsLanded += 1;
    this.registerComboHit();
    const comboMult = this.getComboMultiplier();

    let finalDamage = Math.round(damage * comboMult);
    let finalPostureDamage = postureDamage;
    const usedMushroom = this.mushroomHitsRemaining > 0;
    if (usedMushroom) {
      this.mushroomHitsRemaining -= 1;
      const tenthBossHp = Math.ceil(this.bMaxHp / 10);
      finalDamage = Math.max(finalDamage, tenthBossHp);
      finalPostureDamage = Math.max(postureDamage, Math.ceil(this.bMaxPosture * 0.25));
      if (this.mushroomHitsRemaining === 0 && this.oilBuffSec <= 0) {
        this.playerRig.weaponEdgeMat.emissive.setHex(0x1e293b);
        this.playerRig.weaponEdgeMat.emissiveIntensity = 0.15;
        this.playerTrail.setColor(0x93c5fd);
      }
    }

    this.bHp = Math.max(0, this.bHp - finalDamage);
    if (this.bAction !== 'staggered') {
      this.bPosture = Math.min(this.bMaxPosture, this.bPosture + finalPostureDamage);
    }

    const activeRig = this.playerIsZombie && this.rotmawPlayerRig ? this.rotmawPlayerRig : this.playerRig;
    activeRig.weaponTip.getWorldPosition(_swordTipWorld);
    const hx = _swordTipWorld.x;
    const hy = Math.max(0.85, _swordTipWorld.y);
    const hz = _swordTipWorld.z;
    const isBigHit = isRiposte || usedMushroom || heavy;
    this.spawnDamageNumber(
      hx,
      hy + 0.35,
      hz,
      isBigHit ? `${finalDamage}!` : `${finalDamage}`,
      isBigHit ? 'gold' : 'steel',
      isBigHit
    );

    if (usedMushroom) {
      this.spawnBurst(hx, hy, hz, 24, 0.95, 0.22, 0.45, 6.8);
      this.spawnBurst(hx, hy, hz, 16, 0.2, 0.92, 0.78, 5.8);
      this.triggerClashFlash(hx, hy, hz, 0xf43f5e, 26);
    } else {
      this.spawnBurst(
        hx,
        hy,
        hz,
        isRiposte ? 36 : heavy ? 22 : 14,
        1.0,
        isRiposte ? 0.85 : 0.68,
        isRiposte ? 0.3 : 0.25,
        isRiposte ? 7.8 : 5.2
      );
      this.triggerClashFlash(hx, hy, hz, isRiposte ? 0xffd266 : 0xff9b40, isRiposte ? 32 : 18);
    }

    combatAudio.playHit(heavy || isRiposte || usedMushroom);
    this.shakeIntensity = Math.max(this.shakeIntensity, isRiposte ? 0.38 : usedMushroom ? 0.24 : heavy ? 0.2 : 0.08);
    if (isRiposte) {
      this.hitstopTimer = 0.12;
      this.triggerCallout('Riposte!', `${finalDamage} Critical Damage`, 'gold');
      this.bPosture = 0;
      this.bAction = 'swingRecover';
      this.bActionTimer = 0;
      this.bActionDuration = 0.45;
    } else if (usedMushroom && this.bHp > 0) {
      this.triggerCallout(
        `Spore Strike! (${10 - this.mushroomHitsRemaining}/10)`,
        `${finalDamage} Damage`,
        'crimson'
      );
    }

    if (!this.bPhase2 && this.bHp > 0 && this.bHp <= this.bMaxHp * 0.55 && this.bMountStage !== 'dragon') {
      this.bPhase2 = true;
      if (this.bossRig) {
        this.bossRig.weaponEdgeMat.emissiveIntensity = 1.65;
        this.bossRig.eyeGlowMat.emissiveIntensity = 3.5;
      }
      this.spawnBurst(this.bPos.x, 1.5, this.bPos.z, 38, 1.0, 0.42, 0.18, 7.2);
      this.triggerClashFlash(this.bPos.x, 1.6, this.bPos.z, this.activeBossConfig.emissiveColor, 26);
      this.triggerCallout(`${this.activeBossConfig.name} Enraged`, 'Phase II Unleashed', 'crimson');
      combatAudio.playBossSlam();
      this.syncMusicMode();
    }

    if (this.bHp > 0 && this.bPosture >= this.bMaxPosture && this.bAction !== 'staggered') {
      this.bPosture = this.bMaxPosture;
      this.bAction = 'staggered';
      this.bActionTimer = 0;
      this.bActionDuration = 2.9;
      this.dashTelegraph.visible = false;
      this.bMoveWarning = 'Staggered — Heavy Attack for Riposte!';
      combatAudio.playStagger();
      this.triggerCallout('Stance Broken!', 'Strike with Heavy [K] for Riposte', 'gold');
    }

    if (this.bHp <= 0) {
      if (this.activeBossConfig.id === 'drakath' && this.bMountStage === 'dragon') {
        this.transitionDragonToRider();
      } else {
        this.handleBossDeath();
      }
    }
  }

  private damageLevelGuard(g: LevelGuard, damage: number, heavy: boolean): void {
    this.registerComboHit();
    const usedMushroom = this.mushroomHitsRemaining > 0;
    if (usedMushroom) {
      this.mushroomHitsRemaining -= 1;
    }
    const finalDmg = usedMushroom ? g.maxHp : Math.round(damage * this.getComboMultiplier());
    g.hp = Math.max(0, g.hp - finalDmg);
    combatAudio.playHit(heavy || usedMushroom);
    this.spawnBurst(g.pos.x, 1.2, g.pos.z, 18, 1.0, 0.72, 0.25, 5.2);
    this.triggerClashFlash(g.pos.x, 1.2, g.pos.z, 0xfbbf24, 18);
    this.spawnDamageNumber(
      g.pos.x,
      1.5,
      g.pos.z,
      heavy || usedMushroom ? `${finalDmg}!` : `${finalDmg}`,
      heavy || usedMushroom ? 'gold' : 'steel',
      heavy || usedMushroom
    );
    if (g.hp <= 0) {
      g.action = 'dead';
      g.fadeTimer = 1.1;
      combatAudio.playStagger();
      const souls = g.elite ? 95 : 45;
      const silver = g.elite ? 55 : 25;
      this.spawnBurst(g.pos.x, 1.1, g.pos.z, 28, 1.0, 0.65, 0.2, 6.2);
      this.triggerCallout(
        g.isZombie
          ? g.elite
            ? 'Plague Brute Felled!'
            : 'Zombie Felled!'
          : g.elite
          ? 'Sentinel Felled!'
          : 'Hollow Felled!',
        `+${souls} Souls · +${silver} Silver`,
        g.isZombie ? 'emerald' : 'gold'
      );
      this.callbacks.onEnemyDefeated?.(souls, silver, g.elite);
      this.emitHud();
    } else if (g.action === 'idle') {
      g.action = 'pursue';
    }
  }

  private updateLevelGuards(dt: number): void {
    for (const g of this.levelGuards) {
      const rig = g.rig;
      if (g.action === 'dead') {
        g.fadeTimer = Math.max(0, g.fadeTimer - dt);
        rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, -Math.PI / 2, 10, dt);
        rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, -0.75, 10, dt);
        rig.root.visible = g.fadeTimer > 0.05;
        continue;
      }

      if (g.cooldown > 0) g.cooldown -= dt;
      g.actionTimer += dt;

      _v1.subVectors(this.pPos, g.pos);
      const dist = _v1.length();
      const angleToPlayer = Math.atan2(_v1.x, _v1.z);

      let targetArmX = -0.2;
      let targetArmZ = -0.15;
      let targetPitch = 0;

      if (g.isZombie) {
        targetArmX = -1.25 + Math.sin(g.walkCycle * 1.4) * 0.14;
        targetArmZ = -0.1;
        targetPitch = 0.24;
      }

      if (g.action === 'idle') {
        if (dist < 10.5) {
          g.action = 'pursue';
        }
      } else if (g.action === 'pursue') {
        g.yaw = dampAngle(g.yaw, angleToPlayer, 7, dt);
        if (dist > (g.isZombie ? 1.95 : 2.25)) {
          _v1.normalize();
          const spd = g.isZombie ? (g.elite ? 3.5 : 3.25) : g.elite ? 3.4 : 3.7;
          g.pos.addScaledVector(_v1, spd * dt);
          g.walkCycle += dt * (g.isZombie ? 6.8 : 8.5);
          const s = Math.sin(g.walkCycle);
          rig.leftLeg.rotation.x = s * 0.45;
          rig.rightLeg.rotation.x = -s * 0.45;
          if (g.isZombie) {
            rig.leftArm.rotation.x = -1.28 + s * 0.24;
            rig.rightArm.rotation.x = -1.28 - s * 0.24;
          }
        } else {
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
          if (g.cooldown <= 0) {
            g.action = 'windup';
            g.actionTimer = 0;
            g.actionDuration = g.isZombie ? (g.elite ? 0.5 : 0.56) : g.elite ? 0.56 : 0.62;
            g.didHit = false;
          }
        }
      } else if (g.action === 'windup') {
        g.yaw = dampAngle(g.yaw, angleToPlayer, 6, dt);
        if (g.isZombie) {
          targetArmX = -1.85;
          targetArmZ = -0.35;
          targetPitch = -0.25;
        } else {
          targetArmX = -2.1;
          targetPitch = -0.15;
        }
        if (g.actionTimer >= g.actionDuration) {
          g.action = 'execute';
          g.actionTimer = 0;
          g.actionDuration = g.isZombie ? 0.26 : 0.24;
          if (g.isZombie) {
            combatAudio.playZombieGroan();
          } else {
            combatAudio.playSwing(g.elite);
          }
        }
      } else if (g.action === 'execute') {
        if (g.isZombie) {
          targetArmX = -0.7;
          targetArmZ = 0.22;
          targetPitch = 0.62; // forward biting lunge
        } else {
          targetArmX = 0.78;
          targetArmZ = 0.85;
          targetPitch = 0.24;
        }
        if (!g.didHit && dist <= (g.isZombie ? 2.4 : g.elite ? 2.95 : 2.55)) {
          g.didHit = true;
          const baseDmg = g.elite ? 30 : this.activeBossConfig.levelNumber >= 4 ? 20 : 15;
          this.checkGuardHitPlayer(g, baseDmg);
        }
        if (g.actionTimer >= g.actionDuration) {
          g.action = 'recover';
          g.actionTimer = 0;
          g.actionDuration = g.isZombie ? 0.72 : 0.65;
        }
      } else if (g.action === 'recover') {
        if (g.actionTimer >= g.actionDuration) {
          g.action = 'pursue';
          g.cooldown = g.isZombie ? 0.68 : g.elite ? 0.75 : 0.95;
        }
      }

      rig.root.position.copy(g.pos);
      rig.root.rotation.y = g.yaw;
      rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, targetPitch, 12, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targetArmX, 14, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetArmZ, 14, dt);
      if (g.isZombie && g.action !== 'pursue') {
        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, targetArmX, 14, dt);
      }
    }
  }

  private checkGuardHitPlayer(g: LevelGuard, damage: number): void {
    const dist = this.pPos.distanceTo(g.pos);
    const maxRange = g.elite ? 3.05 : 2.65;
    if (dist > maxRange) return;

    if (this.iFrameTimer > 0) {
      this.dodges += 1;
      this.pStamina = Math.min(this.pMaxStamina, this.pStamina + 12);
      this.triggerCallout('Perfect Dodge!', '+12 Stamina', 'steel');
      return;
    }

    if (this.guardHeld) {
      const parryElapsed = this.elapsedTime - this.guardStartTime;
      if (parryElapsed <= this.knightStats.parryWindowSec) {
        this.parries += 1;
        this.hitstopTimer = 0.08;
        this.shakeIntensity = 0.2;
        combatAudio.playParry();
        const cx = (this.pPos.x + g.pos.x) * 0.5;
        const cz = (this.pPos.z + g.pos.z) * 0.5;
        this.spawnBurst(cx, 1.25, cz, 24, 1.0, 0.92, 0.45, 6.2);
        this.triggerClashFlash(cx, 1.25, cz, 0xffe484, 24);
        g.action = 'recover';
        g.actionTimer = 0;
        g.actionDuration = 1.25;
        g.cooldown = 1.2;
        this.triggerCallout('PARRIED!', g.elite ? 'Knight Guard Broken' : 'Hollow Staggered', 'gold');
        return;
      }

      if (this.pStamina >= 12) {
        this.pStamina -= 12;
        const totalResist = Math.min(0.85, this.knightStats.blockMitigation + (this.ironbarkBuffSec > 0 ? 0.08 : 0));
        const chip = g.isZombie ? 1 : Math.max(3, Math.round(damage * (1 - totalResist)));
        this.pHp = Math.max(0, this.pHp - chip);
        this.damageTaken += chip;
        this.spawnDamageNumber(this.pPos.x, 1.85, this.pPos.z, `-${chip}`, 'steel');
        combatAudio.playBlock();
        this.spawnBurst(this.pPos.x, 1.2, this.pPos.z, 12, 0.85, 0.9, 1.0, 3.8);
        this.triggerClashFlash(this.pPos.x, 1.25, this.pPos.z, 0x93c5fd, 14);
        this.shakeIntensity = 0.12;
        if (g.isZombie) {
          this.triggerCallout('Bite Blocked!', 'No infection spread', 'steel');
        }
        if (this.pHp <= 0) this.handlePlayerDeath();
        return;
      }
    }

    // Zombie bite before Rotmaw: light bite nick + infection bite counter (10% chance for 5 bites, else 10 or 20)
    if (g.isZombie) {
      const biteDmg = g.elite ? 3 : 2;
      if (!this.playerIsZombie) {
        this.pHp = Math.max(1, this.pHp - biteDmg);
        this.damageTaken += biteDmg;
        this.breakCombo(0.85);
        this.spawnDamageNumber(this.pPos.x, 1.9, this.pPos.z, `-${biteDmg}`, 'lime');
      }
      this.pAction = 'hitstun';
      this.pActionTimer = 0;
      this.pActionDuration = 0.2;
      this.shakeIntensity = 0.18;
      combatAudio.playZombieGroan();
      this.spawnBurst(this.pPos.x, 1.15, this.pPos.z, 18, 0.52, 0.82, 0.15, 4.2);
      this.triggerClashFlash(this.pPos.x, 1.15, this.pPos.z, 0x84cc16, 14);

      if (!this.playerIsZombie) {
        if (this.zombieBiteThreshold === 0) {
          const r = Math.random();
          this.zombieBiteThreshold = r < 0.10 ? 5 : r < 0.55 ? 10 : 20;
        }
        this.zombieBites += 1;
        if (this.zombieBites >= this.zombieBiteThreshold) {
          this.triggerZombieTakeover();
        } else {
          this.triggerCallout(
            `ZOMBIE BITE! (${this.zombieBites})`,
            `-${biteDmg} HP · Infection spreading...`,
            'emerald'
          );
        }
      }
      this.emitHud();
      return;
    }

    // Direct hit from pre-boss enemy (Hollow: 15-20 HP, Elite Knight: 30 HP base)
    const ironbarkCut = this.ironbarkBuffSec > 0 ? 0.28 : 0;
    const finalDamage = Math.max(g.elite ? 18 : 10, Math.round(damage * (1 - ironbarkCut)));
    this.pHp = Math.max(0, this.pHp - finalDamage);
    this.damageTaken += finalDamage;
    this.breakCombo(1.0);
    this.spawnDamageNumber(this.pPos.x, 1.9, this.pPos.z, `-${finalDamage}`, 'crimson', finalDamage >= 25);
    this.pAction = 'hitstun';
    this.pActionTimer = 0;
    this.pActionDuration = 0.26;
    this.shakeIntensity = g.elite ? 0.26 : 0.18;
    combatAudio.playHit(g.elite);
    this.spawnBurst(this.pPos.x, 1.15, this.pPos.z, 16, 0.95, 0.18, 0.18, 4.4);
    this.triggerClashFlash(this.pPos.x, 1.15, this.pPos.z, 0xf43f5e, 14);
    this.triggerCallout(
      g.elite ? `Knight Strike! -${finalDamage} HP` : `Guard Hit! -${finalDamage} HP`,
      undefined,
      'crimson'
    );

    if (this.pHp <= 0) {
      this.handlePlayerDeath();
    }
  }

  private updateArrows(dt: number): void {
    if (this.arrows.length === 0) return;
    const hitRadius = 1.35 * this.activeBossConfig.scale;
    const bossCenterY = this.bPos.y + 1.25 * this.activeBossConfig.scale;

    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const arrow = this.arrows[i];
      arrow.life -= dt;
      arrow.mesh.position.addScaledVector(arrow.vel, dt);

      const ax = arrow.mesh.position.x;
      const ay = arrow.mesh.position.y;
      const az = arrow.mesh.position.z;

      if (this.phase === 'exploring') {
        let hitGuard: LevelGuard | null = null;
        for (const g of this.levelGuards) {
          if (g.action === 'dead') continue;
          if (Math.hypot(ax - g.pos.x, ay - 1.2, az - g.pos.z) <= (g.elite ? 1.3 : 1.1)) {
            hitGuard = g;
            break;
          }
        }
        const outOfCorridor = Math.abs(ax) > this.arena.corridorHalfWidth + 1 || az < 18 || az > this.arena.corridorZMax + 2;
        if (hitGuard) {
          this.hitsLanded += 1;
          this.damageLevelGuard(hitGuard, arrow.dmg, false);
          this.scene.remove(arrow.mesh);
          arrow.mesh.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.geometry.dispose();
              if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
              else m.material.dispose();
            }
          });
          this.arrows.splice(i, 1);
        } else if (arrow.life <= 0 || outOfCorridor || ay < 0.05) {
          this.scene.remove(arrow.mesh);
          arrow.mesh.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.geometry.dispose();
              if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
              else m.material.dispose();
            }
          });
          this.arrows.splice(i, 1);
        }
        continue;
      }

      const d = Math.hypot(ax - this.bPos.x, ay - bossCenterY, az - this.bPos.z);
      const outOfBounds = Math.hypot(ax, az) > this.arena.arenaRadius;

      if (d <= hitRadius && this.bAction !== 'dead') {
        this.hitsLanded += 1;
        this.registerComboHit();
        let finalDamage = Math.round(arrow.dmg * this.getComboMultiplier());
        let finalPosture = arrow.postureDmg;
        const usedMushroom = this.mushroomHitsRemaining > 0;
        if (usedMushroom) {
          this.mushroomHitsRemaining -= 1;
          const tenthBossHp = Math.ceil(this.bMaxHp / 10);
          finalDamage = Math.max(finalDamage, tenthBossHp);
          finalPosture = Math.max(arrow.postureDmg, Math.ceil(this.bMaxPosture * 0.2));
          if (this.mushroomHitsRemaining === 0 && this.oilBuffSec <= 0) {
            this.playerRig.weaponEdgeMat.emissive.setHex(0x1e293b);
            this.playerRig.weaponEdgeMat.emissiveIntensity = 0.15;
            this.playerTrail.setColor(0x93c5fd);
          }
        }

        this.bHp = Math.max(0, this.bHp - finalDamage);
        if (this.bAction !== 'staggered') {
          this.bPosture = Math.min(this.bMaxPosture, this.bPosture + finalPosture);
        }

        combatAudio.playHit(usedMushroom);
        this.spawnBurst(ax, ay, az, usedMushroom ? 22 : 12, 1.0, usedMushroom ? 0.35 : 0.72, 0.25, 4.8);
        this.triggerClashFlash(ax, ay, az, usedMushroom ? 0xf43f5e : 0xffb347, usedMushroom ? 24 : 14);
        this.spawnDamageNumber(
          ax,
          ay + 0.3,
          az,
          usedMushroom ? `${finalDamage}!` : `${finalDamage}`,
          usedMushroom ? 'gold' : 'steel',
          usedMushroom
        );

        if (usedMushroom && this.bHp > 0) {
          this.triggerCallout(
            `Spore Arrow! (${10 - this.mushroomHitsRemaining}/10)`,
            `${finalDamage} Damage`,
            'crimson'
          );
        }

        if (!this.bPhase2 && this.bHp > 0 && this.bHp <= this.bMaxHp * 0.55 && this.bMountStage !== 'dragon') {
          this.bPhase2 = true;
          if (this.bossRig) {
            this.bossRig.weaponEdgeMat.emissiveIntensity = 1.65;
            this.bossRig.eyeGlowMat.emissiveIntensity = 3.5;
          }
          this.spawnBurst(this.bPos.x, 1.5, this.bPos.z, 38, 1.0, 0.42, 0.18, 7.2);
          this.triggerClashFlash(this.bPos.x, 1.6, this.bPos.z, this.activeBossConfig.emissiveColor, 26);
          this.triggerCallout(`${this.activeBossConfig.name} Enraged`, 'Phase II Unleashed', 'crimson');
          combatAudio.playBossSlam();
          this.syncMusicMode();
        }

        if (this.bHp > 0 && this.bPosture >= this.bMaxPosture && this.bAction !== 'staggered') {
          this.bPosture = this.bMaxPosture;
          this.bAction = 'staggered';
          this.bActionTimer = 0;
          this.bActionDuration = 2.9;
          this.dashTelegraph.visible = false;
          this.bMoveWarning = 'Staggered — Heavy Attack for Riposte!';
          combatAudio.playStagger();
          this.triggerCallout('Stance Broken!', 'Strike with Heavy [K] for Riposte', 'gold');
        }

        if (this.bHp <= 0) {
          if (this.activeBossConfig.id === 'drakath' && this.bMountStage === 'dragon') {
            this.transitionDragonToRider();
          } else {
            this.handleBossDeath();
          }
        }

        this.scene.remove(arrow.mesh);
        arrow.mesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry.dispose();
            if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
            else m.material.dispose();
          }
        });
        this.arrows.splice(i, 1);
      } else if (arrow.life <= 0 || outOfBounds || ay < 0.05) {
        this.scene.remove(arrow.mesh);
        arrow.mesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry.dispose();
            if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
            else m.material.dispose();
          }
        });
        this.arrows.splice(i, 1);
      }
    }
  }

  private updateBullets(dt: number): void {
    if (this.bullets.length === 0) return;
    const hitRadius = 1.45 * this.activeBossConfig.scale;
    const bossCenterY = this.bPos.y + 1.24 * this.activeBossConfig.scale;

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.mesh.position.addScaledVector(b.vel, dt);

      const bx = b.mesh.position.x;
      const by = b.mesh.position.y;
      const bz = b.mesh.position.z;

      if (this.phase === 'exploring') {
        let hitGuard: LevelGuard | null = null;
        for (const g of this.levelGuards) {
          if (g.action === 'dead') continue;
          if (Math.hypot(bx - g.pos.x, by - 1.2, bz - g.pos.z) <= (g.elite ? 1.4 : 1.15)) {
            hitGuard = g;
            break;
          }
        }
        const outOfCorridor = Math.abs(bx) > this.arena.corridorHalfWidth + 1 || bz < 18 || bz > this.arena.corridorZMax + 2;
        if (hitGuard) {
          this.hitsLanded += 1;
          this.damageLevelGuard(hitGuard, b.dmg, false);
          this.scene.remove(b.mesh);
          b.mesh.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.geometry.dispose();
              if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
              else m.material.dispose();
            }
          });
          this.bullets.splice(i, 1);
        } else if (b.life <= 0 || outOfCorridor || by < 0.05) {
          this.scene.remove(b.mesh);
          b.mesh.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.geometry.dispose();
              if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
              else m.material.dispose();
            }
          });
          this.bullets.splice(i, 1);
        }
        continue;
      }

      const d = Math.hypot(bx - this.bPos.x, by - bossCenterY, bz - this.bPos.z);
      const outOfBounds = Math.hypot(bx, bz) > this.arena.arenaRadius;

      if (d <= hitRadius && this.bAction !== 'dead') {
        this.hitsLanded += 1;
        this.registerComboHit();
        let finalDamage = Math.round(b.dmg * this.getComboMultiplier());
        let finalPosture = b.postureDmg;
        const usedMushroom = this.mushroomHitsRemaining > 0;
        if (usedMushroom) {
          this.mushroomHitsRemaining -= 1;
        }
        if (b.tenHitBoss || usedMushroom) {
          const tenthBossHp = Math.ceil(this.bMaxHp / 10);
          finalDamage = Math.max(finalDamage, tenthBossHp);
          finalPosture = Math.max(b.postureDmg, Math.ceil(this.bMaxPosture * 0.16));
        }

        this.bHp = Math.max(0, this.bHp - finalDamage);
        if (this.bAction !== 'staggered') {
          this.bPosture = Math.min(this.bMaxPosture, this.bPosture + finalPosture);
        }

        combatAudio.playHit(false);
        this.spawnBurst(bx, by, bz, 14, 1.0, 0.72, 0.22, 5.2);
        this.triggerClashFlash(bx, by, bz, 0xfbbf24, 18);
        this.spawnDamageNumber(
          bx,
          by + 0.3,
          bz,
          b.tenHitBoss || usedMushroom ? `${finalDamage}!` : `${finalDamage}`,
          b.tenHitBoss || usedMushroom ? 'gold' : 'steel',
          b.tenHitBoss || usedMushroom
        );

        if (!this.bPhase2 && this.bHp > 0 && this.bHp <= this.bMaxHp * 0.55 && this.bMountStage !== 'dragon') {
          this.bPhase2 = true;
          if (this.bossRig) {
            this.bossRig.weaponEdgeMat.emissiveIntensity = 1.65;
            this.bossRig.eyeGlowMat.emissiveIntensity = 3.5;
          }
          this.spawnBurst(this.bPos.x, 1.5, this.bPos.z, 38, 1.0, 0.42, 0.18, 7.2);
          this.triggerClashFlash(this.bPos.x, 1.6, this.bPos.z, this.activeBossConfig.emissiveColor, 26);
          this.triggerCallout(`${this.activeBossConfig.name} Enraged`, 'Phase II Unleashed', 'crimson');
          combatAudio.playBossSlam();
          this.syncMusicMode();
        }

        if (this.bHp > 0 && this.bPosture >= this.bMaxPosture && this.bAction !== 'staggered') {
          this.bPosture = this.bMaxPosture;
          this.bAction = 'staggered';
          this.bActionTimer = 0;
          this.bActionDuration = 2.9;
          this.dashTelegraph.visible = false;
          this.bMoveWarning = 'Staggered — Heavy Attack for Riposte!';
          combatAudio.playStagger();
          this.triggerCallout('Stance Broken!', 'Strike with Heavy [K] for Riposte', 'gold');
        }

        if (this.bHp <= 0) {
          if (this.activeBossConfig.id === 'drakath' && this.bMountStage === 'dragon') {
            this.transitionDragonToRider();
          } else {
            this.handleBossDeath();
          }
        }

        this.scene.remove(b.mesh);
        b.mesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry.dispose();
            if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
            else m.material.dispose();
          }
        });
        this.bullets.splice(i, 1);
      } else if (b.life <= 0 || outOfBounds || by < 0.05) {
        this.scene.remove(b.mesh);
        b.mesh.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry.dispose();
            if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
            else m.material.dispose();
          }
        });
        this.bullets.splice(i, 1);
      }
    }
  }

  private transitionDragonToRider(): void {
    if (this.bossRig) {
      if (this.bossRig.riderGroup) {
        this.bossRig.riderGroup.visible = false;
      }
      const fallen = this.bossRig.root;
      fallen.rotation.z = Math.PI * 0.48;
      fallen.position.set(this.bPos.x, -0.35, this.bPos.z - 2.5);
      this.fallenDragonRoot = fallen;
      this.bossRig = null;
    }

    this.bMountStage = 'rider';
    this.bPhase2 = true;
    const cfg = this.activeBossConfig;
    this.bossRig = buildDragonRiderDismountedModel(cfg, this.textures);
    this.bPos.z = Math.min(this.arena.arenaRadius - 3.5, this.bPos.z + 1.8);
    this.bossRig.root.position.copy(this.bPos);
    this.bossRig.root.rotation.y = this.bYaw;
    this.scene.add(this.bossRig.root);

    const riderHp = cfg.riderHp ?? 1200;
    this.bMaxHp = riderHp;
    this.bHp = riderHp;
    this.bPosture = 0;
    this.bMaxPosture = Math.round(cfg.maxPosture * 0.9);
    this.bAction = 'pursue';
    this.bActionTimer = 0;
    this.bAttackCooldown = 0.95;
    this.bMoveWarning = null;
    this.bPos.y = 0;
    this.dashTelegraph.visible = false;
    this.dragonFireGroup.visible = false;
    this.dragonFireLight.intensity = 0;

    this.hitstopTimer = 0.16;
    this.shakeIntensity = 0.45;
    this.spawnBurst(this.bPos.x, 1.8, this.bPos.z, 48, 1.0, 0.35, 0.25, 8.2);
    this.triggerClashFlash(this.bPos.x, 1.9, this.bPos.z, 0xef4444, 34);
    combatAudio.playDragonRoar();
    combatAudio.playBossSlam();
    this.triggerCallout('Dragon Slain!', 'Rider Kaelen Dismounts!', 'crimson');
    this.syncMusicMode();
    this.emitHud();
  }

  private handleBossDeath(): void {
    if (this.bAction === 'dead') return;
    this.bAction = 'dead';
    this.bMoveWarning = null;
    this.bPos.y = 0;
    this.dashTelegraph.visible = false;
    this.dragonFireGroup.visible = false;
    this.dragonFireLight.intensity = 0;
    this.hitstopTimer = 0.16;
    this.shakeIntensity = 0.42;
    this.spawnBurst(this.bPos.x, 1.6, this.bPos.z, 55, 1.0, 0.78, 0.32, 8.5);
    this.triggerClashFlash(this.bPos.x, 1.6, this.bPos.z, 0xffd266, 35);
    combatAudio.playStagger();
    if (!this.playerIsZombie) {
      this.callbacks.onBossDefeated(this.activeBossConfig.id, this.elapsedTime, this.parries);
    }

    if (this.playerIsZombie) {
      this.spawnCureLiquid(this.bPos.x, this.bPos.z);
      this.nextAiKnightTimer = 10.0;
      combatAudio.playSoulChime();
      this.triggerCallout(
        `AI Knight #${this.aiKnightWave} Defeated!`,
        'Drink the Cure Liquid [E] or another Knight comes in 10s!',
        'emerald'
      );
      this.emitHud();
      return;
    }

    if (this.isGauntlet && this.gauntletIndex < BOSS_ROSTER.length - 1) {
      this.gauntletIndex += 1;
      const nextBoss = BOSS_ROSTER[this.gauntletIndex];
      this.triggerCallout('Vanguard Vanquished', `Next Challenger: ${nextBoss.name}`, 'gold');
      window.setTimeout(() => {
        if (!this.disposed && this.phase === 'fighting') {
          this.spawnBoss(nextBoss.id);
          this.pHp = Math.min(this.pMaxHp, this.pHp + 45);
          this.flasks = Math.min(this.maxFlasks, this.flasks + 1);
          this.bAction = 'pursue';
          this.triggerCallout(nextBoss.name, nextBoss.title, 'steel');
          this.syncMusicMode();
          this.emitHud();
        }
      }, 2200);
    } else {
      this.phase = 'victory';
      this.syncMusicMode();
      this.emitHud();
    }
  }

  private updateBoss(dt: number): void {
    if (!this.bossRig) return;
    const rig = this.bossRig;
    const cfg = this.activeBossConfig;
    const speedMult = this.bPhase2 ? 1.24 : 1.0;

    this.bActionTimer += dt;
    if (this.bAttackCooldown > 0) this.bAttackCooldown -= dt;

    if (this.bAction === 'pursue') {
      this.bPosture = Math.max(0, this.bPosture - 3.5 * dt);
    }

    _v1.subVectors(this.pPos, this.bPos);
    const dist = _v1.length();
    const angleToPlayer = Math.atan2(_v1.x, _v1.z);

    let targetBodyPitch = 0;
    let targetBodyY = 0;
    let targetTorsoYaw = 0;
    let targetRightArmX = -0.25;
    let targetRightArmZ = -0.18;

    if (this.bAction === 'pursue') {
      this.bMoveWarning = null;
      this.bYaw = dampAngle(this.bYaw, angleToPlayer, 7, dt);

      if (dist > 3.1) {
        _v1.normalize();
        this.bPos.addScaledVector(_v1, cfg.moveSpeed * speedMult * dt);
        this.bWalkCycle += dt * 7.2 * speedMult;
        const bs = Math.sin(this.bWalkCycle);
        rig.leftLeg.rotation.x = bs * 0.46;
        rig.rightLeg.rotation.x = -bs * 0.46;
        rig.leftKnee.rotation.x = Math.max(0, -bs * 0.55);
        rig.rightKnee.rotation.x = Math.max(0, bs * 0.55);
        targetBodyY = Math.abs(bs) * 0.05;
        targetTorsoYaw = bs * 0.07;

        const sign = bs >= 0 ? 1 : -1;
        if (sign !== this.prevBossStepSign) {
          this.prevBossStepSign = sign;
          combatAudio.playFootstep(true);
        }
      } else {
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
        rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, 0, 10, dt);
        rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, 0, 10, dt);
      }

      if (this.bAttackCooldown <= 0) {
        this.chooseBossAttack(dist, angleToPlayer);
      }
    } else if (this.bAction === 'dashWindup') {
      const t = this.bActionTimer / this.bActionDuration;
      targetBodyPitch = 0.36;
      targetBodyY = -0.24;
      targetRightArmX = 0.9;
      targetRightArmZ = -0.88;
      targetTorsoYaw = -0.35;

      if (t < 0.6) {
        this.bYaw = dampAngle(this.bYaw, angleToPlayer, 9, dt);
        this.bDashDir.set(Math.sin(this.bYaw), 0, Math.cos(this.bYaw)).normalize();
      }

      this.dashTelegraph.visible = true;
      this.dashTelegraph.position.set(this.bPos.x, 0.04, this.bPos.z);
      this.dashTelegraph.rotation.y = this.bYaw;
      this.dashTelegraphMat.opacity = 0.2 + Math.sin(t * Math.PI * 5) * 0.14;

      if (this.bActionTimer >= this.bActionDuration) {
        this.dashTelegraph.visible = false;
        this.bAction = 'dashExecute';
        this.bActionTimer = 0;
        this.bActionDuration = cfg.id === 'seraphina' || cfg.id === 'nyxara' ? 0.35 : 0.42;
        this.bDidHitThisMove = false;
        combatAudio.playBossDash();
        this.spawnBurst(this.bPos.x, 0.8, this.bPos.z, 24, 1.0, 0.45, 0.25, 6.4);
        this.triggerClashFlash(this.bPos.x, 1.2, this.bPos.z, cfg.emissiveColor, 20);
      }
    } else if (this.bAction === 'dashExecute') {
      const t = this.bActionTimer / this.bActionDuration;
      this.bPos.addScaledVector(this.bDashDir, this.bDashSpeed * speedMult * dt);
      targetBodyPitch = 0.44;
      targetRightArmX = -0.65;
      targetRightArmZ = 1.15;
      targetTorsoYaw = 0.45;

      rig.weaponBase.getWorldPosition(_swordBaseWorld);
      rig.weaponTip.getWorldPosition(_swordTipWorld);
      this.bossTrail.emit(_swordBaseWorld, _swordTipWorld);

      if (Math.random() < 0.8) {
        this.spawnBurst(this.bPos.x, 0.5, this.bPos.z, 2, 1.0, 0.38, 0.22, 2.3);
      }

      if (!this.bDidHitThisMove && t > 0.15) {
        this.checkBossHitPlayer(26, 3.35 * cfg.scale * 0.85, true);
      }

      if (this.bActionTimer >= this.bActionDuration) {
        if (this.bPhase2 && this.bComboRemaining > 0) {
          this.bComboRemaining -= 1;
          this.bAction = 'dashWindup';
          this.bActionTimer = 0;
          this.bActionDuration = 0.44;
          this.bMoveWarning = `${cfg.dashName} Chain!`;
        } else {
          this.bAction = 'dashRecover';
          this.bActionTimer = 0;
          this.bActionDuration = 0.62;
          this.bMoveWarning = null;
        }
      }
    } else if (this.bAction === 'dashRecover') {
      if (this.bActionTimer >= this.bActionDuration) {
        this.bAction = 'pursue';
        this.bAttackCooldown = this.bPhase2 ? 0.65 : 1.05;
      }
    } else if (this.bAction === 'swingWindup') {
      const t = this.bActionTimer / this.bActionDuration;
      this.bYaw = dampAngle(this.bYaw, angleToPlayer, 7, dt);
      targetRightArmX = -2.25;
      targetRightArmZ = -0.5;
      targetBodyPitch = -0.18;
      targetTorsoYaw = -0.45;
      if (t > 0.75) {
        rig.weaponEdgeMat.emissiveIntensity = 2.5;
      }
      if (this.bActionTimer >= this.bActionDuration) {
        this.bAction = 'swingExecute';
        this.bActionTimer = 0;
        this.bActionDuration = 0.28;
        this.bDidHitThisMove = false;
        combatAudio.playSwing(true);
      }
    } else if (this.bAction === 'swingExecute') {
      targetRightArmX = 0.82;
      targetRightArmZ = 0.95;
      targetBodyPitch = 0.28;
      targetTorsoYaw = 0.55;
      this.bPos.x += Math.sin(this.bYaw) * 5.2 * dt;
      this.bPos.z += Math.cos(this.bYaw) * 5.2 * dt;

      rig.weaponBase.getWorldPosition(_swordBaseWorld);
      rig.weaponTip.getWorldPosition(_swordTipWorld);
      this.bossTrail.emit(_swordBaseWorld, _swordTipWorld);

      if (!this.bDidHitThisMove) {
        this.checkBossHitPlayer(21, 3.6 * cfg.scale * 0.85, false);
      }
      if (this.bActionTimer >= this.bActionDuration) {
        rig.weaponEdgeMat.emissiveIntensity = this.bPhase2 ? 1.65 : 0.28;
        if (this.bComboRemaining > 0) {
          this.bComboRemaining -= 1;
          this.bAction = 'swingWindup';
          this.bActionTimer = 0;
          this.bActionDuration = 0.42;
        } else {
          this.bAction = 'swingRecover';
          this.bActionTimer = 0;
          this.bActionDuration = 0.55;
          this.bMoveWarning = null;
        }
      }
    } else if (this.bAction === 'swingRecover') {
      if (this.bActionTimer >= this.bActionDuration) {
        this.bAction = 'pursue';
        this.bAttackCooldown = this.bPhase2 ? 0.6 : 0.95;
      }
    } else if (this.bAction === 'slamWindup') {
      const t = this.bActionTimer / this.bActionDuration;
      this.bYaw = dampAngle(this.bYaw, angleToPlayer, 4, dt);
      targetRightArmX = -2.85;
      targetBodyY = Math.sin(t * Math.PI) * (cfg.id === 'seraphina' ? 2.4 : 0.75);
      if (this.bActionTimer >= this.bActionDuration) {
        this.bAction = 'slamExecute';
        this.bActionTimer = 0;
        this.bActionDuration = 0.24;
        this.bDidHitThisMove = false;
        combatAudio.playBossSlam();
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);
        this.shockwaveRing.visible = true;
        this.shockwaveRing.position.set(this.bPos.x, 0.05, this.bPos.z);
        this.shockwaveTimer = 0.48;
        this.shockwaveMaxRadius =
          cfg.id === 'malakor' || cfg.id === 'rotmaw' || cfg.id === 'tharok'
            ? 7.4
            : cfg.id === 'ignis' || cfg.id === 'solaris'
            ? 7.1
            : cfg.id === 'aurelius'
            ? 6.8
            : cfg.id === 'nyxara' || cfg.id === 'sylvara' || cfg.id === 'morvath'
            ? 6.1
            : 5.6;
        this.spawnBurst(this.bPos.x, 0.2, this.bPos.z, 36, 1.0, 0.6, 0.22, 7.0);
        this.triggerClashFlash(this.bPos.x, 0.9, this.bPos.z, cfg.emissiveColor, 28);
      }
    } else if (this.bAction === 'slamExecute') {
      targetRightArmX = 1.05;
      targetBodyPitch = 0.38;
      if (!this.bDidHitThisMove) {
        this.checkBossHitPlayer(28, this.shockwaveMaxRadius * 0.86, false, true);
      }
      if (this.bActionTimer >= this.bActionDuration) {
        this.bAction = 'slamRecover';
        this.bActionTimer = 0;
        this.bActionDuration = 0.85;
        this.bMoveWarning = null;
      }
    } else if (this.bAction === 'slamRecover') {
      if (this.bActionTimer >= this.bActionDuration) {
        this.bAction = 'pursue';
        this.bAttackCooldown = this.bPhase2 ? 0.75 : 1.15;
      }
    } else if (this.bAction === 'flyTakeoff') {
      const t = Math.min(1, this.bActionTimer / Math.max(0.01, this.bActionDuration));
      this.bYaw = dampAngle(this.bYaw, angleToPlayer, 6, dt);
      const liftY = THREE.MathUtils.lerp(0, 4.4, 1 - Math.pow(1 - t, 2));
      this.bPos.y = liftY;
      targetBodyPitch = -0.18;
      // Sweep slowly backward/upward to give clear sightline for aerial fire breath
      if (dist < 10.5) {
        this.bPos.x -= Math.sin(angleToPlayer) * 4.2 * dt;
        this.bPos.z -= Math.cos(angleToPlayer) * 4.2 * dt;
      }
      // Show fiery orange telegraph lane along target direction
      this.dashTelegraph.visible = true;
      this.dashTelegraph.position.set(this.bPos.x, 0.04, this.bPos.z);
      this.dashTelegraph.rotation.y = this.bYaw;
      this.dashTelegraphMat.color.setHex(0xff6b1a);
      this.dashTelegraphMat.opacity = 0.22 + Math.sin(t * Math.PI * 6) * 0.14;
      if (Math.random() < 0.45) {
        this.spawnBurst(this.bPos.x, 0.3, this.bPos.z, 2, 0.95, 0.65, 0.25, 4.5);
      }
      if (this.bActionTimer >= this.bActionDuration) {
        this.dashTelegraph.visible = false;
        this.bAction = 'fireBreath';
        this.bActionTimer = 0;
        this.bActionDuration = 2.35;
        this.bFireTickTimer = 0;
        this.bFireTarget.copy(this.pPos);
        this.bFireTarget.y = 0.25;
        this.bMoveWarning = 'DRAGONFIRE BREATH — DODGE!';
        combatAudio.playFireBreath(2.35);
        this.triggerCallout('Skyfire Breath!', 'Dodge Sideways or Raise Shield', 'crimson');
      }
    } else if (this.bAction === 'fireBreath') {
      const t = Math.min(1, this.bActionTimer / Math.max(0.01, this.bActionDuration));
      this.bPos.y = 4.4 + Math.sin(this.elapsedTime * 4.5) * 0.42;
      // Gently track player across the flagstones while breathing fire!
      this.bYaw = dampAngle(this.bYaw, angleToPlayer, 2.6, dt);
      this.bFireTarget.x = THREE.MathUtils.damp(this.bFireTarget.x, this.pPos.x, 3.0, dt);
      this.bFireTarget.z = THREE.MathUtils.damp(this.bFireTarget.z, this.pPos.z, 3.0, dt);
      this.bFireTarget.y = 0.25;
      targetBodyPitch = 0.26;

      this.updateDragonFireBeam(rig, this.bFireTarget.x, this.bFireTarget.y, this.bFireTarget.z, this.elapsedTime);

      // Periodic dragonfire damage check against player near the blazing impact spot
      this.bFireTickTimer -= dt;
      if (this.bFireTickTimer <= 0 && t > 0.08 && t < 0.94) {
        this.bFireTickTimer = 0.34;
        const dToFire = Math.hypot(this.pPos.x - this.bFireTarget.x, this.pPos.z - this.bFireTarget.z);
        if (dToFire <= 2.95) {
          this.checkDragonFireHitPlayer(16);
        }
      }

      if (this.bActionTimer >= this.bActionDuration) {
        this.dragonFireGroup.visible = false;
        this.dragonFireLight.intensity = 0;
        this.bAction = 'fireLand';
        this.bActionTimer = 0;
        this.bActionDuration = 0.72;
        this.bDidHitThisMove = false;
        this.bMoveWarning = 'Wing-Crash Landing!';
      }
    } else if (this.bAction === 'fireLand') {
      const t = Math.min(1, this.bActionTimer / Math.max(0.01, this.bActionDuration));
      this.bPos.y = THREE.MathUtils.lerp(4.4, 0, t * t);
      targetBodyPitch = 0.34;
      if (this.bActionTimer >= this.bActionDuration) {
        this.bPos.y = 0;
        combatAudio.playBossSlam();
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.38);
        this.shockwaveRing.visible = true;
        this.shockwaveRing.position.set(this.bPos.x, 0.05, this.bPos.z);
        this.shockwaveTimer = 0.5;
        this.shockwaveMaxRadius = 6.8;
        this.spawnBurst(this.bPos.x, 0.25, this.bPos.z, 38, 1.0, 0.52, 0.16, 7.6);
        this.triggerClashFlash(this.bPos.x, 0.8, this.bPos.z, 0xff6b1a, 30);
        this.checkBossHitPlayer(24, 5.2, false, true);
        this.bAction = 'pursue';
        this.bAttackCooldown = 1.0;
        this.bMoveWarning = null;
        this.dashTelegraphMat.color.setHex(cfg.emissiveColor);
      }
    } else if (this.bAction === 'staggered') {
      this.bPos.y = THREE.MathUtils.damp(this.bPos.y, 0, 12, dt);
      this.dragonFireGroup.visible = false;
      this.dragonFireLight.intensity = 0;
      targetBodyPitch = 0.46;
      targetBodyY = -0.38;
      targetRightArmX = 0.4;
      if (this.bActionTimer >= this.bActionDuration) {
        this.bPosture = 0;
        this.bAction = 'pursue';
        this.bMoveWarning = null;
        this.bAttackCooldown = 0.6;
      }
    } else if (this.bAction === 'dead') {
      this.bPos.y = THREE.MathUtils.damp(this.bPos.y, 0, 10, dt);
      this.dragonFireGroup.visible = false;
      this.dragonFireLight.intensity = 0;
      targetBodyPitch = -Math.PI / 2;
      targetBodyY = -0.85;
    } else {
      // Smoothly ensure ground actions rest cleanly on flagstones
      if (this.bPos.y > 0.01) {
        this.bPos.y = THREE.MathUtils.damp(this.bPos.y, 0, 9, dt);
      }
      this.dragonFireGroup.visible = false;
      this.dragonFireLight.intensity = 0;
    }

    rig.root.position.copy(this.bPos);
    rig.root.rotation.y = this.bYaw;
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, targetBodyPitch, 11, dt);
    rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, targetBodyY, 11, dt);
    rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, targetTorsoYaw, 14, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targetRightArmX, 15, dt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetRightArmZ, 15, dt);
    rig.cloak.rotation.x =
      (rig.isDragonRider ? 0.34 : 0.16) +
      Math.sin(this.elapsedTime * 3.5) * 0.06 +
      (this.bAction === 'dashExecute' || this.bAction === 'fireBreath' ? 0.55 : 0);

    if (rig.isDragonRider) {
      const airborne = this.bAction === 'flyTakeoff' || this.bAction === 'fireBreath' || this.bAction === 'fireLand';
      const wingRate = airborne ? 9.8 : this.bAction === 'dashExecute' || this.bAction === 'slamWindup' ? 9.5 : 3.2;
      const wingAmp = airborne ? 0.62 : this.bAction === 'dashExecute' || this.bAction === 'slamWindup' ? 0.36 : 0.16;
      if (rig.dragonWingL) rig.dragonWingL.rotation.z = Math.sin(this.elapsedTime * wingRate) * wingAmp;
      if (rig.dragonWingR) rig.dragonWingR.rotation.z = -Math.sin(this.elapsedTime * wingRate) * wingAmp;
      if (rig.dragonTail) rig.dragonTail.rotation.y = Math.sin(this.elapsedTime * 3.0) * 0.28;
      if (rig.dragonNeck) {
        const neckTarget =
          this.bAction === 'fireBreath'
            ? 0.42
            : this.bAction === 'swingExecute' || this.bAction === 'dashExecute'
            ? 0.28
            : Math.sin(this.elapsedTime * 2.2) * 0.08;
        rig.dragonNeck.rotation.x = THREE.MathUtils.damp(rig.dragonNeck.rotation.x, neckTarget, 10, dt);
      }
      if (rig.dragonJaw) {
        const jawOpen =
          this.bAction === 'fireBreath'
            ? 0.64
            : this.bAction === 'flyTakeoff' ||
              this.bAction === 'dashWindup' ||
              this.bAction === 'slamWindup' ||
              this.bAction === 'swingExecute'
            ? 0.44
            : 0.1;
        rig.dragonJaw.rotation.x = THREE.MathUtils.damp(rig.dragonJaw.rotation.x, jawOpen, 12, dt);
      }
    }
  }

  private updateDragonFireBeam(
    rig: CharacterRig,
    targetX: number,
    targetY: number,
    targetZ: number,
    nowTime: number
  ): void {
    // Anchor stream cleanly at Drakath's jaws/snout
    if (rig.dragonJaw) {
      rig.dragonJaw.getWorldPosition(this.bFireMouthScratch);
      this.bFireMouthScratch.y += 0.16;
      this.bFireMouthScratch.x += Math.sin(this.bYaw) * 0.55;
      this.bFireMouthScratch.z += Math.cos(this.bYaw) * 0.55;
    } else {
      this.bFireMouthScratch.set(
        this.bPos.x + Math.sin(this.bYaw) * 2.0,
        this.bPos.y + 2.4,
        this.bPos.z + Math.cos(this.bYaw) * 2.0
      );
    }

    const dx = targetX - this.bFireMouthScratch.x;
    const dy = targetY - this.bFireMouthScratch.y;
    const dz = targetZ - this.bFireMouthScratch.z;
    const len = Math.max(2.5, Math.hypot(dx, dy, dz));

    this.dragonFireGroup.visible = true;
    this.dragonFireGroup.position.copy(this.bFireMouthScratch);
    this.dragonFireGroup.lookAt(targetX, targetY, targetZ);

    const pulse = 0.88 + Math.sin(nowTime * 36) * 0.14 + Math.cos(nowTime * 21) * 0.1;
    this.dragonFireOuter.scale.set(pulse, pulse, len);
    this.dragonFireCore.scale.set(pulse * 0.85, pulse * 0.85, len);
    this.dragonFireOuterMat.opacity = 0.64 + Math.sin(nowTime * 28) * 0.14;
    this.dragonFireCoreMat.opacity = 0.82 + Math.cos(nowTime * 32) * 0.12;
    this.dragonFireLight.intensity = 28 + Math.sin(nowTime * 34) * 8;
    this.dragonFireLight.position.set(0, 0.2, len * 0.68);

    // Roaring fiery particles traveling along the jet + scorching splash at ground impact
    this.bFireDirScratch.set(dx, dy, dz).normalize();
    for (let k = 0; k < 3; k++) {
      const distFrac = 0.15 + Math.random() * 0.85;
      const px = this.bFireMouthScratch.x + this.bFireDirScratch.x * (len * distFrac);
      const py = this.bFireMouthScratch.y + this.bFireDirScratch.y * (len * distFrac);
      const pz = this.bFireMouthScratch.z + this.bFireDirScratch.z * (len * distFrac);
      const isHot = Math.random() < 0.45;
      this.spawnBurst(px, py, pz, 1, 1.0, isHot ? 0.82 : 0.34, isHot ? 0.2 : 0.06, 2.8);
    }
    this.spawnBurst(targetX, Math.max(0.25, targetY), targetZ, 4, 1.0, 0.46, 0.12, 4.6);
  }

  private checkDragonFireHitPlayer(damage: number): void {
    if (this.iFrameTimer > 0) {
      this.dodges += 1;
      this.pStamina = Math.min(this.pMaxStamina, this.pStamina + 10);
      this.triggerCallout('Dodged Dragonfire!', '+10 Stamina', 'steel');
      return;
    }

    if (this.guardHeld && this.pStamina >= 10) {
      this.pStamina -= 10;
      const chip = Math.max(4, Math.round(damage * 0.4));
      this.pHp = Math.max(0, this.pHp - chip);
      this.damageTaken += chip;
      combatAudio.playBlock();
      this.spawnBurst(this.pPos.x, 1.2, this.pPos.z, 10, 1.0, 0.62, 0.18, 4.0);
      this.shakeIntensity = 0.14;
      if (this.pHp <= 0) this.handlePlayerDeath();
      return;
    }

    const armorResist = Math.min(0.55, this.knightStats.damageResist + (this.ironbarkBuffSec > 0 ? 0.28 : 0));
    const finalDmg = Math.max(6, Math.round(damage * (1 - armorResist)));
    this.pHp = Math.max(0, this.pHp - finalDmg);
    this.damageTaken += finalDmg;
    this.shakeIntensity = 0.22;
    combatAudio.playHit(false);
    this.spawnBurst(this.pPos.x, 1.2, this.pPos.z, 14, 1.0, 0.35, 0.1, 4.8);
    this.triggerCallout(`Dragonfire! -${finalDmg} HP`, 'Roll Out of the Flame!', 'crimson');
    if (this.pHp <= 0) this.handlePlayerDeath();
  }

  private chooseBossAttack(dist: number, angleToPlayer: number): void {
    const cfg = this.activeBossConfig;
    const roll = Math.random();
    const isDragonMounted = cfg.id === 'drakath' && this.bMountStage === 'dragon';

    // Drakath regularly takes flight and rains dragonfire from above!
    if (isDragonMounted && roll < 0.42) {
      this.bAction = 'flyTakeoff';
      this.bActionTimer = 0;
      this.bActionDuration = 0.85;
      this.bMoveWarning = 'Drakath Takes Flight — Dragonfire Incoming!';
      combatAudio.playDragonRoar();
      return;
    }

    if (dist > 6.5 || (dist > 3.8 && roll < 0.58)) {
      this.bAction = 'dashWindup';
      this.bActionTimer = 0;
      this.bActionDuration =
        cfg.id === 'seraphina'
          ? 0.56
          : cfg.id === 'nyxara'
          ? 0.58
          : cfg.id === 'aurelius'
          ? 0.64
          : 0.72;
      this.bDashSpeed =
        cfg.id === 'seraphina'
          ? 28
          : cfg.id === 'nyxara'
          ? 27
          : cfg.id === 'aurelius'
          ? 25
          : cfg.id === 'drakath'
          ? 25
          : cfg.id === 'vaelen'
          ? 24
          : cfg.id === 'ignis'
          ? 23
          : 21;
      this.bComboRemaining = this.bPhase2 ? 1 : 0;
      this.bMoveWarning = isDragonMounted
        ? 'Wyrm-Wing Rush!'
        : cfg.id === 'drakath'
        ? 'Rider Lance Charge!'
        : `${cfg.dashName} Incoming!`;
      this.bYaw = angleToPlayer;
      this.bDashDir.set(Math.sin(this.bYaw), 0, Math.cos(this.bYaw)).normalize();
      if (isDragonMounted) {
        combatAudio.playDragonRoar();
      } else if (cfg.id === 'santa') {
        combatAudio.playSantaSleighBell();
      } else if (cfg.id === 'rotmaw') {
        combatAudio.playZombieGroan();
      } else if (cfg.id === 'tharok') {
        combatAudio.playThunderCrack();
      } else if (cfg.id === 'morvath' || cfg.id === 'solaris') {
        combatAudio.playSoulChime();
      }

      if (cfg.id === 'seraphina' || cfg.id === 'nyxara' || cfg.id === 'sylvara' || cfg.id === 'morvath') {
        const side = Math.random() > 0.5 ? 0.22 : -0.22;
        this.bYaw += side;
        this.bDashDir.set(Math.sin(this.bYaw), 0, Math.cos(this.bYaw)).normalize();
      }
      return;
    }

    if (
      roll < 0.35 ||
      ((cfg.id === 'malakor' ||
        cfg.id === 'ignis' ||
        cfg.id === 'aurelius' ||
        cfg.id === 'drakath' ||
        cfg.id === 'rotmaw' ||
        cfg.id === 'tharok' ||
        cfg.id === 'solaris') &&
        roll < 0.48)
    ) {
      this.bAction = 'slamWindup';
      this.bActionTimer = 0;
      this.bActionDuration =
        cfg.id === 'seraphina' || cfg.id === 'nyxara' || cfg.id === 'sylvara' ? 0.74 : 0.9;
      this.bMoveWarning = isDragonMounted
        ? 'Wing-Crush Shockwave!'
        : cfg.id === 'drakath'
        ? 'Drakeslayer Slam!'
        : cfg.id === 'malakor'
        ? 'Cataclysmic Slam!'
        : cfg.id === 'ignis'
        ? 'Kiln-Breaker Slam!'
        : cfg.id === 'aurelius'
        ? 'Tower Shield Slam!'
        : cfg.id === 'santa'
        ? 'Jingle-Bell Shockwave!'
        : cfg.id === 'rotmaw'
        ? 'Graveyard Quake!'
        : cfg.id === 'morvath'
        ? 'Soul-Shatter Harvest!'
        : cfg.id === 'tharok'
        ? 'Thunderclap Crater!'
        : cfg.id === 'sylvara'
        ? 'Root-Spike Eruption!'
        : cfg.id === 'solaris'
        ? 'Supernova Cleave!'
        : cfg.id === 'nyxara'
        ? 'Crescent Leap Slam!'
        : 'Crushing Leap!';
      if (isDragonMounted) {
        combatAudio.playDragonRoar();
      } else if (cfg.id === 'santa') {
        combatAudio.playSantaSleighBell();
      } else if (cfg.id === 'rotmaw') {
        combatAudio.playZombieGroan();
      } else if (cfg.id === 'tharok') {
        combatAudio.playThunderCrack();
      }
      return;
    }

    this.bAction = 'swingWindup';
    this.bActionTimer = 0;
    this.bActionDuration = this.bPhase2 ? 0.48 : 0.62;
    this.bComboRemaining = this.bPhase2
      ? cfg.id === 'aurelius' ||
        cfg.id === 'ignis' ||
        cfg.id === 'drakath' ||
        cfg.id === 'santa' ||
        cfg.id === 'rotmaw' ||
        cfg.id === 'tharok' ||
        cfg.id === 'solaris'
        ? 3
        : 2
      : 1;
    this.bMoveWarning = isDragonMounted
      ? 'Wyrmfang Bite & Lance'
      : cfg.id === 'santa'
      ? 'Candy-Cleaver Combo'
      : cfg.id === 'rotmaw'
      ? 'Tombstone Club Smash'
      : cfg.id === 'morvath'
      ? 'Crypt Scythe Flurry'
      : cfg.id === 'tharok'
      ? 'Tempest Smash Combo'
      : cfg.id === 'sylvara'
      ? 'Thorn Sweep Combo'
      : cfg.id === 'solaris'
      ? 'Eclipse Three-Fold Combo'
      : 'Heavy Cleave';
  }

  private checkBossHitPlayer(
    damage: number,
    range: number,
    isDash: boolean,
    unblockableShockwave = false
  ): void {
    const dist = this.pPos.distanceTo(this.bPos);
    if (dist > range) return;

    this.bDidHitThisMove = true;

    if (this.iFrameTimer > 0) {
      this.dodges += 1;
      this.pStamina = Math.min(this.pMaxStamina, this.pStamina + 18);
      this.triggerCallout('Perfect Dodge!', '+18 Stamina', 'steel');
      return;
    }

    if (this.guardHeld && !unblockableShockwave) {
      const parryElapsed = this.elapsedTime - this.guardStartTime;
      if (parryElapsed <= this.knightStats.parryWindowSec) {
        this.parries += 1;
        if (this.knightStats.parryHealHp > 0) {
          this.pHp = Math.min(this.pMaxHp, this.pHp + this.knightStats.parryHealHp);
        }
        this.hitstopTimer = 0.12;
        this.shakeIntensity = 0.3;
        combatAudio.playParry();
        const cx = (this.pPos.x + this.bPos.x) * 0.5;
        const cz = (this.pPos.z + this.bPos.z) * 0.5;
        this.spawnBurst(cx, 1.35, cz, 34, 1.0, 0.92, 0.45, 7.5);
        this.triggerClashFlash(cx, 1.35, cz, 0xffe484, 34);
        this.bPosture = Math.min(this.bMaxPosture, this.bPosture + (isDash ? 54 : 44));
        if (this.bPosture >= this.bMaxPosture) {
          this.bAction = 'staggered';
          this.bActionTimer = 0;
          this.bActionDuration = 3.0;
          this.bMoveWarning = 'Staggered — Heavy Attack for Riposte!';
          combatAudio.playStagger();
          this.triggerCallout('PARRIED & STAGGERED!', 'Press [K] for Riposte', 'gold');
        } else {
          this.bAction = 'swingRecover';
          this.bActionTimer = 0;
          this.bActionDuration = 0.72;
          this.triggerCallout('PARRIED!', '+44 Boss Posture', 'gold');
        }
        return;
      }

      if (this.pStamina >= 15) {
        this.pStamina -= 15;
        const totalResist = Math.min(0.95, this.knightStats.blockMitigation + (this.ironbarkBuffSec > 0 ? 0.08 : 0));
        const chip = Math.max(1, Math.round(damage * (1 - totalResist)));
        this.pHp = Math.max(0, this.pHp - chip);
        this.damageTaken += chip;
        this.spawnDamageNumber(this.pPos.x, 1.85, this.pPos.z, `-${chip}`, 'steel');
        combatAudio.playBlock();
        this.spawnBurst(this.pPos.x, 1.2, this.pPos.z, 14, 0.85, 0.9, 1.0, 4.2);
        this.triggerClashFlash(this.pPos.x, 1.25, this.pPos.z, 0x93c5fd, 16);
        this.shakeIntensity = 0.14;
        if (this.pHp <= 0) this.handlePlayerDeath();
        return;
      }
    }

    const armorResist = Math.min(0.65, this.knightStats.damageResist + (this.ironbarkBuffSec > 0 ? 0.28 : 0));
    const finalDamage = Math.max(1, Math.round(damage * (1 - armorResist)));
    this.pHp = Math.max(0, this.pHp - finalDamage);
    this.damageTaken += finalDamage;
    this.breakCombo(1.0);
    this.spawnDamageNumber(this.pPos.x, 1.9, this.pPos.z, `-${finalDamage}`, 'crimson', finalDamage >= 25);
    this.pAction = 'hitstun';
    this.pActionTimer = 0;
    this.pActionDuration = 0.32;
    this.shakeIntensity = 0.28;
    combatAudio.playHit(true);
    this.spawnBurst(this.pPos.x, 1.15, this.pPos.z, 18, 0.95, 0.18, 0.18, 4.5);
    this.triggerClashFlash(this.pPos.x, 1.15, this.pPos.z, 0xf43f5e, 14);

    if (this.pHp <= 0) {
      this.handlePlayerDeath();
    }
  }

  private spawnAiKnightOpponent(): void {
    this.aiKnightWave += 1;
    if (this.bossRig) {
      this.scene.remove(this.bossRig.root);
      this.bossRig.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      this.bossRig = null;
    }

    const knightRig = buildKnightModel(this.textures);
    applyKnightLoadout(
      knightRig,
      this.savedWeaponKey,
      this.savedShieldKey,
      this.savedArmorKey,
      this.savedBowKey
    );
    knightRig.bodyPivot.scale.setScalar(1.12);
    this.bossRig = knightRig;
    this.bPos.set(0, 0, -7.5);
    this.bYaw = 0;
    knightRig.root.position.copy(this.bPos);
    knightRig.root.rotation.y = this.bYaw;
    this.scene.add(knightRig.root);

    this.bMaxHp = 320 + (this.aiKnightWave - 1) * 70;
    this.bHp = this.bMaxHp;
    this.bPosture = 0;
    this.bMaxPosture = 95 + (this.aiKnightWave - 1) * 10;
    this.bPhase2 = this.aiKnightWave >= 2;
    this.bMountStage = 'none';
    this.bMoveWarning = null;
    this.bAction = 'pursue';
    this.bActionTimer = 0;
    this.bAttackCooldown = 0.85;
    this.bossTrail.setColor(0x38bdf8);
    this.dashTelegraphMat.color.setHex(0x38bdf8);
    this.shockwaveMat.color.setHex(0x38bdf8);
    this.spawnBurst(this.bPos.x, 1.3, this.bPos.z, 34, 0.35, 0.78, 1.0, 6.2);
    this.triggerClashFlash(this.bPos.x, 1.3, this.bPos.z, 0x38bdf8, 26);
  }

  private spawnCureLiquid(x: number, z: number): void {
    this.clearCureLiquid();
    const group = new THREE.Group();

    // Push the drop clearly in front of the player if they killed the Knight right next to themselves
    let rawX = x;
    let rawZ = z;
    const dx = rawX - this.pPos.x;
    const dz = rawZ - this.pPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 6.0) {
      const dirX = dist > 0.05 ? dx / dist : Math.sin(this.pYaw);
      const dirZ = dist > 0.05 ? dz / dist : Math.cos(this.pYaw);
      rawX = this.pPos.x + dirX * 6.5;
      rawZ = this.pPos.z + dirZ * 6.5;
    }

    const posX = THREE.MathUtils.clamp(rawX, -this.arena.arenaRadius + 3.0, this.arena.arenaRadius - 3.0);
    const posZ = THREE.MathUtils.clamp(rawZ, -this.arena.arenaRadius + 3.0, this.arena.arenaRadius - 3.0);
    this.cureLiquidPos.set(posX, 0, posZ);
    group.position.set(posX, 0, posZ);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xccfbf1,
      transparent: true,
      opacity: 0.68,
      roughness: 0.06,
      metalness: 0.1,
    });
    const liquidMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x14b8a6,
      emissiveIntensity: 3.0,
      roughness: 0.1,
    });
    const corkMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.85,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Huge glowing Cure Liquid bottle so you can see it clearly across the entire screen!
    const bottleGroup = new THREE.Group();
    bottleGroup.name = 'cureBottle';
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.12, 20, 16), glassMat);
    body.position.y = 2.35;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 14), liquidMat);
    core.position.y = 2.28;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.45, 0.95, 14), glassMat);
    neck.position.y = 3.58;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 10, 20), glassMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 4.02;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.28, 0.42, 12), corkMat);
    cork.position.y = 4.22;
    const glowLight = new THREE.PointLight(0x2dd4bf, 6.5, 26, 1.4);
    glowLight.position.y = 2.5;
    bottleGroup.add(body, core, neck, lip, cork, glowLight);
    group.add(bottleGroup);

    const ring = new THREE.Mesh(new THREE.RingGeometry(2.05, 2.85, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    ring.name = 'cureRing';
    group.add(ring);

    const innerRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.55, 32), ringMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.1;
    group.add(innerRing);

    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.65, 30, 20, 1, true), beamMat);
    beam.position.y = 15;
    group.add(beam);

    this.scene.add(group);
    this.cureLiquidMesh = group;
    this.cureLiquidDropped = true;
    this.cureLiquidPickupGrace = 2.2;
    this.spawnBurst(posX, 2.2, posZ, 48, 0.25, 0.95, 0.85, 7.2);
  }

  private triggerZombieTakeover(): void {
    this.playerIsZombie = true;
    this.aiKnightWave = 0;
    this.clearCureLiquid();
    this.clearLevelGuards();
    this.clearArrows();
    this.clearBullets();
    this.keys.clear();
    this.fireButtonHeld = false;
    this.minigunButtonHeld = false;
    this.guardHeld = false;

    // Hide human Knight rig and transform the PLAYER into playable Rotmaw the Zombie Boss!
    this.playerRig.root.visible = false;
    this.disposeRotmawPlayerRig();
    const rotmawCfg = ALL_BOSSES.find((b) => b.id === 'rotmaw') ?? this.activeBossConfig;
    const rotmawRig = buildBossModel(rotmawCfg, this.textures);
    rotmawRig.bodyPivot.scale.setScalar(1.38);
    this.rotmawPlayerRig = rotmawRig;
    this.scene.add(rotmawRig.root);

    // Move straight into the boss arena: Player (Rotmaw) vs AI Knight (your former self!)
    this.phase = 'fighting';
    this.arena.fogGateMat.uniforms.uOpacity.value = 0.28;
    this.pPos.set(0, 0, 7.2);
    this.pYaw = Math.PI;
    this.pMaxHp = Math.max(650, this.knightStats.maxHp * 3);
    this.pHp = this.pMaxHp;
    this.pMaxStamina = Math.max(150, this.knightStats.maxStamina);
    this.pStamina = this.pMaxStamina;
    this.flasks = this.maxFlasks;
    this.pAction = 'idle';
    this.playerTrail.setColor(0x84cc16);

    rotmawRig.root.position.copy(this.pPos);
    rotmawRig.root.rotation.y = this.pYaw;

    this.spawnAiKnightOpponent();

    combatAudio.playZombieGroan();
    this.spawnBurst(this.pPos.x, 1.4, this.pPos.z, 55, 0.52, 0.9, 0.18, 7.8);
    this.triggerClashFlash(this.pPos.x, 1.4, this.pPos.z, 0x84cc16, 38);
    this.shakeIntensity = 0.45;
    this.triggerCallout(
      'YOU BECAME ROTMAW!',
      'Defeat the AI Knight to make him drop the Cure Liquid!',
      'emerald'
    );
    this.syncMusicMode();
    this.emitHud();
  }

  private updateCureLiquidAndWaves(dt: number, nowTime: number): void {
    if (!this.cureLiquidDropped) return;

    if (this.cureLiquidMesh) {
      const bottle = this.cureLiquidMesh.getObjectByName('cureBottle');
      if (bottle) {
        bottle.position.y = Math.sin(nowTime * 2.8) * 0.35;
        bottle.rotation.y += dt * 1.1;
      }
      const ring = this.cureLiquidMesh.getObjectByName('cureRing');
      if (ring) {
        const s = 1 + Math.sin(nowTime * 4.2) * 0.16;
        ring.scale.set(s, s, 1);
      }
    }

    if (this.cureLiquidPickupGrace > 0) {
      this.cureLiquidPickupGrace = Math.max(0, this.cureLiquidPickupGrace - dt);
    }

    // After the brief drop delay, walking onto the giant glowing liquid automatically drinks it!
    if (this.cureLiquidPickupGrace <= 0 && this.pPos.distanceTo(this.cureLiquidPos) <= 3.6) {
      this.drinkCureLiquid();
      return;
    }

    // If the player doesn't drink the liquid in time, another AI Knight comes!
    if (this.bAction === 'dead') {
      this.nextAiKnightTimer -= dt;
      if (this.nextAiKnightTimer <= 0) {
        this.spawnAiKnightOpponent();
        this.triggerCallout(
          `AI Knight #${this.aiKnightWave} Arrived!`,
          'They keep coming until you drink the Cure Liquid or Restart!',
          'crimson'
        );
        this.emitHud();
      }
    }
  }

  private handlePlayerDeath(): void {
    if (this.playerIsZombie) {
      // Respawn right back as Rotmaw — you stay transformed until you drink the Cure Liquid or Restart!
      this.pPos.set(0, 0, 7.2);
      this.pYaw = Math.PI;
      this.pHp = this.pMaxHp;
      this.pStamina = this.pMaxStamina;
      this.flasks = this.maxFlasks;
      this.pAction = 'idle';
      this.pActionTimer = 0;
      this.iFrameTimer = 1.6;
      this.guardHeld = false;
      this.bAction = this.bAction === 'dead' ? 'dead' : 'pursue';
      this.bMoveWarning = null;
      combatAudio.playZombieGroan();
      this.spawnBurst(this.pPos.x, 1.4, this.pPos.z, 48, 0.52, 0.9, 0.18, 7.5);
      this.triggerClashFlash(this.pPos.x, 1.4, this.pPos.z, 0x84cc16, 36);
      this.shakeIntensity = 0.35;
      this.triggerCallout(
        'ROTMAW RISES AGAIN!',
        'You stay as Rotmaw · Beat the AI Knight for the Cure Liquid!',
        'emerald'
      );
      this.emitHud();
      return;
    }
    this.pAction = 'dead';
    this.phase = 'defeat';
    this.dashTelegraph.visible = false;
    this.bMoveWarning = null;
    this.syncMusicMode();
    this.emitHud();
  }

  private resolveArenaBounds(): void {
    if (this.phase === 'exploring') {
      const halfW = this.arena.corridorHalfWidth - 0.55;
      const gateZ = this.arena.arenaRadius - 0.3;
      this.pPos.x = THREE.MathUtils.clamp(this.pPos.x, -halfW, halfW);
      this.pPos.z = THREE.MathUtils.clamp(this.pPos.z, gateZ - 0.2, this.arena.corridorZMax - 0.6);

      for (const g of this.levelGuards) {
        if (g.action === 'dead') continue;
        g.pos.x = THREE.MathUtils.clamp(g.pos.x, -halfW, halfW);
        g.pos.z = THREE.MathUtils.clamp(g.pos.z, gateZ + 1.5, this.arena.corridorZMax - 4.0);
        _v1.subVectors(this.pPos, g.pos);
        const gd = _v1.length();
        if (gd < 1.25 && gd > 0.001) {
          _v1.normalize();
          this.pPos.addScaledVector(_v1, (1.25 - gd) * 0.65);
          g.pos.addScaledVector(_v1, -(1.25 - gd) * 0.35);
        }
      }

      // Walking into the shimmering Fog Gate transitions into the Boss Arena!
      if (this.pPos.z <= gateZ + 0.8) {
        this.enterBossArena();
      }
      return;
    }

    const maxR = this.arena.arenaRadius - 1.2;
    const pLen = Math.hypot(this.pPos.x, this.pPos.z);
    if (pLen > maxR) {
      this.pPos.x = (this.pPos.x / pLen) * maxR;
      this.pPos.z = (this.pPos.z / pLen) * maxR;
    }
    const bLen = Math.hypot(this.bPos.x, this.bPos.z);
    if (bLen > maxR) {
      this.bPos.x = (this.bPos.x / bLen) * maxR;
      this.bPos.z = (this.bPos.z / bLen) * maxR;
    }

    _v1.subVectors(this.pPos, this.bPos);
    const d = _v1.length();
    const minSep = 1.45;
    if (d < minSep && d > 0.001) {
      _v1.normalize();
      this.pPos.addScaledVector(_v1, (minSep - d) * 0.7);
      this.bPos.addScaledVector(_v1, -(minSep - d) * 0.3);
    }
  }

  private updateShockwave(dt: number): void {
    if (!this.shockwaveRing.visible) return;
    this.shockwaveTimer -= dt;
    const progress = 1 - Math.max(0, this.shockwaveTimer / 0.48);
    const radius = 1 + progress * this.shockwaveMaxRadius;
    this.shockwaveRing.scale.set(radius, 1, radius);
    this.shockwaveMat.opacity = (1 - progress) * 0.8;
    if (this.shockwaveTimer <= 0) {
      this.shockwaveRing.visible = false;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.particlePositions[i * 3 + 1] = -50;
        continue;
      }
      p.vy -= 9.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.04) {
        p.y = 0.04;
        p.vy *= -0.35;
      }
      const fade = 1 - p.life / p.maxLife;
      this.particlePositions[i * 3] = p.x;
      this.particlePositions[i * 3 + 1] = p.y;
      this.particlePositions[i * 3 + 2] = p.z;
      this.particleColors[i * 3] = p.r * fade;
      this.particleColors[i * 3 + 1] = p.g * fade;
      this.particleColors[i * 3 + 2] = p.b * fade;
    }
    this.particleGeo.attributes.position.needsUpdate = true;
    this.particleGeo.attributes.color.needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    // Toggle active head visibility cleanly for First-Person mode
    const activePlayerRig =
      this.playerIsZombie && this.rotmawPlayerRig ? this.rotmawPlayerRig : this.playerRig;
    const isFirstPerson =
      !this.trailerActive &&
      !this.inventoryInspectMode &&
      (this.phase === 'exploring' || this.phase === 'fighting') &&
      this.cameraZoom <= 0.12;
    activePlayerRig.head.visible = !isFirstPerson;
    if (this.playerIsZombie) this.playerRig.head.visible = true;

    if (this.trailerActive) {
      const p = this.trailerShotProgress;
      const bx = this.bPos.x;
      const bz = this.bPos.z;
      if (this.trailerShotKind === 'courtyard_sweep') {
        const ang = THREE.MathUtils.lerp(-0.95, 0.75, p);
        _camGoal.set(Math.sin(ang) * 16.5, THREE.MathUtils.lerp(5.8, 3.1, p), Math.cos(ang) * 16.5);
        _lookGoal.set(0, 2.2, -3.5);
      } else if (this.trailerShotKind === 'bridge_march') {
        const z = this.pPos.z + THREE.MathUtils.lerp(8.5, 6.2, p);
        _camGoal.set(Math.sin(p * Math.PI * 2) * 1.4, THREE.MathUtils.lerp(4.4, 2.7, p), z);
        _lookGoal.set(0, 2.0, this.pPos.z - 16);
      } else if (this.trailerShotKind === 'boss_orbit') {
        const ang = THREE.MathUtils.lerp(-1.1, 1.35, p);
        _camGoal.set(bx + Math.sin(ang) * 9.2, 2.9 + Math.sin(p * Math.PI) * 1.4, bz + Math.cos(ang) * 9.2);
        _lookGoal.set(bx, 2.3, bz);
      } else if (this.trailerShotKind === 'boss_low_push') {
        const dist = THREE.MathUtils.lerp(13.5, 6.8, p);
        _camGoal.set(bx + Math.sin(p * 1.2) * 3.4, 1.85 + p * 1.1, bz + dist);
        _lookGoal.set(bx, 2.5, bz);
      } else if (this.trailerShotKind === 'dragon_reveal') {
        const ang = THREE.MathUtils.lerp(-0.85, 1.05, p);
        const r = THREE.MathUtils.lerp(15.5, 10.2, p);
        _camGoal.set(bx + Math.sin(ang) * r, THREE.MathUtils.lerp(2.4, 6.4, p), bz + Math.cos(ang) * r);
        _lookGoal.set(bx, 3.2, bz + 0.5);
      } else if (this.trailerShotKind === 'inventory_showcase') {
        // Mirror Armory inspect framing: Knight prominently on the left third beside the live Inventory panel
        const rot = 0.25 + Math.sin(p * Math.PI * 2) * 0.26;
        _camGoal.set(
          this.pPos.x + Math.sin(rot) * 3.7,
          1.72,
          this.pPos.z - Math.cos(rot) * 3.7
        );
        _v1.set(-Math.cos(rot), 0, -Math.sin(rot));
        _lookGoal.copy(this.pPos).addScaledVector(_v1, 1.18);
        _lookGoal.y = 1.22;
      } else if (this.trailerShotKind === 'arsenal_clash') {
        const ang = THREE.MathUtils.lerp(0.65, -1.1, p);
        _camGoal.set(bx + Math.sin(ang) * 8.6, 2.65, bz + 4.5 + Math.cos(ang) * 5.2);
        _lookGoal.set((this.pPos.x + bx) * 0.5, 2.1, (this.pPos.z + bz) * 0.5);
      } else {
        // finale_pullback
        const z = THREE.MathUtils.lerp(7.2, 16.5, p);
        _camGoal.set(Math.sin(p * 0.6) * 2.2, THREE.MathUtils.lerp(2.6, 6.2, p), z);
        _lookGoal.set(0, 2.8, -6.5);
      }
      this.cameraPosCurrent.copy(_camGoal);
      this.cameraLookCurrent.copy(_lookGoal);
    } else if (this.inventoryInspectMode) {
      // Frame the live 3D Knight cleanly on the left 35% of the viewport beside the Armory panel
      const rot = this.pYaw + Math.sin(this.clock.elapsedTime * 0.45) * 0.45 - 0.35;
      _camGoal.set(
        this.pPos.x + Math.sin(rot) * 3.8,
        1.75,
        this.pPos.z + Math.cos(rot) * 3.8
      );
      // Offset look target to the right of the knight so the knight sits on the left side of screen
      _v1.set(Math.cos(rot), 0, -Math.sin(rot));
      _lookGoal.copy(this.pPos).addScaledVector(_v1, 1.05);
      _lookGoal.y = 1.18;
    } else if (this.phase === 'menu') {
      const t = this.clock.elapsedTime * 0.16;
      const menuDist = THREE.MathUtils.clamp(14 * Math.max(0.45, this.cameraZoom), 6.5, 42);
      _camGoal.set(Math.sin(t) * menuDist, 4.8 * Math.max(0.65, this.cameraZoom * 0.85), Math.cos(t) * menuDist + 2);
      _lookGoal.set(0, 1.8, -1.5);
    } else if (isFirstPerson) {
      const eyeY = this.playerIsZombie ? 2.55 : 1.58;
      const fx = Math.sin(this.pYaw);
      const fz = Math.cos(this.pYaw);
      _camGoal.set(this.pPos.x + fx * 0.42, eyeY, this.pPos.z + fz * 0.42);
      if (this.phase === 'fighting') {
        _lookGoal.set(this.bPos.x, 1.65 + this.bPos.y * 0.45, this.bPos.z);
      } else {
        const guard = this.getNearestLivingGuard(12);
        if (this.lockOn && guard) {
          _lookGoal.set(guard.pos.x, 1.45, guard.pos.z);
        } else {
          _lookGoal.set(this.pPos.x + fx * 10, eyeY - 0.18, this.pPos.z + fz * 10);
        }
      }
    } else if (this.phase === 'exploring') {
      const guard = this.getNearestLivingGuard(11);
      const zoom = Math.max(0.28, this.cameraZoom);
      if (this.lockOn && guard) {
        _v1.subVectors(guard.pos, this.pPos);
        const dist = Math.max(0.5, _v1.length());
        _v1.y = 0;
        _v1.normalize();
        _v2.set(-_v1.z, 0, _v1.x);
        _camGoal.copy(this.pPos).addScaledVector(_v1, -5.8 * zoom).addScaledVector(_v2, 1.15 * Math.min(1.6, zoom));
        _camGoal.y = (3.05 + dist * 0.06) * Math.max(0.62, zoom * 0.92);
        _lookGoal.lerpVectors(this.pPos, guard.pos, 0.55);
        _lookGoal.y = 1.55;
      } else {
        _camGoal.set(this.pPos.x * 0.65, 3.5 * Math.max(0.62, zoom * 0.95), this.pPos.z + 6.4 * zoom);
        _lookGoal.set(this.pPos.x * 0.4, 1.7, this.pPos.z - 6.5);
      }
    } else {
      const zoom = Math.max(0.28, this.cameraZoom);
      _v1.subVectors(this.bPos, this.pPos);
      const dist = Math.max(0.5, _v1.length());
      _v1.y = 0;
      _v1.normalize();

      _v2.set(-_v1.z, 0, _v1.x);
      const baseBack = THREE.MathUtils.clamp(6.2 + dist * 0.2 + this.bPos.y * 0.6, 6.2, 13.0);
      const camBack = baseBack * zoom;
      _camGoal
        .copy(this.pPos)
        .addScaledVector(_v1, -camBack)
        .addScaledVector(_v2, 1.35 * Math.min(1.8, zoom));
      _camGoal.y = (3.25 + dist * 0.08 + this.bPos.y * 0.12) * Math.max(0.65, zoom * 0.95);

      _lookGoal.lerpVectors(this.pPos, this.bPos, 0.56);
      _lookGoal.y = 1.65 + this.bPos.y * 0.42;
    }

    if (!this.trailerActive) {
      const dampRate = isFirstPerson ? 18 : 7.5;
      this.cameraPosCurrent.x = THREE.MathUtils.damp(this.cameraPosCurrent.x, _camGoal.x, dampRate, dt);
      this.cameraPosCurrent.y = THREE.MathUtils.damp(this.cameraPosCurrent.y, _camGoal.y, dampRate, dt);
      this.cameraPosCurrent.z = THREE.MathUtils.damp(this.cameraPosCurrent.z, _camGoal.z, dampRate, dt);

      this.cameraLookCurrent.x = THREE.MathUtils.damp(this.cameraLookCurrent.x, _lookGoal.x, isFirstPerson ? 20 : 9, dt);
      this.cameraLookCurrent.y = THREE.MathUtils.damp(this.cameraLookCurrent.y, _lookGoal.y, isFirstPerson ? 20 : 9, dt);
      this.cameraLookCurrent.z = THREE.MathUtils.damp(this.cameraLookCurrent.z, _lookGoal.z, isFirstPerson ? 20 : 9, dt);
    }

    const targetFov = this.trailerActive
      ? this.trailerShotKind === 'dragon_reveal'
        ? 46
        : 48
      : this.inventoryInspectMode
      ? 42
      : isFirstPerson
      ? 70
      : this.bAction === 'dashExecute' || this.pAction === 'dodge'
      ? 61
      : this.cameraZoom > 2.2
      ? 62
      : 54;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.cameraPosCurrent);
    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 14, dt);
    }
    this.camera.lookAt(this.cameraLookCurrent);
  }

  private emitHud(): void {
    const riposteReady =
      this.bAction === 'staggered' && this.pPos.distanceTo(this.bPos) < 4.35 && this.phase === 'fighting';
    const enemiesRemaining = this.levelGuards.filter((g) => g.action !== 'dead').length;
    const nearBonfire =
      this.phase === 'exploring' && this.pPos.distanceTo(this.arena.bonfirePos) < 5.5;
    const gateZ = this.arena.arenaRadius - 0.3;
    const nearFogGate = this.phase === 'exploring' && this.pPos.z <= gateZ + 5.0;

    const bossName = this.playerIsZombie
      ? `AI Knight #${Math.max(1, this.aiKnightWave)}`
      : this.activeBossConfig.id === 'drakath'
      ? this.bMountStage === 'rider'
        ? 'Kaelen'
        : 'Drakath'
      : this.activeBossConfig.name;
    const bossTitle = this.playerIsZombie
      ? 'Your Former Self · Defeat Him for the Cure Liquid'
      : this.activeBossConfig.id === 'drakath'
      ? this.bMountStage === 'rider'
        ? 'The Wyrm-Rider (Stage II · Dismounted)'
        : 'Four-Eyed Dragon (Stage I · Mounted)'
      : this.activeBossConfig.title;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      activeBossId: this.activeBossConfig.id,
      zoneName: this.playerIsZombie ? 'Plague Mire · Rotmaw Transformation' : this.activeBossConfig.zoneName,
      levelNumber: this.activeBossConfig.levelNumber,
      isGauntlet: this.isGauntlet,
      gauntletIndex: this.gauntletIndex,
      playerHp: Math.round(this.pHp),
      playerMaxHp: this.pMaxHp,
      playerStamina: Math.round(this.pStamina),
      playerMaxStamina: this.pMaxStamina,
      flasks: this.flasks,
      maxFlasks: this.maxFlasks,
      bossHp: Math.round(this.bHp),
      bossMaxHp: this.bMaxHp,
      bossPosture: Math.round(this.bPosture),
      bossMaxPosture: this.bMaxPosture,
      bossName,
      bossTitle,
      bossPhase2: this.bPhase2,
      bossStaggered: this.bAction === 'staggered',
      bossMoveWarning: this.bMoveWarning,
      lockOn: this.lockOn,
      isGuarding: this.guardHeld,
      riposteReady,
      isMinigunEquipped: this.playerIsZombie ? false : this.knightStats.isMinigun,
      musicEnabled: combatAudio.isMusicEnabled(),
      enemiesRemaining,
      enemiesTotal: this.levelGuardsTotal,
      nearBonfire,
      nearFogGate,
      elapsedTime: this.elapsedTime,
      parries: this.parries,
      dodges: this.dodges,
      hitsLanded: this.hitsLanded,
      damageTaken: this.damageTaken,
      callout: this.currentCallout,
      oilBuffSec: this.oilBuffSec,
      ironbarkBuffSec: this.ironbarkBuffSec,
      tonicBuffSec: this.tonicBuffSec,
      mushroomHitsRemaining: this.mushroomHitsRemaining,
      bowCooldownSec: this.bowCooldownSec,
      zombieBites: this.zombieBites,
      playerIsZombie: this.playerIsZombie,
      aiKnightLevelName: this.playerIsZombie
        ? `AI Knight #${Math.max(1, this.aiKnightWave)}`
        : null,
      cureLiquidDropped: this.cureLiquidDropped,
      nearCureLiquid: this.cureLiquidDropped && this.pPos.distanceTo(this.cureLiquidPos) <= 3.6,
      nextAiKnightSec: this.cureLiquidDropped && this.bAction === 'dead' ? Math.max(0, Math.ceil(this.nextAiKnightTimer)) : 0,
      aiKnightWave: this.aiKnightWave,
      cameraZoom: this.cameraZoom,
      comboCount: this.comboCount,
      comboTimerPct: Math.max(0, Math.min(100, (this.comboTimer / 4.0) * 100)),
      comboBonusPct: Math.min(25, Math.floor(this.comboCount / 2) * 5),
      damageFlash: this.damageFlash,
      damageNumbers: this.damageNumbers.map(({ life: _l, ...rest }) => rest),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearLevelGuards();
    this.clearFallenDragon();
    this.resetZombieCurse();
    this.clearArrows();
    this.clearBullets();
    this.arena.dispose();
    this.textures.dispose();
    this.pmremTexture.dispose();
    this.playerTrail.dispose();
    this.bossTrail.dispose();
    this.dashTelegraph.geometry.dispose();
    this.dashTelegraphMat.dispose();
    this.shockwaveRing.geometry.dispose();
    this.shockwaveMat.dispose();
    this.dragonFireOuter.geometry.dispose();
    this.dragonFireOuterMat.dispose();
    this.dragonFireCore.geometry.dispose();
    this.dragonFireCoreMat.dispose();
    this.particleGeo.dispose();
    (this.particlePoints.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
