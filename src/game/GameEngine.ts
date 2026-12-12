import * as THREE from 'three';
import {
  BOT_NAMES,
  CONFIG,
  M1_COMBOS,
  MODES,
  ModeConfig,
  PlayerLoadout,
  SKILLS,
  SKILL_BY_ID,
  SkillDef,
  TEAMS,
  WEAPON_BY_ID,
  WEAPONS,
} from './data';
import { sound } from './sound';
import {
  ArenaRefs,
  FighterRig,
  LobbyRefs,
  applyAuraToRig,
  applyWeaponToRig,
  buildArena,
  buildLobby,
  createFighterRig,
  updateFighterLabel,
} from './worldBuilder';

export type ModalType = 'shop' | 'gacha' | 'donate' | 'leaderboard' | null;

export interface HudState {
  mode: 'lobby' | 'match';
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  blocking: boolean;
  stunned: boolean;
  buffActive: boolean;
  nearPrompt: { kind: 'shop' | 'gacha' | 'donate' | 'pad'; label: string; modeId?: ModeConfig['id'] } | null;
  queueCountdown: { modeName: string; secondsLeft: number } | null;
  cooldowns: {
    dash: number;
    s1: number;
    s2: number;
    s3: number;
    ult: number;
  };
  matchInfo: {
    modeName: string;
    round: number;
    maxRounds: number;
    scoreA: number;
    scoreB: number;
    teamAAlive: number;
    teamBAlive: number;
    spectating: boolean;
  } | null;
}

export interface ClashUiState {
  active: boolean;
  value: number; // 0..1 (player is > 0.5)
  timeLeft: number;
  playerName: string;
  enemyName: string;
  playerSkill: string;
  enemySkill: string;
  playerColor: string;
  enemyColor: string;
}

export interface ComicPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  dmg?: number;
  color: string;
}

export interface CutInData {
  id: number;
  name: string;
  skillName: string;
  icon: string;
  color: string;
  color2: string;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onToast: (text: string, color?: string) => void;
  onBanner: (title: string, sub?: string, durationMs?: number) => void;
  onFeed: (text: string, color?: string) => void;
  onCutIn: (data: CutInData) => void;
  onPopup: (popup: ComicPopup) => void;
  onClashUpdate: (clash: ClashUiState) => void;
  onOpenModal: (modal: Exclude<ModalType, null>) => void;
  onMatchReward: (coins: number, won: boolean, kos: number) => void;
  onDummyHitCoin: (coins: number) => void;
}

interface FighterEntity {
  id: string;
  name: string;
  isPlayer: boolean;
  isDummy: boolean;
  team: 'A' | 'B' | 'N';
  rig: FighterRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  onGround: boolean;
  hp: number;
  maxHp: number;
  energy: number;
  alive: boolean;
  blocking: boolean;
  counterUntil: number;
  stunUntil: number;
  busyUntil: number;
  iframeUntil: number;
  buffUntil: number;
  buffDmgMul: number;
  buffSpeedBonus: number;
  m1Step: number;
  lastM1At: number;
  cooldowns: Record<string, number>;
  loadout: PlayerLoadout;
  animKind: 'idle' | 'run' | 'm1' | 'skill' | 'block' | 'stun' | 'clash';
  animTimer: number;
  animDur: number;
  aiThinkAt: number;
  aiMoveDir: THREE.Vector3;
  homePos: THREE.Vector3;
  dummyRegenAt: number;
  ringOutGraceUntil: number;
  lastHitBy: string | null;
}

interface Projectile {
  owner: FighterEntity;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  traveled: number;
  maxRange: number;
  radius: number;
  dmg: number;
  stun: number;
  kb: number;
  up: number;
  pierce: boolean;
  explode: number;
  color: string;
  color2: string;
  mesh: THREE.Object3D;
  hitIds: Set<string>;
}

interface ActiveZone {
  owner: FighterEntity;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  radius: number;
  moveSpeed: number;
  pullSpeed: number;
  dmg: number;
  stun: number;
  tickInterval: number;
  nextTick: number;
  endAt: number;
  color: string;
  mesh: THREE.Object3D;
}

interface VfxItem {
  mesh: THREE.Object3D;
  age: number;
  life: number;
  update: (u: number, dt: number) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private lobby: LobbyRefs;
  private arena: ArenaRefs;
  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;

  private fighters: FighterEntity[] = [];
  private player!: FighterEntity;
  private projectiles: Projectile[] = [];
  private zones: ActiveZone[] = [];
  private vfx: VfxItem[] = [];

  // Camera & Controls
  private camYaw = Math.PI;
  private camPitch = 0.36;
  private camDist = 20;
  private camShake = 0;
  private isDraggingCam = false;
  private lastMouse = { x: 0, y: 0 };
  private keys = new Set<string>();
  private virtualMove = new THREE.Vector2(0, 0);
  private virtualRun = false;

  // Game Mode & Match State
  private mode: 'lobby' | 'match' = 'lobby';
  private activeQueueMode: ModeConfig | null = null;
  private queueEndAt = 0;
  private matchState: {
    mode: ModeConfig;
    round: number;
    maxRounds: number;
    scoreA: number;
    scoreB: number;
    roundEnded: boolean;
    roundFreezeUntil: number;
    matchKos: number;
  } | null = null;

  // Power Clash (Adu Kekuatan!)
  private clash: {
    active: boolean;
    a: FighterEntity;
    b: FighterEntity;
    skA: SkillDef;
    skB: SkillDef;
    v: number;
    endAt: number;
    beamA: THREE.Mesh;
    beamB: THREE.Mesh;
    core: THREE.Mesh;
    ring: THREE.Mesh;
    lastAiPress: number;
    lastPlayerPress: number;
    fxTimer: number;
  } | null = null;

  private popupSeq = 1;
  private cutinSeq = 1;
  private lastHudPush = 0;
  private lastFlashTime = 0;
  private modalOpen = false;
  private dummyHitCounter = 0;

  constructor(container: HTMLElement, initialProfile: { name: string; loadout: PlayerLoadout }, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88ceff);
    this.scene.fog = new THREE.FogExp2(0x9ad8ff, 0.0022);

    this.camera = new THREE.PerspectiveCamera(
      58,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      650
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    // Sunlit Daytime Lighting (ClockTime 13.5)
    const hemi = new THREE.HemisphereLight(0xdff4ff, 0x5c7c48, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7e2, 1.35);
    sun.position.set(70, 125, 60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 320;
    const d = 95;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    this.lobby = buildLobby(this.scene);
    this.arena = buildArena(this.scene, new THREE.Vector3(380, 30, 0));
    this.arena.group.visible = false;

    this.spawnPlayer(initialProfile.name, initialProfile.loadout);
    this.spawnLobbyDummies();

    this.bindEvents();
    this.animate();
  }

  private spawnPlayer(name: string, loadout: PlayerLoadout): void {
    const rig = createFighterRig({
      name,
      titleId: loadout.title,
      torsoColor: 0x3c96ff,
      weaponId: loadout.weapon,
      auraId: loadout.aura,
    });
    this.scene.add(rig.root);

    this.player = {
      id: 'player',
      name,
      isPlayer: true,
      isDummy: false,
      team: 'A',
      rig,
      pos: new THREE.Vector3(0, 1, 0),
      vel: new THREE.Vector3(),
      yaw: Math.PI,
      onGround: true,
      hp: CONFIG.MAX_HP,
      maxHp: CONFIG.MAX_HP,
      energy: 0,
      alive: true,
      blocking: false,
      counterUntil: 0,
      stunUntil: 0,
      busyUntil: 0,
      iframeUntil: 0,
      buffUntil: 0,
      buffDmgMul: 1,
      buffSpeedBonus: 0,
      m1Step: 0,
      lastM1At: 0,
      cooldowns: {},
      loadout: { ...loadout },
      animKind: 'idle',
      animTimer: 0,
      animDur: 0.4,
      aiThinkAt: 0,
      aiMoveDir: new THREE.Vector3(),
      homePos: new THREE.Vector3(0, 1, 0),
      dummyRegenAt: 0,
      ringOutGraceUntil: 0,
      lastHitBy: null,
    };
    this.fighters.push(this.player);
    this.refreshFighterVisual(this.player);
  }

  private spawnLobbyDummies(): void {
    this.lobby.dummySpawns.forEach((sp, i) => {
      const rig = createFighterRig({
        name: `Boneka #${i + 1}`,
        torsoColor: 0xff9a3c,
        headColor: 0xffe49e,
        limbColor: 0xb8743c,
        isDummy: true,
      });
      rig.root.position.copy(sp);
      this.scene.add(rig.root);

      const dummy: FighterEntity = {
        id: `dummy_${i + 1}`,
        name: `Boneka #${i + 1}`,
        isPlayer: false,
        isDummy: true,
        team: 'N',
        rig,
        pos: sp.clone(),
        vel: new THREE.Vector3(),
        yaw: Math.PI,
        onGround: true,
        hp: 100,
        maxHp: 100,
        energy: 0,
        alive: true,
        blocking: false,
        counterUntil: 0,
        stunUntil: 0,
        busyUntil: 0,
        iframeUntil: 0,
        buffUntil: 0,
        buffDmgMul: 1,
        buffSpeedBonus: 0,
        m1Step: 0,
        lastM1At: 0,
        cooldowns: {},
        loadout: { ...this.player.loadout },
        animKind: 'idle',
        animTimer: 0,
        animDur: 0.4,
        aiThinkAt: 0,
        aiMoveDir: new THREE.Vector3(),
        homePos: sp.clone(),
        dummyRegenAt: 0,
        ringOutGraceUntil: 0,
        lastHitBy: null,
      };
      this.fighters.push(dummy);
      updateFighterLabel(rig, dummy.name, '', dummy.hp, dummy.maxHp, 0, true, '#ffdf85');
    });
  }

  public syncProfile(name: string, loadout: PlayerLoadout): void {
    this.player.name = name;
    const oldWeapon = this.player.loadout.weapon;
    const oldAura = this.player.loadout.aura;
    this.player.loadout = { ...loadout };
    if (oldWeapon !== loadout.weapon) {
      applyWeaponToRig(this.player.rig, loadout.weapon);
    }
    if (oldAura !== loadout.aura) {
      applyAuraToRig(this.player.rig, loadout.aura);
    }
    this.refreshFighterVisual(this.player);
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.setBlocking(false);
    }
  }

  public setVirtualMove(x: number, y: number, running: boolean): void {
    this.virtualMove.set(x, y);
    this.virtualRun = running;
  }

  public triggerAction(action: 'm1' | 'dash' | 's1' | 's2' | 's3' | 'ult' | 'block_down' | 'block_up' | 'jump' | 'interact'): void {
    if (this.clash?.active) {
      if (action === 'm1' || action === 'jump' || action === 's1' || action === 'ult') {
        this.pressClash();
      }
      return;
    }

    switch (action) {
      case 'm1':
        this.performM1(this.player);
        break;
      case 'dash':
        this.performDash(this.player);
        break;
      case 's1':
      case 's2':
      case 's3':
      case 'ult':
        this.performSkill(this.player, action);
        break;
      case 'block_down':
        this.setBlocking(true);
        break;
      case 'block_up':
        this.setBlocking(false);
        break;
      case 'jump':
        if (this.player.onGround && this.now() >= this.player.stunUntil) {
          this.player.vel.y = 32;
          this.player.onGround = false;
        }
        break;
      case 'interact':
        this.handleInteract();
        break;
    }
  }

  public pressClash(): void {
    if (!this.clash?.active) return;
    const t = this.now();
    if (t - this.clash.lastPlayerPress < 0.045) return;
    this.clash.lastPlayerPress = t;
    this.clash.v = Math.min(1, this.clash.v + CONFIG.CLASH_STEP);
    this.camShake = Math.min(0.6, this.camShake + 0.14);
    sound.play('clashHit', 1 + Math.random() * 0.2, 0.25);
    if (this.clash.v >= 1) {
      this.finishClash(this.clash.a);
    }
  }

  public startQuickMatch(modeId: ModeConfig['id']): void {
    const m = MODES.find((x) => x.id === modeId) ?? MODES[2];
    if (this.mode === 'match') {
      this.returnToLobby();
    }
    this.beginMatch(m);
  }

  public teleportLobbyStation(station: 'training' | 'shop' | 'gacha' | 'donate' | 'spawn'): void {
    if (this.mode === 'match') {
      this.returnToLobby();
    }
    this.activeQueueMode = null;
    switch (station) {
      case 'training':
        this.player.pos.set(0, 1, 34);
        this.player.yaw = 0;
        break;
      case 'shop':
        this.player.pos.copy(this.lobby.shopPos).add(new THREE.Vector3(-8, 1, 0));
        this.player.yaw = Math.PI / 2;
        break;
      case 'gacha':
        this.player.pos.copy(this.lobby.gachaPos).add(new THREE.Vector3(-9, 1, -6));
        this.player.yaw = Math.PI * 0.25;
        break;
      case 'donate':
        this.player.pos.copy(this.lobby.donatePos).add(new THREE.Vector3(6, 1, 6));
        break;
      case 'spawn':
        this.player.pos.set(0, 1, 0);
        break;
    }
    this.player.vel.set(0, 0, 0);
  }

  private now(): number {
    return performance.now() / 1000;
  }

  private bindEvents(): void {
    const onKeyDown = (e: KeyboardEvent) => {
      if (this.modalOpen) return;
      const code = e.code;
      this.keys.add(code);

      if (this.clash?.active) {
        if (code === 'Space' || code === 'KeyE' || code === 'KeyF') {
          e.preventDefault();
          this.pressClash();
        }
        return;
      }

      if (code === 'Space') {
        e.preventDefault();
        this.triggerAction('jump');
      } else if (code === 'KeyJ') {
        this.triggerAction('m1');
      } else if (code === 'KeyQ') {
        this.triggerAction('dash');
      } else if (code === 'KeyE') {
        this.triggerAction('s1');
      } else if (code === 'KeyR') {
        this.triggerAction('s2');
      } else if (code === 'KeyT') {
        this.triggerAction('s3');
      } else if (code === 'KeyF') {
        this.triggerAction('ult');
      } else if (code === 'KeyG') {
        this.triggerAction('block_down');
      } else if (code === 'KeyB') {
        this.triggerAction('interact');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyG') {
        this.triggerAction('block_up');
      }
    };

    const canvas = this.renderer.domElement;
    const onMouseDown = (e: MouseEvent) => {
      if (this.modalOpen) return;
      if (e.button === 2) {
        this.isDraggingCam = true;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      } else if (e.button === 0) {
        if (this.clash?.active) {
          this.pressClash();
        } else if (e.shiftKey) {
          this.isDraggingCam = true;
          this.lastMouse = { x: e.clientX, y: e.clientY };
        } else {
          this.performM1(this.player);
        }
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!this.isDraggingCam) return;
      const dx = e.clientX - this.lastMouse.x;
      const dy = e.clientY - this.lastMouse.y;
      this.lastMouse = { x: e.clientX, y: e.clientY };
      this.camYaw -= dx * 0.007;
      this.camPitch = Math.max(0.08, Math.min(1.15, this.camPitch + dy * 0.006));
    };

    const onMouseUp = () => {
      this.isDraggingCam = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (this.modalOpen) return;
      this.camDist = Math.max(10, Math.min(34, this.camDist + e.deltaY * 0.015));
    };

    const onContext = (e: MouseEvent) => e.preventDefault();

    const onResize = () => {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('contextmenu', onContext);
    window.addEventListener('resize', onResize);

    // Store cleanup on instance
    (this as unknown as { _cleanup: () => void })._cleanup = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContext);
      window.removeEventListener('resize', onResize);
    };
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const cleanup = (this as unknown as { _cleanup?: () => void })._cleanup;
    if (cleanup) cleanup();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private getNearPrompt(): HudState['nearPrompt'] {
    if (this.mode !== 'lobby') return null;
    const p = this.player.pos;
    if (p.distanceTo(this.lobby.shopPos) < 13) {
      return { kind: 'shop', label: '🛒 Buka Toko Power [B]' };
    }
    if (p.distanceTo(this.lobby.gachaPos) < 13) {
      return { kind: 'gacha', label: '🎲 Buka Gacha Aura [B]' };
    }
    if (p.distanceTo(this.lobby.donatePos) < 11) {
      return { kind: 'donate', label: '💎 Donasi & Peringkat [B]' };
    }
    for (const pad of this.lobby.pads) {
      if (p.distanceTo(pad.center) < 11) {
        return { kind: 'pad', label: `⚔️ Masuk ${pad.mode.name} [B]`, modeId: pad.mode.id };
      }
    }
    return null;
  }

  private handleInteract(): void {
    const near = this.getNearPrompt();
    if (!near) return;
    sound.play('click');
    if (near.kind === 'shop') this.callbacks.onOpenModal('shop');
    else if (near.kind === 'gacha') this.callbacks.onOpenModal('gacha');
    else if (near.kind === 'donate') this.callbacks.onOpenModal('donate');
    else if (near.kind === 'pad' && near.modeId) {
      const m = MODES.find((x) => x.id === near.modeId);
      if (m) this.beginMatch(m);
    }
  }

  private setBlocking(on: boolean): void {
    if (!this.player.alive) return;
    const t = this.now();
    if (on && (t < this.player.busyUntil || t < this.player.stunUntil)) return;
    if (this.player.blocking !== on) {
      this.player.blocking = on;
      this.player.rig.shieldMesh.visible = on;
      if (on) sound.play('block', 1.2, 0.16);
    }
  }

  private beginMatch(mode: ModeConfig): void {
    this.activeQueueMode = null;
    this.mode = 'match';
    this.lobby.group.visible = false;
    this.arena.group.visible = true;

    // Hide dummies, remove old bots
    this.fighters.forEach((f) => {
      if (f.isDummy) f.rig.root.visible = false;
    });
    this.clearBots();
    this.clearProjectilesAndZones();

    const perTeam = mode.id === 'mix' ? 1 : mode.team;
    const usedNames = new Set<string>([this.player.name]);
    const pickBotName = () => {
      for (const n of BOT_NAMES) {
        if (!usedNames.has(n)) {
          usedNames.add(n);
          return n;
        }
      }
      return `Petarung${Math.floor(Math.random() * 90 + 10)}`;
    };

    // Spawn allied bots (Team A) if perTeam > 1
    for (let i = 1; i < perTeam; i++) {
      this.spawnBot(pickBotName(), 'A');
    }
    // Spawn enemy bots (Team B)
    for (let i = 0; i < perTeam; i++) {
      this.spawnBot(pickBotName(), 'B');
    }

    this.matchState = {
      mode,
      round: 1,
      maxRounds: 3,
      scoreA: 0,
      scoreB: 0,
      roundEnded: false,
      roundFreezeUntil: this.now() + 1.8,
      matchKos: 0,
    };

    this.setupRound();
  }

  private spawnBot(name: string, team: 'A' | 'B'): void {
    const skillPool = SKILLS.filter((s) => s.kind === 'skill');
    const ultPool = SKILLS.filter((s) => s.kind === 'ult');
    const randSkill = () => skillPool[Math.floor(Math.random() * skillPool.length)].id;
    const randUlt = () => ultPool[Math.floor(Math.random() * ultPool.length)].id;
    const randWeapon = WEAPONS[Math.floor(Math.random() * WEAPONS.length)].id;

    const loadout: PlayerLoadout = {
      s1: randSkill(),
      s2: randSkill(),
      s3: randSkill(),
      ult: randUlt(),
      weapon: randWeapon,
      title: 'petarung',
      aura: '',
    };

    const rig = createFighterRig({
      name,
      titleId: 'petarung',
      torsoColor: team === 'A' ? 0x3c96ff : 0xff4650,
      weaponId: loadout.weapon,
    });
    this.scene.add(rig.root);

    const bot: FighterEntity = {
      id: `bot_${team}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      isPlayer: false,
      isDummy: false,
      team,
      rig,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      yaw: 0,
      onGround: true,
      hp: CONFIG.MAX_HP,
      maxHp: CONFIG.MAX_HP,
      energy: 0,
      alive: true,
      blocking: false,
      counterUntil: 0,
      stunUntil: 0,
      busyUntil: 0,
      iframeUntil: 0,
      buffUntil: 0,
      buffDmgMul: 1,
      buffSpeedBonus: 0,
      m1Step: 0,
      lastM1At: 0,
      cooldowns: {},
      loadout,
      animKind: 'idle',
      animTimer: 0,
      animDur: 0.4,
      aiThinkAt: 0,
      aiMoveDir: new THREE.Vector3(),
      homePos: new THREE.Vector3(),
      dummyRegenAt: 0,
      ringOutGraceUntil: 0,
      lastHitBy: null,
    };
    this.fighters.push(bot);
  }

  private clearBots(): void {
    this.fighters = this.fighters.filter((f) => {
      if (!f.isPlayer && !f.isDummy) {
        this.scene.remove(f.rig.root);
        return false;
      }
      return true;
    });
  }

  private clearProjectilesAndZones(): void {
    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles = [];
    this.zones.forEach((z) => this.scene.remove(z.mesh));
    this.zones = [];
  }

  private setupRound(): void {
    if (!this.matchState) return;
    const t = this.now();
    this.matchState.roundEnded = false;
    this.matchState.roundFreezeUntil = t + 1.6;
    this.clearProjectilesAndZones();

    const teamA = this.fighters.filter((f) => !f.isDummy && f.team === 'A');
    const teamB = this.fighters.filter((f) => !f.isDummy && f.team === 'B');

    const placeTeam = (list: FighterEntity[], base: THREE.Vector3, faceYaw: number) => {
      list.forEach((f, idx) => {
        const lane = (idx - (list.length - 1) / 2) * 7.5;
        f.pos.copy(base).add(new THREE.Vector3(0, 1, lane));
        f.vel.set(0, 0, 0);
        f.yaw = faceYaw;
        f.hp = CONFIG.MAX_HP;
        f.energy = 0;
        f.alive = true;
        f.blocking = false;
        f.rig.shieldMesh.visible = false;
        f.rig.root.visible = true;
        f.stunUntil = 0;
        f.busyUntil = 0;
        f.cooldowns = {};
        f.buffUntil = 0;
        f.buffDmgMul = 1;
        f.buffSpeedBonus = 0;
        f.ringOutGraceUntil = t + 1.5;
        f.lastHitBy = null;
        this.refreshFighterVisual(f);
      });
    };

    placeTeam(teamA, this.arena.spawnA, Math.PI / 2);
    placeTeam(teamB, this.arena.spawnB, -Math.PI / 2);

    this.callbacks.onBanner(
      `RONDE ${this.matchState.round}`,
      `${this.matchState.mode.name} • BERSIAP!`,
      1600
    );
    sound.play('thunder', 1.1, 0.25);
    this.spawnLightning(this.arena.center, '#ffe664');
  }

  public returnToLobby(): void {
    this.clash = null;
    this.callbacks.onClashUpdate({
      active: false,
      value: 0.5,
      timeLeft: 0,
      playerName: '',
      enemyName: '',
      playerSkill: '',
      enemySkill: '',
      playerColor: '#3c96ff',
      enemyColor: '#ff4650',
    });

    this.mode = 'lobby';
    this.matchState = null;
    this.arena.group.visible = false;
    this.lobby.group.visible = true;
    this.clearBots();
    this.clearProjectilesAndZones();

    this.fighters.forEach((f) => {
      if (f.isDummy) {
        f.rig.root.visible = true;
        f.hp = f.maxHp;
        f.pos.copy(f.homePos);
        updateFighterLabel(f.rig, f.name, '', f.hp, f.maxHp, 0, true, '#ffdf85');
      }
    });

    this.player.alive = true;
    this.player.hp = CONFIG.MAX_HP;
    this.player.energy = 0;
    this.player.pos.set(0, 1, 0);
    this.player.vel.set(0, 0, 0);
    this.player.cooldowns = {};
    this.player.rig.root.visible = true;
    this.refreshFighterVisual(this.player);
  }

  private refreshFighterVisual(f: FighterEntity): void {
    if (f.isDummy) {
      updateFighterLabel(f.rig, f.name, '', f.hp, f.maxHp, 0, true, '#ffdf85');
    } else {
      const col = this.mode === 'match' ? TEAMS[f.team === 'B' ? 'B' : 'A'].color : '#ffffff';
      updateFighterLabel(f.rig, f.name, f.loadout.title, f.hp, f.maxHp, f.energy, false, col);
    }
  }

  private getValidTargets(attacker: FighterEntity): FighterEntity[] {
    if (this.mode === 'lobby') {
      return attacker.isPlayer ? this.fighters.filter((f) => f.isDummy && f.alive) : [];
    }
    return this.fighters.filter(
      (f) => !f.isDummy && f.alive && f.team !== attacker.team && f !== attacker
    );
  }

  private findBestTarget(attacker: FighterEntity, range: number, minDot = -0.3): FighterEntity | null {
    const look = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
    let best: FighterEntity | null = null;
    let bestDist = Infinity;
    for (const tg of this.getValidTargets(attacker)) {
      const rel = tg.pos.clone().sub(attacker.pos);
      const flat = new THREE.Vector3(rel.x, 0, rel.z);
      const dist = flat.length();
      if (dist <= range && Math.abs(rel.y) < 11) {
        const dot = dist > 0.1 ? look.dot(flat.clone().normalize()) : 1;
        if (dot >= minDot && dist < bestDist) {
          best = tg;
          bestDist = dist;
        }
      }
    }
    return best;
  }

  private performM1(attacker: FighterEntity): void {
    if (!attacker.alive || this.clash?.active) return;
    const t = this.now();
    if (t < attacker.stunUntil || t < attacker.busyUntil) return;
    if (this.matchState && t < this.matchState.roundFreezeUntil) return;

    if (attacker.blocking) {
      attacker.blocking = false;
      attacker.rig.shieldMesh.visible = false;
    }

    const w = WEAPON_BY_ID[attacker.loadout.weapon] ?? WEAPONS[0];
    const combo = M1_COMBOS[w.style];
    if (t - attacker.lastM1At > combo.reset) {
      attacker.m1Step = 0;
    }
    const step = combo.steps[attacker.m1Step % combo.steps.length];
    const isFinal = (attacker.m1Step % combo.steps.length) === combo.steps.length - 1;
    attacker.m1Step++;
    attacker.lastM1At = t;

    const dur = step.dur / w.spd;
    attacker.busyUntil = t + dur * 0.85;
    attacker.animKind = 'm1';
    attacker.animTimer = 0;
    attacker.animDur = dur;

    sound.play(w.style === 'heavy' ? 'heavy' : 'swing', w.spd, 0.22);

    // Slight forward lunge
    const look = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
    attacker.vel.addScaledVector(look, 10);

    // Hit check
    const range = step.range + w.range;
    const hitTargets = this.getValidTargets(attacker).filter((tg) => {
      const rel = tg.pos.clone().sub(attacker.pos);
      const dist = new THREE.Vector2(rel.x, rel.z).length();
      if (dist > range || Math.abs(rel.y) > 7) return false;
      if (dist < 1.5) return true;
      const dir = new THREE.Vector3(rel.x, 0, rel.z).normalize();
      return look.dot(dir) > 0.1;
    });

    if (hitTargets.length > 0) {
      const tg = hitTargets[0];
      const dmg = Math.round(step.dmg * w.dmg);
      const word = isFinal
        ? CONFIG.COMIC_WORDS[Math.floor(Math.random() * CONFIG.COMIC_WORDS.length)]
        : undefined;
      this.applyDamage(attacker, tg, {
        dmg,
        stun: step.stun,
        kb: step.kb,
        up: step.up ?? 0,
        text: word,
        from: attacker.pos.clone(),
        power: isFinal ? 1.8 : 1,
      });
    }
  }

  private performDash(attacker: FighterEntity): void {
    if (!attacker.alive || this.clash?.active) return;
    const t = this.now();
    if (t < attacker.stunUntil || t < attacker.busyUntil) return;
    if ((attacker.cooldowns.dash ?? 0) > t) return;
    if (this.matchState && t < this.matchState.roundFreezeUntil) return;

    attacker.cooldowns.dash = t + CONFIG.DASH_CD;
    attacker.busyUntil = t + 0.28;
    attacker.iframeUntil = t + 0.22;

    const dir = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
    attacker.vel.x = dir.x * CONFIG.DASH_SPEED;
    attacker.vel.z = dir.z * CONFIG.DASH_SPEED;

    sound.play('dash', 1, 0.22);
    this.spawnRing(attacker.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), '#78e6ff', 1, 5.5, 0.3);
  }

  private performSkill(attacker: FighterEntity, slot: 's1' | 's2' | 's3' | 'ult'): boolean {
    if (!attacker.alive || this.clash?.active) return false;
    const t = this.now();
    if (t < attacker.stunUntil || t < attacker.busyUntil) return false;
    if (this.matchState && t < this.matchState.roundFreezeUntil) return false;

    const skillId = attacker.loadout[slot];
    const sk = SKILL_BY_ID[skillId];
    if (!sk) return false;
    if ((attacker.cooldowns[slot] ?? 0) > t) return false;

    if (this.mode === 'lobby' && attacker.isPlayer) {
      if (attacker.pos.distanceTo(this.lobby.trainingPos) > 34) {
        this.callbacks.onToast('Skill hanya bisa di AREA LATIHAN (dekat boneka) 🥊', '#ffc85a');
        return false;
      }
    }

    if (sk.kind === 'ult') {
      if (attacker.energy < CONFIG.MAX_ENERGY && !(this.mode === 'lobby' && attacker.isPlayer)) {
        if (attacker.isPlayer) {
          this.callbacks.onToast('Energi belum penuh (100%) untuk ULTI! ⚡', '#ff8282');
        }
        return false;
      }
      if (this.mode === 'match') attacker.energy = 0;
      else attacker.energy = Math.max(0, attacker.energy - 50);

      if (attacker.isPlayer) {
        this.callbacks.onCutIn({
          id: this.cutinSeq++,
          name: attacker.name,
          skillName: sk.name.toUpperCase(),
          icon: sk.icon,
          color: sk.color,
          color2: sk.color2,
        });
        sound.play('cutin', 1, 0.32);
      }
    }

    attacker.cooldowns[slot] = t + sk.cd;
    attacker.busyUntil = t + Math.min(0.65, sk.dur * 0.65);
    attacker.animKind = 'skill';
    attacker.animTimer = 0;
    attacker.animDur = Math.min(0.75, sk.dur);
    attacker.blocking = false;
    attacker.rig.shieldMesh.visible = false;

    // Auto-face nearest target in range
    const tg = this.findBestTarget(attacker, 42, -0.5);
    if (tg) {
      const dx = tg.pos.x - attacker.pos.x;
      const dz = tg.pos.z - attacker.pos.z;
      attacker.yaw = Math.atan2(dx, dz);
    }

    // Check if an enemy in battle ALSO triggers a skill or we can clash!
    if (this.mode === 'match' && this.tryTriggerPowerClash(attacker, sk)) {
      return true;
    }

    this.executeSkillArch(attacker, sk, tg);
    return true;
  }

  private tryTriggerPowerClash(attacker: FighterEntity, sk: SkillDef): boolean {
    if (this.clash?.active || sk.arch === 'buff' || sk.arch === 'counter') return false;
    // Clash happens in Battle Mode when player and an enemy are facing each other within 38 units & enemy is ready (28% chance on skill or 55% on ult)
    const opponent = attacker.isPlayer
      ? this.findBestTarget(attacker, 38, 0.1)
      : this.player.alive && attacker.team !== this.player.team && attacker.pos.distanceTo(this.player.pos) < 34
      ? this.player
      : null;
    if (!opponent || !opponent.alive || opponent.isDummy) return false;
    if (this.now() < opponent.stunUntil) return false;

    const chance = sk.kind === 'ult' ? 0.52 : 0.22;
    if (Math.random() > chance) return false;

    const a = attacker.isPlayer ? attacker : opponent;
    const b = attacker.isPlayer ? opponent : attacker;
    const skA = attacker.isPlayer ? sk : SKILL_BY_ID[a.loadout.s1] ?? sk;
    const skB = attacker.isPlayer ? SKILL_BY_ID[b.loadout.ult] ?? sk : sk;

    this.startClash(a, b, skA, skB);
    return true;
  }

  private startClash(a: FighterEntity, b: FighterEntity, skA: SkillDef, skB: SkillDef): void {
    const t = this.now();
    // Face each other
    const dirAB = b.pos.clone().sub(a.pos);
    dirAB.y = 0;
    if (dirAB.lengthSq() < 0.01) dirAB.set(1, 0, 0);
    dirAB.normalize();

    const mid = a.pos.clone().add(b.pos).multiplyScalar(0.5);
    a.pos.copy(mid).addScaledVector(dirAB, -12);
    b.pos.copy(mid).addScaledVector(dirAB, 12);
    a.vel.set(0, 0, 0);
    b.vel.set(0, 0, 0);
    a.yaw = Math.atan2(dirAB.x, dirAB.z);
    b.yaw = Math.atan2(-dirAB.x, -dirAB.z);
    a.animKind = 'clash';
    b.animKind = 'clash';

    const mkBeam = (col: string) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 1, 16),
        new THREE.MeshBasicMaterial({ color: col })
      );
      this.scene.add(m);
      return m;
    };

    const beamA = mkBeam(skA.color2);
    const beamB = mkBeam(skB.color2);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    this.scene.add(core);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 3.3, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe664, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    this.scene.add(ring);

    this.clash = {
      active: true,
      a,
      b,
      skA,
      skB,
      v: 0.5,
      endAt: t + CONFIG.CLASH_DURATION,
      beamA,
      beamB,
      core,
      ring,
      lastAiPress: t,
      lastPlayerPress: 0,
      fxTimer: 0,
    };

    sound.play('beam', 1, 0.32);
    this.callbacks.onBanner('⚡ ADU KEKUATAN! ⚡', 'SPAM KLIK / SPASI TERUS!', 1400);
    this.pushClashUi();
  }

  private finishClash(winner: FighterEntity): void {
    if (!this.clash) return;
    const { a, b, beamA, beamB, core, ring } = this.clash;
    const loser = winner === a ? b : a;
    const mid = core.position.clone();

    this.scene.remove(beamA);
    this.scene.remove(beamB);
    this.scene.remove(core);
    this.scene.remove(ring);
    this.clash = null;

    this.callbacks.onClashUpdate({
      active: false,
      value: 0.5,
      timeLeft: 0,
      playerName: '',
      enemyName: '',
      playerSkill: '',
      enemySkill: '',
      playerColor: '#3c96ff',
      enemyColor: '#ff4650',
    });

    a.animKind = 'idle';
    b.animKind = 'idle';
    a.busyUntil = this.now() + 0.3;
    b.busyUntil = this.now() + 0.3;

    sound.play('explode', 0.9, 0.4);
    this.camShake = 1.2;
    this.spawnRing(mid, '#fff078', 2, 22, 0.5);
    this.spawnExplosion(mid, '#ffaa3c', 7);

    winner.energy = Math.min(CONFIG.MAX_ENERGY, winner.energy + 25);
    this.applyDamage(winner, loser, {
      dmg: 28,
      stun: 1.1,
      kb: 88,
      up: 42,
      text: 'KALAH ADU!',
      from: winner.pos.clone(),
      unblockable: true,
      power: 3,
    });
  }

  private executeSkillArch(attacker: FighterEntity, sk: SkillDef, tg: FighterEntity | null): void {
    const look = new THREE.Vector3(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
    const p = sk.p;

    switch (sk.arch) {
      case 'proj': {
        sound.play('swing', 0.85, 0.25);
        const speed = Number(p.speed ?? 80);
        const maxRange = Number(p.range ?? 60);
        const size = Number(p.size ?? 3.5);
        const radius = Number(p.radius ?? 3);
        const shape = String(p.shape ?? 'fire');

        const mesh = new THREE.Group();
        const geo =
          shape === 'spear'
            ? new THREE.ConeGeometry(size * 0.32, size * 1.4, 8)
            : shape === 'crescent'
            ? new THREE.TorusGeometry(size * 0.55, size * 0.14, 8, 16, Math.PI)
            : new THREE.SphereGeometry(size * 0.52, 14, 14);
        const mat = new THREE.MeshBasicMaterial({ color: sk.color2 });
        const m = new THREE.Mesh(geo, mat);
        if (shape === 'spear') m.rotation.x = Math.PI / 2;
        if (shape === 'crescent') m.rotation.x = Math.PI / 2;
        mesh.add(m);
        const inner = new THREE.Mesh(
          new THREE.SphereGeometry(size * 0.3, 10, 10),
          new THREE.MeshBasicMaterial({ color: sk.color })
        );
        mesh.add(inner);

        const spawnPos = attacker.pos.clone().add(new THREE.Vector3(0, 2.8, 0)).addScaledVector(look, 2.2);
        mesh.position.copy(spawnPos);
        mesh.lookAt(spawnPos.clone().add(look));
        this.scene.add(mesh);

        this.projectiles.push({
          owner: attacker,
          pos: spawnPos,
          dir: look.clone(),
          speed,
          traveled: 0,
          maxRange,
          radius,
          dmg: sk.dmg,
          stun: Number(p.stun ?? 0.5),
          kb: Number(p.kb ?? 35),
          up: Number(p.up ?? 12),
          pierce: Boolean(p.pierce),
          explode: Number(p.explode ?? 0),
          color: sk.color,
          color2: sk.color2,
          mesh,
          hitIds: new Set(),
        });
        break;
      }

      case 'dashhit': {
        sound.play('thunder', 1.2, 0.25);
        const dist = Number(p.dist ?? 26);
        attacker.vel.x = look.x * dist * 2.5;
        attacker.vel.z = look.z * dist * 2.5;
        this.spawnRing(attacker.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), sk.color2, 1.5, 8, 0.35);
        for (const t2 of this.getValidTargets(attacker)) {
          if (t2.pos.distanceTo(attacker.pos) <= dist) {
            this.applyDamage(attacker, t2, {
              dmg: sk.dmg,
              stun: Number(p.stun ?? 0.5),
              kb: Number(p.kb ?? 40),
              up: Number(p.up ?? 10),
              text: 'ZAP!',
              from: attacker.pos.clone(),
              power: 1.5,
            });
          }
        }
        break;
      }

      case 'pull': {
        sound.play('chain', 1, 0.28);
        const target = tg ?? this.findBestTarget(attacker, Number(p.range ?? 32), 0.2);
        const endPos = target
          ? target.pos.clone().add(new THREE.Vector3(0, 2.5, 0))
          : attacker.pos.clone().addScaledVector(look, 24).add(new THREE.Vector3(0, 2.5, 0));
        this.spawnBeamLine(
          attacker.pos.clone().add(new THREE.Vector3(0, 2.5, 0)),
          endPos,
          sk.color,
          0.35,
          0.35
        );
        if (target) {
          const pullPos = attacker.pos.clone().addScaledVector(look, 5.5);
          target.pos.copy(pullPos);
          this.applyDamage(attacker, target, {
            dmg: sk.dmg,
            stun: Number(p.stun ?? 1.2),
            kb: 4,
            up: 6,
            text: 'TARIK!',
            from: attacker.pos.clone(),
            power: 1.4,
          });
        }
        break;
      }

      case 'slam':
      case 'leap': {
        sound.play('slam', 1, 0.32);
        if (tg && sk.arch === 'leap') {
          attacker.pos.lerp(tg.pos, 0.72);
        } else {
          attacker.vel.addScaledVector(look, Number(p.fwd ?? 22));
        }
        const radius = Number(p.radius ?? 12);
        this.spawnRing(attacker.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), sk.color2, 2, radius * 1.15, 0.48);
        this.spawnExplosion(attacker.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), sk.color2, radius * 0.6);
        this.camShake = Math.max(this.camShake, 0.7);
        for (const t2 of this.getValidTargets(attacker)) {
          if (t2.pos.distanceTo(attacker.pos) <= radius) {
            this.applyDamage(attacker, t2, {
              dmg: sk.dmg,
              stun: Number(p.stun ?? 0.8),
              kb: Number(p.kb ?? 35),
              up: Number(p.up ?? 45),
              text: 'DUAR!',
              from: attacker.pos.clone(),
              power: 2.2,
            });
          }
        }
        break;
      }

      case 'meteor': {
        sound.play('explode', 1.1, 0.28);
        const count = Math.min(10, Number(p.count ?? 8));
        const area = Number(p.area ?? 10);
        const dist = Number(p.dist ?? 18);
        const center = attacker.pos.clone().addScaledVector(look, dist);

        for (let i = 0; i < count; i++) {
          const rx = (Math.random() - 0.5) * area * 2;
          const rz = (Math.random() - 0.5) * area * 2;
          const impactPos = center.clone().add(new THREE.Vector3(rx, 0.5, rz));
          const startPos = impactPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 26, (Math.random() - 0.5) * 6));
          setTimeout(() => {
            if (this.disposed) return;
            this.spawnMeteorDrop(startPos, impactPos, sk.color2, Number(p.radius ?? 4) * 0.45);
            for (const t2 of this.getValidTargets(attacker)) {
              if (t2.pos.distanceTo(impactPos) <= Number(p.radius ?? 4.5) + 1.5) {
                this.applyDamage(attacker, t2, {
                  dmg: sk.dmg,
                  stun: Number(p.stun ?? 0.35),
                  kb: Number(p.kb ?? 12),
                  up: Number(p.up ?? 12),
                  from: impactPos,
                  power: 1.1,
                });
              }
            }
          }, i * 85);
        }
        break;
      }

      case 'aoe': {
        sound.play('explode', 1.0, 0.3);
        const radius = Number(p.radius ?? 14);
        const pull = Boolean(p.pull);
        this.spawnRing(attacker.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), sk.color2, 2, radius, 0.5);
        this.spawnExplosion(attacker.pos.clone().add(new THREE.Vector3(0, 2, 0)), sk.color, radius * 0.55);
        for (const t2 of this.getValidTargets(attacker)) {
          if (t2.pos.distanceTo(attacker.pos) <= radius) {
            if (pull) {
              const pullDir = attacker.pos.clone().sub(t2.pos).normalize();
              t2.pos.addScaledVector(pullDir, Math.min(8, t2.pos.distanceTo(attacker.pos) * 0.6));
            }
            this.applyDamage(attacker, t2, {
              dmg: sk.dmg * (pull ? 2.5 : 1),
              stun: Number(p.stun ?? 0.7),
              kb: pull ? 15 : Number(p.kb ?? 55),
              up: Number(p.up ?? 25),
              text: pull ? 'SEDOT!' : 'NOVA!',
              from: attacker.pos.clone(),
              power: 2,
            });
          }
        }
        break;
      }

      case 'teleport': {
        sound.play('dash', 1.4, 0.26);
        const target = tg ?? this.findBestTarget(attacker, Number(p.range ?? 30), -1);
        this.spawnExplosion(attacker.pos.clone().add(new THREE.Vector3(0, 2, 0)), sk.color2, 3.5);
        if (target) {
          const behind = new THREE.Vector3(Math.sin(target.yaw), 0, Math.cos(target.yaw)).multiplyScalar(-4.2);
          attacker.pos.copy(target.pos).add(behind);
          attacker.yaw = target.yaw;
          this.spawnExplosion(attacker.pos.clone().add(new THREE.Vector3(0, 2, 0)), sk.color, 3.5);
          this.applyDamage(attacker, target, {
            dmg: sk.dmg,
            stun: Number(p.stun ?? 0.6),
            kb: Number(p.kb ?? 35),
            up: 14,
            text: 'KILAT!',
            from: attacker.pos.clone(),
            power: 1.8,
          });
        } else {
          attacker.pos.addScaledVector(look, 18);
        }
        break;
      }

      case 'barrage': {
        const range = Number(p.range ?? 9);
        const hits = Math.min(6, Number(p.hits ?? 6));
        for (let i = 0; i < hits; i++) {
          setTimeout(() => {
            if (this.disposed || !attacker.alive) return;
            sound.play('hit', 1.1 + i * 0.08, 0.2);
            const front = attacker.pos.clone().addScaledVector(look, 3.5).add(new THREE.Vector3((Math.random() - 0.5) * 2.5, 2.2 + Math.random() * 1.5, (Math.random() - 0.5) * 2.5));
            this.spawnExplosion(front, sk.color, 1.8);
            const isEnd = i === hits - 1;
            for (const t2 of this.getValidTargets(attacker)) {
              if (t2.pos.distanceTo(attacker.pos) <= range + 2) {
                this.applyDamage(attacker, t2, {
                  dmg: isEnd ? Number(p.final ?? 7) : sk.dmg,
                  stun: 0.3,
                  kb: isEnd ? Number(p.kb ?? 40) : 4,
                  up: isEnd ? 22 : 2,
                  text: isEnd ? 'FINISH!' : undefined,
                  from: attacker.pos.clone(),
                  power: isEnd ? 2.0 : 0.8,
                });
              }
            }
          }, i * 85);
        }
        break;
      }

      case 'uppercut': {
        sound.play('heavy', 1.1, 0.28);
        const target = tg ?? this.findBestTarget(attacker, Number(p.range ?? 10), -0.2);
        this.spawnExplosion(attacker.pos.clone().addScaledVector(look, 3).add(new THREE.Vector3(0, 3, 0)), sk.color2, 4);
        if (target) {
          this.applyDamage(attacker, target, {
            dmg: sk.dmg,
            stun: Number(p.stun ?? 0.8),
            kb: Number(p.kb ?? 10),
            up: Number(p.up ?? 65),
            text: 'NAGA!',
            from: attacker.pos.clone(),
            power: 2.2,
          });
        }
        break;
      }

      case 'counter': {
        sound.play('block', 1.3, 0.25);
        attacker.counterUntil = this.now() + Number(p.window ?? 1.1);
        this.spawnRing(attacker.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), sk.color, 1.5, 5.5, 0.9);
        break;
      }

      case 'buff': {
        sound.play('charge', 1.2, 0.25);
        attacker.buffUntil = this.now() + Number(p.time ?? 7);
        attacker.buffDmgMul = Number(p.dmgMul ?? 1.25);
        attacker.buffSpeedBonus = Number(p.speed ?? 6);
        this.spawnRing(attacker.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), sk.color2, 1, 7, 0.45);
        if (attacker.isPlayer) {
          this.callbacks.onToast(`${sk.icon} ${sk.name} aktif!`, sk.color);
        }
        break;
      }

      case 'wave': {
        sound.play('slam', 1.15, 0.26);
        const steps = Number(p.steps ?? 5);
        const spacing = Number(p.spacing ?? 5.5);
        const radius = Number(p.radius ?? 4.5);
        for (let i = 1; i <= steps; i++) {
          setTimeout(() => {
            if (this.disposed) return;
            const wp = attacker.pos.clone().addScaledVector(look, i * spacing);
            this.spawnExplosion(wp.clone().add(new THREE.Vector3(0, 1.5, 0)), sk.color2, radius * 0.65);
            this.spawnRing(wp.clone().add(new THREE.Vector3(0, 0.6, 0)), sk.color, 1, radius, 0.35);
            for (const t2 of this.getValidTargets(attacker)) {
              if (t2.pos.distanceTo(wp) <= radius + 1.5) {
                this.applyDamage(attacker, t2, {
                  dmg: sk.dmg,
                  stun: Number(p.stun ?? 0.5),
                  kb: Number(p.kb ?? 25),
                  up: Number(p.up ?? 28),
                  from: attacker.pos.clone(),
                  power: 1.5,
                });
              }
            }
          }, i * 70);
        }
        break;
      }

      case 'zone': {
        sound.play('charge', 0.85, 0.25);
        const dist = Number(p.dist ?? 12);
        const radius = Number(p.radius ?? 8);
        const zPos = attacker.pos.clone().addScaledVector(look, dist);
        const mesh = new THREE.Group();
        const disc = new THREE.Mesh(
          new THREE.RingGeometry(1, radius, 28),
          new THREE.MeshBasicMaterial({ color: sk.color2, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
        );
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = 0.6;
        mesh.add(disc);
        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.45, radius * 0.2, 7, 16, 1, true),
          new THREE.MeshBasicMaterial({ color: sk.color, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
        );
        core.position.y = 3.5;
        mesh.add(core);
        mesh.position.copy(zPos);
        this.scene.add(mesh);

        this.zones.push({
          owner: attacker,
          pos: zPos,
          dir: look.clone(),
          radius,
          moveSpeed: Number(p.move ?? 0),
          pullSpeed: Number(p.pull ?? 0),
          dmg: sk.dmg,
          stun: Number(p.stun ?? 0.25),
          tickInterval: Number(p.tick ?? 0.3),
          nextTick: this.now(),
          endAt: this.now() + Number(p.time ?? 2.2),
          color: sk.color2,
          mesh,
        });
        break;
      }

      case 'grab': {
        const target = tg ?? this.findBestTarget(attacker, Number(p.range ?? 10), -0.2);
        if (target) {
          sound.play('heavy', 0.9, 0.3);
          this.spawnExplosion(target.pos.clone().add(new THREE.Vector3(0, 2, 0)), sk.color2, 4.5);
          this.applyDamage(attacker, target, {
            dmg: sk.dmg,
            stun: Number(p.stun ?? 1.0),
            kb: Number(p.kb ?? 70),
            up: Number(p.up ?? 55),
            text: 'BANTING!',
            from: attacker.pos.clone(),
            unblockable: true,
            power: 2.5,
          });
        } else {
          sound.play('swing', 0.8, 0.2);
        }
        break;
      }

      case 'beam': {
        sound.play('beam', 1, 0.36);
        const range = Number(p.range ?? 70);
        const start = attacker.pos.clone().add(new THREE.Vector3(0, 2.8, 0));
        const end = start.clone().addScaledVector(look, range);
        this.spawnBeamLine(start, end, sk.color2, 2.8, 0.75);
        this.spawnBeamLine(start, end, '#ffffff', 1.3, 0.75);
        this.camShake = Math.max(this.camShake, 1.0);
        for (const t2 of this.getValidTargets(attacker)) {
          const closest = this.closestPointOnSegment(t2.pos, start, end);
          if (t2.pos.distanceTo(closest) <= Number(p.width ?? 7)) {
            this.applyDamage(attacker, t2, {
              dmg: sk.dmg,
              stun: Number(p.stun ?? 1.2),
              kb: Number(p.kb ?? 70),
              up: Number(p.up ?? 50),
              text: 'MERIAM!!',
              from: attacker.pos.clone(),
              unblockable: true,
              power: 3,
            });
          }
        }
        break;
      }

      case 'multislash': {
        sound.play('cutin', 1.1, 0.32);
        const range = Number(p.range ?? 40);
        const end = attacker.pos.clone().addScaledVector(look, Math.min(28, range));
        for (let i = 0; i < 6; i++) {
          const pA = attacker.pos.clone().lerp(end, Math.random()).add(new THREE.Vector3((Math.random() - 0.5) * 8, 1 + Math.random() * 5, (Math.random() - 0.5) * 8));
          const pB = pA.clone().add(new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14));
          this.spawnBeamLine(pA, pB, sk.color2, 0.5, 0.65);
        }
        for (const t2 of this.getValidTargets(attacker)) {
          if (t2.pos.distanceTo(attacker.pos) <= range) {
            this.applyDamage(attacker, t2, {
              dmg: sk.dmg,
              stun: Number(p.stun ?? 1.4),
              kb: Number(p.kb ?? 60),
              up: Number(p.up ?? 40),
              text: 'GALAKSI!!',
              from: attacker.pos.clone(),
              unblockable: true,
              power: 3,
            });
          }
        }
        break;
      }

      case 'skychains': {
        sound.play('chain', 0.8, 0.34);
        const radius = Number(p.radius ?? 20);
        this.spawnRing(attacker.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), sk.color2, 3, radius, 0.9);
        for (const t2 of this.getValidTargets(attacker)) {
          if (t2.pos.distanceTo(attacker.pos) <= radius) {
            this.spawnBeamLine(t2.pos.clone().add(new THREE.Vector3(0, 26, 0)), t2.pos.clone(), sk.color, 0.6, 0.85);
            this.applyDamage(attacker, t2, {
              dmg: sk.dmg,
              stun: Number(p.stun ?? 2.2),
              kb: 4,
              up: Number(p.up ?? 30),
              text: 'TERKUNCI!',
              from: attacker.pos.clone(),
              unblockable: true,
              power: 2.8,
            });
          }
        }
        break;
      }

      case 'thunder': {
        sound.play('thunder', 0.9, 0.36);
        this.camShake = Math.max(this.camShake, 0.9);
        for (const t2 of this.getValidTargets(attacker)) {
          if (t2.pos.distanceTo(attacker.pos) <= Number(p.range ?? 90)) {
            this.spawnLightning(t2.pos.clone(), sk.color2);
            this.applyDamage(attacker, t2, {
              dmg: sk.dmg,
              stun: Number(p.stun ?? 1.0),
              kb: Number(p.kb ?? 20),
              up: Number(p.up ?? 40),
              text: 'PETIR DEWA!',
              from: attacker.pos.clone(),
              unblockable: true,
              power: 2.8,
            });
          }
        }
        break;
      }
    }
  }

  private applyDamage(
    attacker: FighterEntity,
    victim: FighterEntity,
    info: {
      dmg: number;
      stun: number;
      kb: number;
      up: number;
      text?: string;
      from: THREE.Vector3;
      unblockable?: boolean;
      power?: number;
    }
  ): void {
    if (!victim.alive) return;
    const t = this.now();
    if (t < victim.iframeUntil && !info.unblockable) return;

    // Counter stance!
    if (t < victim.counterUntil && !info.unblockable) {
      victim.counterUntil = 0;
      sound.play('block', 1.4, 0.3);
      this.spawnRing(victim.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), '#80ffff', 1, 9, 0.4);
      this.applyDamage(victim, attacker, {
        dmg: 16,
        stun: 0.9,
        kb: 52,
        up: 22,
        text: 'COUNTER!',
        from: victim.pos.clone(),
        unblockable: true,
        power: 2.2,
      });
      return;
    }

    let dmg = info.dmg * (t < attacker.buffUntil ? attacker.buffDmgMul : 1);
    const dir = victim.pos.clone().sub(info.from);
    dir.y = 0;
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(attacker.yaw), 0, Math.cos(attacker.yaw));
    else dir.normalize();

    let blocked = false;
    if (victim.blocking && !info.unblockable) {
      const look = new THREE.Vector3(Math.sin(victim.yaw), 0, Math.cos(victim.yaw));
      if (look.dot(dir.clone().negate()) > 0.1) {
        blocked = true;
        dmg *= CONFIG.BLOCK_REDUCE;
      }
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    victim.hp = Math.max(0, victim.hp - finalDmg);
    victim.lastHitBy = attacker.id;

    attacker.energy = Math.min(CONFIG.MAX_ENERGY, attacker.energy + finalDmg * CONFIG.ENERGY_DEALT);
    victim.energy = Math.min(CONFIG.MAX_ENERGY, victim.energy + finalDmg * CONFIG.ENERGY_TAKEN);

    sound.play(blocked ? 'block' : info.power && info.power >= 2 ? 'heavy' : 'hit', 1, 0.25);

    if (attacker.isPlayer || victim.isPlayer) {
      this.camShake = Math.min(1.1, this.camShake + (blocked ? 0.12 : (info.power ?? 1) * 0.22));
    }

    // Floating Comic Popup projected to screen
    this.emitScreenPopup(
      victim.pos.clone().add(new THREE.Vector3(0, 4.5, 0)),
      blocked ? 'BLOK!' : info.text ?? 'HIT!',
      finalDmg,
      blocked ? '#80d8ff' : '#ffd63c'
    );
    this.spawnExplosion(victim.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), blocked ? '#80d8ff' : '#ffcf48', 2.4);

    if (victim.isDummy) {
      victim.dummyRegenAt = t + 3.0;
      if (victim.hp <= 0) victim.hp = victim.maxHp;
      victim.vel.addScaledVector(dir, Math.min(28, info.kb * 0.45));
      victim.vel.y = Math.max(victim.vel.y, Math.min(22, info.up * 0.35));
      if (attacker.isPlayer) {
        this.dummyHitCounter++;
        if (this.dummyHitCounter % 6 === 0) {
          this.callbacks.onDummyHitCoin(5);
        }
      }
      this.refreshFighterVisual(victim);
      this.refreshFighterVisual(attacker);
      return;
    }

    if (victim.hp <= 0) {
      this.knockOut(victim, attacker, dir, false);
      return;
    }

    if (blocked) {
      victim.vel.addScaledVector(dir, 10);
    } else {
      victim.stunUntil = Math.max(victim.stunUntil, t + info.stun);
      victim.animKind = 'stun';
      victim.animTimer = 0;
      victim.animDur = info.stun;
      victim.vel.x = dir.x * info.kb * 0.72;
      victim.vel.z = dir.z * info.kb * 0.72;
      victim.vel.y = Math.max(victim.vel.y, info.up * 0.6);
      if (info.up > 8) victim.onGround = false;
    }

    this.refreshFighterVisual(victim);
    this.refreshFighterVisual(attacker);
  }

  private knockOut(victim: FighterEntity, attacker: FighterEntity | null, dir: THREE.Vector3, ringOut: boolean): void {
    if (!victim.alive) return;
    victim.alive = false;
    victim.blocking = false;
    victim.rig.shieldMesh.visible = false;
    victim.rig.root.visible = false;

    sound.play('ko', 1, 0.35);
    this.spawnExplosion(victim.pos.clone().add(new THREE.Vector3(0, 2, 0)), '#ff4c58', 6.5);
    this.spawnRing(victim.pos.clone().add(new THREE.Vector3(0, 1, 0)), '#ffffff', 1, 14, 0.5);

    if (attacker && attacker.isPlayer && this.matchState) {
      this.matchState.matchKos++;
    }

    this.callbacks.onFeed(
      ringOut
        ? `💨 ${victim.name} JATUH KELUAR ARENA!`
        : `💥 ${attacker ? attacker.name : 'Arena'} meng-KO ${victim.name}!`,
      ringOut ? '#ffbe5a' : '#ff6878'
    );

    this.checkRoundOver();
  }

  private checkRoundOver(): void {
    if (!this.matchState || this.matchState.roundEnded) return;
    const aliveA = this.fighters.filter((f) => !f.isDummy && f.team === 'A' && f.alive).length;
    const aliveB = this.fighters.filter((f) => !f.isDummy && f.team === 'B' && f.alive).length;
    if (aliveA > 0 && aliveB > 0) return;

    this.matchState.roundEnded = true;
    const winnerTeam: 'A' | 'B' = aliveA > 0 ? 'A' : 'B';
    if (winnerTeam === 'A') this.matchState.scoreA++;
    else this.matchState.scoreB++;

    const winNeeded = 2;
    const matchOver =
      this.matchState.scoreA >= winNeeded ||
      this.matchState.scoreB >= winNeeded ||
      this.matchState.round >= this.matchState.maxRounds;

    if (matchOver) {
      const playerWon = this.matchState.scoreA >= this.matchState.scoreB;
      const baseCoins = playerWon ? CONFIG.COIN_WIN : CONFIG.COIN_LOSE;
      const koCoins = this.matchState.matchKos * CONFIG.COIN_KO;
      const totalCoins = baseCoins + koCoins;

      this.callbacks.onBanner(
        playerWon ? '🏆 TIM BIRU MENANG!' : '💀 TIM MERAH MENANG!',
        `+${totalCoins} Koin (${this.matchState.matchKos} KO)`,
        2600
      );
      this.callbacks.onMatchReward(totalCoins, playerWon, this.matchState.matchKos);
      setTimeout(() => {
        if (!this.disposed && this.mode === 'match') {
          this.returnToLobby();
        }
      }, 2800);
    } else {
      this.callbacks.onBanner(
        winnerTeam === 'A' ? 'TIM BIRU MENANG RONDE!' : 'TIM MERAH MENANG RONDE!',
        'Bersiap untuk ronde berikutnya...',
        1800
      );
      this.matchState.round++;
      setTimeout(() => {
        if (!this.disposed && this.mode === 'match') {
          this.setupRound();
        }
      }, 2000);
    }
  }

  private emitScreenPopup(worldPos: THREE.Vector3, text: string, dmg: number | undefined, color: string): void {
    const p = worldPos.clone().project(this.camera);
    if (p.z > 1) return;
    const x = (p.x * 0.5 + 0.5) * this.container.clientWidth;
    const y = (-p.y * 0.5 + 0.5) * this.container.clientHeight;
    this.callbacks.onPopup({
      id: this.popupSeq++,
      x,
      y,
      text,
      dmg,
      color,
    });
  }

  private spawnRing(pos: THREE.Vector3, color: string, rStart: number, rEnd: number, life: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1.0, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.vfx.push({
      mesh,
      age: 0,
      life,
      update: (u) => {
        const s = rStart + (rEnd - rStart) * u;
        mesh.scale.setScalar(s);
        mesh.material.opacity = 0.9 * (1 - u);
      },
    });
  }

  private spawnExplosion(pos: THREE.Vector3, color: string, maxScale: number): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 14),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
    );
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.vfx.push({
      mesh,
      age: 0,
      life: 0.34,
      update: (u) => {
        const s = 0.5 + maxScale * Math.sin(u * Math.PI * 0.5);
        mesh.scale.setScalar(s);
        mesh.material.opacity = 0.85 * (1 - u);
      },
    });
  }

  private spawnBeamLine(start: THREE.Vector3, end: THREE.Vector3, color: string, radius: number, life: number): void {
    const dir = end.clone().sub(start);
    const len = Math.max(0.5, dir.length());
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, len, 12),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 })
    );
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.scene.add(mesh);
    this.vfx.push({
      mesh,
      age: 0,
      life,
      update: (u) => {
        const sc = 1 - u * 0.6;
        mesh.scale.set(sc, 1, sc);
        mesh.material.opacity = 0.92 * (1 - u);
      },
    });
  }

  private spawnLightning(pos: THREE.Vector3, color: string): void {
    const top = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 38, (Math.random() - 0.5) * 4));
    const mid = pos.clone().lerp(top, 0.5).add(new THREE.Vector3((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 5));
    this.spawnBeamLine(top, mid, color, 0.7, 0.32);
    this.spawnBeamLine(mid, pos, color, 0.7, 0.32);
    this.spawnRing(pos.clone().add(new THREE.Vector3(0, 0.7, 0)), color, 1, 9, 0.38);
  }

  private spawnMeteorDrop(start: THREE.Vector3, end: THREE.Vector3, color: string, size: number): void {
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(size),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 })
    );
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.vfx.push({
      mesh,
      age: 0,
      life: 0.24,
      update: (u) => {
        mesh.position.lerpVectors(start, end, u);
        mesh.rotation.x += 0.2;
        mesh.rotation.y += 0.25;
        if (u > 0.92) {
          this.spawnExplosion(end, color, size * 2.2);
        }
      },
    });
  }

  private closestPointOnSegment(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3 {
    const ab = b.clone().sub(a);
    const lenSq = ab.lengthSq();
    if (lenSq < 0.0001) return a.clone();
    const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / lenSq));
    return a.clone().addScaledVector(ab, t);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.now();

    // Animate Lobby Chest bobbing
    this.lobby.gachaChestGroup.position.y =
      this.lobby.gachaChestBaseY + Math.sin(t * 2.2) * 0.35;

    // Queue pad proximity auto-start in Lobby
    this.updateQueueLogic(t);

    // Update Clash or Fighters
    if (this.clash?.active) {
      this.updateClash(dt, t);
    } else {
      this.updatePlayerMovement(dt, t);
      this.updateBotsAI(dt, t);
    }

    this.updateFightersPhysicsAndAnim(dt, t);
    this.updateProjectiles(dt);
    this.updateZones(dt, t);
    this.updateVfx(dt);
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);

    if (t - this.lastHudPush > 0.06) {
      this.lastHudPush = t;
      this.pushHudState(t);
    }
  };

  private updateQueueLogic(t: number): void {
    if (this.mode !== 'lobby') return;
    let standingPad: ModeConfig | null = null;
    for (const pad of this.lobby.pads) {
      if (this.player.pos.distanceTo(pad.center) < 9.5) {
        standingPad = pad.mode;
        break;
      }
    }

    if (standingPad) {
      if (this.activeQueueMode?.id !== standingPad.id) {
        this.activeQueueMode = standingPad;
        this.queueEndAt = t + standingPad.countdown;
        sound.play('click', 1.2, 0.2);
      } else if (t >= this.queueEndAt) {
        this.beginMatch(standingPad);
      }
    } else {
      this.activeQueueMode = null;
    }
  }

  private updateClash(dt: number, t: number): void {
    const cl = this.clash;
    if (!cl) return;
    if (t >= cl.endAt) {
      this.finishClash(cl.v >= 0.5 ? cl.a : cl.b);
      return;
    }
    // AI mashes back!
    if (t - cl.lastAiPress > 0.145) {
      cl.lastAiPress = t;
      cl.v = Math.max(0, cl.v - CONFIG.CLASH_STEP * (0.72 + Math.random() * 0.32));
      if (cl.v <= 0) {
        this.finishClash(cl.b);
        return;
      }
    }

    const pa = cl.a.pos.clone().add(new THREE.Vector3(0, 2.6, 0));
    const pb = cl.b.pos.clone().add(new THREE.Vector3(0, 2.6, 0));
    const pt = pa.clone().lerp(pb, cl.v);

    const placeBeam = (beam: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, rad: number) => {
      const dir = to.clone().sub(from);
      const len = Math.max(0.2, dir.length());
      beam.position.copy(from).lerp(to, 0.5);
      beam.scale.set(rad, len, rad);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    };

    const pulse = 1 + Math.sin(t * 28) * 0.16;
    placeBeam(cl.beamA, pa, pt, (1.1 + cl.v * 0.8) * pulse);
    placeBeam(cl.beamB, pb, pt, (1.1 + (1 - cl.v) * 0.8) * pulse);

    cl.core.position.copy(pt);
    const cs = 1 + Math.sin(t * 22) * 0.25;
    cl.core.scale.setScalar(cs);

    cl.ring.position.copy(pt);
    cl.ring.lookAt(this.camera.position);
    cl.ring.scale.setScalar(1.1 + Math.sin(t * 16) * 0.25);

    cl.fxTimer += dt;
    if (cl.fxTimer > 0.08) {
      cl.fxTimer = 0;
      this.spawnRing(pt, Math.random() < 0.5 ? cl.skA.color : cl.skB.color, 0.8, 5.5, 0.25);
    }

    this.camShake = Math.max(this.camShake, 0.25);
    this.pushClashUi();
  }

  private pushClashUi(): void {
    if (!this.clash) return;
    this.callbacks.onClashUpdate({
      active: true,
      value: this.clash.v,
      timeLeft: Math.max(0, this.clash.endAt - this.now()),
      playerName: this.clash.a.name,
      enemyName: this.clash.b.name,
      playerSkill: this.clash.skA.name,
      enemySkill: this.clash.skB.name,
      playerColor: this.clash.skA.color2,
      enemyColor: this.clash.skB.color2,
    });
  }

  private updatePlayerMovement(dt: number, t: number): void {
    const p = this.player;
    if (!p.alive) return;
    if (this.matchState && t < this.matchState.roundFreezeUntil) return;
    if (t < p.stunUntil) return;

    let mx = 0;
    let mz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

    mx += this.virtualMove.x;
    mz -= this.virtualMove.y;

    const len = Math.hypot(mx, mz);
    if (len > 0.08) {
      const running = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualRun;
      const baseSpd = p.blocking ? 9 : running ? CONFIG.RUN_SPEED : CONFIG.WALK_SPEED;
      const spd = baseSpd + (t < p.buffUntil ? p.buffSpeedBonus : 0);

      // Camera-relative movement direction
      const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      const dir = new THREE.Vector3()
        .addScaledVector(forward, -mz / len)
        .addScaledVector(right, mx / len)
        .normalize();

      p.pos.addScaledVector(dir, spd * dt);
      const targetYaw = Math.atan2(dir.x, dir.z);
      let diff = targetYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * Math.min(1, dt * 14);

      if (t >= p.busyUntil && !p.blocking) {
        p.animKind = 'run';
      }
    } else if (t >= p.busyUntil && !p.blocking) {
      p.animKind = 'idle';
    }
  }

  private updateBotsAI(dt: number, t: number): void {
    if (this.mode !== 'match' || !this.matchState) return;
    if (t < this.matchState.roundFreezeUntil) return;

    for (const bot of this.fighters) {
      if (bot.isPlayer || bot.isDummy || !bot.alive) continue;
      if (t < bot.stunUntil) continue;

      const target = this.findBestTarget(bot, 120, -1);
      if (!target) {
        bot.animKind = 'idle';
        continue;
      }

      const rel = target.pos.clone().sub(bot.pos);
      rel.y = 0;
      const dist = rel.length();
      if (dist > 0.1) {
        const dir = rel.clone().normalize();
        const targetYaw = Math.atan2(dir.x, dir.z);
        bot.yaw = targetYaw;

        if (dist > 5.2) {
          const spd = CONFIG.WALK_SPEED * 1.15;
          bot.pos.addScaledVector(dir, spd * dt);
          if (t >= bot.busyUntil) bot.animKind = 'run';
        } else if (t >= bot.busyUntil) {
          bot.animKind = 'idle';
        }
      }

      if (t >= bot.aiThinkAt) {
        bot.aiThinkAt = t + 0.25 + Math.random() * 0.35;

        if (bot.energy >= CONFIG.MAX_ENERGY && dist < 26) {
          this.performSkill(bot, 'ult');
        } else if (dist < 18 && Math.random() < 0.35) {
          const slots: Array<'s1' | 's2' | 's3'> = ['s1', 's2', 's3'];
          this.performSkill(bot, slots[Math.floor(Math.random() * slots.length)]);
        } else if (dist < 7.2) {
          if (Math.random() < 0.16) {
            bot.blocking = true;
            bot.rig.shieldMesh.visible = true;
            setTimeout(() => {
              bot.blocking = false;
              bot.rig.shieldMesh.visible = false;
            }, 500);
          } else {
            this.performM1(bot);
          }
        } else if (dist > 16 && dist < 35 && Math.random() < 0.14) {
          this.performDash(bot);
        }
      }
    }
  }

  private updateFightersPhysicsAndAnim(dt: number, t: number): void {
    const islandCenter = this.mode === 'lobby' ? this.lobby.center : this.arena.center;
    const islandRadius = this.mode === 'lobby' ? 76 : this.arena.radius;

    for (const f of this.fighters) {
      if (!f.alive || (!f.isDummy && !f.rig.root.visible)) continue;

      if (f.isDummy) {
        if (f.hp < f.maxHp && t > f.dummyRegenAt) {
          f.hp = Math.min(f.maxHp, f.hp + 25 * dt);
          this.refreshFighterVisual(f);
        }
        // Spring back to home spot
        const back = f.homePos.clone().sub(f.pos);
        f.pos.addScaledVector(back, Math.min(1, dt * 4));
        f.vel.multiplyScalar(Math.pow(0.08, dt));
        f.pos.addScaledVector(f.vel, dt);
        f.pos.y = Math.max(0.5, f.pos.y);
      } else {
        // Gravity & Knockback velocity
        f.vel.y -= 78 * dt;
        f.pos.addScaledVector(f.vel, dt);
        f.vel.x *= Math.pow(0.015, dt);
        f.vel.z *= Math.pow(0.015, dt);

        const flatDist = Math.hypot(f.pos.x - islandCenter.x, f.pos.z - islandCenter.z);
        const floorY = this.mode === 'lobby' ? 0.5 : 0.5;
        const onPlatform = flatDist <= islandRadius;

        if (onPlatform && f.pos.y <= floorY) {
          f.pos.y = floorY;
          f.vel.y = 0;
          f.onGround = true;
        } else if (!onPlatform) {
          f.onGround = false;
          if (this.mode === 'lobby') {
            // Keep player safely on lobby island
            const clampDir = new THREE.Vector2(f.pos.x - islandCenter.x, f.pos.z - islandCenter.z).normalize();
            f.pos.x = islandCenter.x + clampDir.x * (islandRadius - 1);
            f.pos.z = islandCenter.z + clampDir.y * (islandRadius - 1);
          } else if (f.pos.y < -18 && t > f.ringOutGraceUntil) {
            // Ring out in Arena!
            const killer = f.lastHitBy ? this.fighters.find((x) => x.id === f.lastHitBy) ?? null : null;
            this.knockOut(f, killer, new THREE.Vector3(), true);
            continue;
          }
        }
      }

      // Sync Transform
      f.rig.root.position.copy(f.pos);
      f.rig.bodyPivot.rotation.y = f.yaw;

      // Animate Aura wisps & Black Hole
      const wCount = f.rig.wispMeshes.length;
      if (wCount > 0) {
        const isBH = Boolean(f.rig.bhCore);
        f.rig.wispMeshes.forEach((w, idx) => {
          const ang = t * (isBH ? 4.2 : 2.8) + (idx * Math.PI * 2) / wCount;
          const rad = isBH ? 3.2 : 2.5;
          const cx = isBH ? 0 : 0;
          const cz = isBH ? -2.9 : 0;
          w.position.set(cx + Math.cos(ang) * rad, Math.sin(ang * 1.4) * 0.7, cz + Math.sin(ang) * rad);
        });
        if (f.rig.bhDisc) {
          f.rig.bhDisc.rotation.z = t * 2.8;
        }
        if (f.rig.bhHalo) {
          const s = 1 + Math.sin(t * 5) * 0.08;
          f.rig.bhHalo.scale.setScalar(s);
        }
      }

      // Procedural Limb Animations
      this.animateFighterLimbs(f, dt, t);
    }
  }

  private animateFighterLimbs(f: FighterEntity, dt: number, t: number): void {
    f.animTimer += dt;
    const r = f.rig;
    const u = Math.min(1, f.animTimer / Math.max(0.08, f.animDur));

    if (f.blocking) {
      r.leftArmPivot.rotation.set(-1.3, 0, -0.4);
      r.rightArmPivot.rotation.set(-1.3, 0, 0.4);
      r.leftLegPivot.rotation.set(0.2, 0, 0);
      r.rightLegPivot.rotation.set(-0.2, 0, 0);
      r.bodyPivot.position.y = 2.4;
      return;
    }

    if (f.animKind === 'clash') {
      const jit = Math.sin(t * 36) * 0.08;
      r.leftArmPivot.rotation.set(-1.55 + jit, 0, 0.15);
      r.rightArmPivot.rotation.set(-1.55 - jit, 0, -0.15);
      r.leftLegPivot.rotation.set(0.55, 0, 0);
      r.rightLegPivot.rotation.set(-0.55, 0, 0);
      r.bodyPivot.position.y = 2.25;
      return;
    }

    if (f.animKind === 'm1' || f.animKind === 'skill') {
      const swing = Math.sin(u * Math.PI);
      const isLeft = f.m1Step % 2 === 0;
      if (f.animKind === 'skill') {
        r.rightArmPivot.rotation.set(-2.2 * swing, 0, -0.3 * swing);
        r.leftArmPivot.rotation.set(-2.2 * swing, 0, 0.3 * swing);
      } else if (isLeft) {
        r.leftArmPivot.rotation.set(-1.9 * swing, 0, 0.25 * swing);
        r.rightArmPivot.rotation.set(0.35 * swing, 0, 0);
      } else {
        r.rightArmPivot.rotation.set(-2.0 * swing, 0, -0.25 * swing);
        r.leftArmPivot.rotation.set(0.35 * swing, 0, 0);
      }
      r.bodyPivot.position.y = 2.55 - 0.18 * swing;
      if (u >= 1) f.animKind = 'idle';
      return;
    }

    if (f.animKind === 'stun') {
      r.leftArmPivot.rotation.set(0.5, 0, -0.5);
      r.rightArmPivot.rotation.set(0.5, 0, 0.5);
      r.bodyPivot.position.y = 2.45;
      if (u >= 1) f.animKind = 'idle';
      return;
    }

    if (f.animKind === 'run') {
      const s = Math.sin(t * 14);
      r.leftArmPivot.rotation.set(s * 0.85, 0, 0);
      r.rightArmPivot.rotation.set(-s * 0.85, 0, 0);
      r.leftLegPivot.rotation.set(-s * 0.9, 0, 0);
      r.rightLegPivot.rotation.set(s * 0.9, 0, 0);
      r.bodyPivot.position.y = 2.6 + Math.abs(Math.cos(t * 14)) * 0.16;
    } else {
      const bob = Math.sin(t * 2.5);
      r.leftArmPivot.rotation.set(bob * 0.06, 0, -0.08);
      r.rightArmPivot.rotation.set(-bob * 0.06, 0, 0.08);
      r.leftLegPivot.rotation.set(0, 0, 0);
      r.rightLegPivot.rotation.set(0, 0, 0);
      r.bodyPivot.position.y = 2.6 + bob * 0.06;
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      const step = pr.speed * dt;
      pr.pos.addScaledVector(pr.dir, step);
      pr.traveled += step;
      pr.mesh.position.copy(pr.pos);
      pr.mesh.rotation.z += dt * 8;

      let hitRemove = false;
      for (const tg of this.getValidTargets(pr.owner)) {
        if (pr.hitIds.has(tg.id)) continue;
        if (tg.pos.clone().add(new THREE.Vector3(0, 2, 0)).distanceTo(pr.pos) <= pr.radius + 2.2) {
          pr.hitIds.add(tg.id);
          if (pr.explode > 0) {
            sound.play('explode', 1, 0.3);
            this.spawnExplosion(pr.pos, pr.color2, pr.explode * 0.65);
            this.spawnRing(pr.pos, pr.color, 1.5, pr.explode, 0.4);
            for (const tg2 of this.getValidTargets(pr.owner)) {
              if (tg2.pos.distanceTo(pr.pos) <= pr.explode) {
                this.applyDamage(pr.owner, tg2, {
                  dmg: pr.dmg,
                  stun: pr.stun,
                  kb: pr.kb,
                  up: pr.up,
                  text: 'BOOM!',
                  from: pr.pos,
                  power: 2,
                });
              }
            }
            hitRemove = true;
            break;
          } else {
            this.applyDamage(pr.owner, tg, {
              dmg: pr.dmg,
              stun: pr.stun,
              kb: pr.kb,
              up: pr.up,
              from: pr.pos,
              power: 1.5,
            });
            if (!pr.pierce) {
              hitRemove = true;
              break;
            }
          }
        }
      }

      if (hitRemove || pr.traveled >= pr.maxRange) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateZones(dt: number, t: number): void {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (t >= z.endAt) {
        this.scene.remove(z.mesh);
        this.zones.splice(i, 1);
        continue;
      }

      if (z.moveSpeed > 0) {
        z.pos.addScaledVector(z.dir, z.moveSpeed * dt);
        z.mesh.position.copy(z.pos);
      }
      z.mesh.rotation.y += dt * 4.5;

      if (z.pullSpeed > 0) {
        for (const tg of this.getValidTargets(z.owner)) {
          const d = tg.pos.distanceTo(z.pos);
          if (d <= z.radius + 3 && d > 1.5) {
            const pDir = z.pos.clone().sub(tg.pos).normalize();
            tg.pos.addScaledVector(pDir, z.pullSpeed * dt);
          }
        }
      }

      if (t >= z.nextTick) {
        z.nextTick = t + z.tickInterval;
        for (const tg of this.getValidTargets(z.owner)) {
          if (tg.pos.distanceTo(z.pos) <= z.radius + 1.5) {
            this.applyDamage(z.owner, tg, {
              dmg: z.dmg,
              stun: z.stun,
              kb: 4,
              up: 3,
              from: z.pos,
              power: 0.9,
            });
          }
        }
      }
    }
  }

  private updateVfx(dt: number): void {
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      const item = this.vfx[i];
      item.age += dt;
      const u = Math.min(1, item.age / item.life);
      item.update(u, dt);
      if (u >= 1) {
        this.scene.remove(item.mesh);
        this.vfx.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    let targetPos = this.player.pos.clone().add(new THREE.Vector3(0, 3.2, 0));
    let desiredCam: THREE.Vector3;

    if (this.clash?.active) {
      const pa = this.clash.a.pos;
      const pb = this.clash.b.pos;
      const mid = pa.clone().lerp(pb, 0.5).add(new THREE.Vector3(0, 3.2, 0));
      const axis = pb.clone().sub(pa).setY(0).normalize();
      const side = new THREE.Vector3(-axis.z, 0, axis.x);
      targetPos = mid;
      desiredCam = mid.clone().addScaledVector(side, 22).add(new THREE.Vector3(0, 6.5, 0));
    } else {
      if (!this.player.alive && this.mode === 'match') {
        const aliveAlly = this.fighters.find((f) => !f.isDummy && f.alive);
        if (aliveAlly) targetPos = aliveAlly.pos.clone().add(new THREE.Vector3(0, 3.2, 0));
      }
      const horiz = Math.cos(this.camPitch) * this.camDist;
      const vert = Math.sin(this.camPitch) * this.camDist;
      desiredCam = new THREE.Vector3(
        targetPos.x + Math.sin(this.camYaw) * horiz,
        targetPos.y + vert,
        targetPos.z + Math.cos(this.camYaw) * horiz
      );
    }

    this.camera.position.lerp(desiredCam, Math.min(1, dt * 11));
    if (this.camShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.camShake;
      this.camera.position.y += (Math.random() - 0.5) * this.camShake;
      this.camShake *= Math.pow(0.02, dt);
    }
    this.camera.lookAt(targetPos);
  }

  private pushHudState(t: number): void {
    const cd = (key: string) => Math.max(0, (this.player.cooldowns[key] ?? 0) - t);
    const matchInfo =
      this.mode === 'match' && this.matchState
        ? {
            modeName: this.matchState.mode.name,
            round: this.matchState.round,
            maxRounds: this.matchState.maxRounds,
            scoreA: this.matchState.scoreA,
            scoreB: this.matchState.scoreB,
            teamAAlive: this.fighters.filter((f) => !f.isDummy && f.team === 'A' && f.alive).length,
            teamBAlive: this.fighters.filter((f) => !f.isDummy && f.team === 'B' && f.alive).length,
            spectating: !this.player.alive,
          }
        : null;

    this.callbacks.onHudUpdate({
      mode: this.mode,
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      energy: Math.floor(this.player.energy),
      maxEnergy: CONFIG.MAX_ENERGY,
      blocking: this.player.blocking,
      stunned: t < this.player.stunUntil,
      buffActive: t < this.player.buffUntil,
      nearPrompt: this.getNearPrompt(),
      queueCountdown: this.activeQueueMode
        ? {
            modeName: this.activeQueueMode.name,
            secondsLeft: Math.max(1, Math.ceil(this.queueEndAt - t)),
          }
        : null,
      cooldowns: {
        dash: cd('dash'),
        s1: cd('s1'),
        s2: cd('s2'),
        s3: cd('s3'),
        ult: cd('ult'),
      },
      matchInfo,
    });
  }
}
