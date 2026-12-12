export interface ModeConfig {
  id: 'duo' | 'squad' | 'mix';
  name: string;
  min: number;
  max: number;
  team: number;
  color: string;
  countdown: number;
  desc: string;
}

export interface M1Step {
  dur: number;
  hit: number;
  dmg: number;
  range: number;
  stun: number;
  kb: number;
  up?: number;
}

export interface SkillDef {
  n: number;
  id: string;
  name: string;
  kind: 'skill' | 'ult';
  arch:
    | 'proj'
    | 'dashhit'
    | 'pull'
    | 'slam'
    | 'meteor'
    | 'aoe'
    | 'teleport'
    | 'barrage'
    | 'uppercut'
    | 'counter'
    | 'buff'
    | 'wave'
    | 'zone'
    | 'grab'
    | 'beam'
    | 'multislash'
    | 'skychains'
    | 'thunder'
    | 'leap';
  price: number;
  cd: number;
  dmg: number;
  rel: number;
  dur: number;
  icon: string;
  color: string;
  color2: string;
  desc: string;
  p: Record<string, number | boolean | string>;
}

export interface WeaponDef {
  n: number;
  id: string;
  name: string;
  price: number;
  style: 'fist' | 'blade' | 'heavy';
  dmg: number;
  spd: number;
  range: number;
  icon: string;
  color: string;
  desc: string;
}

export interface TitleDef {
  id: string;
  text: string;
  price: number;
  wins: number;
  c1: string;
  c2: string;
}

export interface AuraDef {
  id: string;
  name: string;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';
  weight: number;
  icon: string;
  c1: string;
  c2: string;
  desc: string;
  special?: 'blackhole';
}

export interface PlayerLoadout {
  s1: string;
  s2: string;
  s3: string;
  ult: string;
  weapon: string;
  title: string;
  aura: string;
}

export interface PlayerProfile {
  name: string;
  coins: number;
  wins: number;
  kos: number;
  donated: number;
  owned: {
    skills: Record<string, boolean>;
    weapons: Record<string, boolean>;
    titles: Record<string, boolean>;
    auras: Record<string, boolean>;
  };
  loadout: PlayerLoadout;
}

export const CONFIG = {
  GAME_NAME: 'HANYA ADU POWER, ITU SAJA',
  VERSION: 'v5.0',
  MAX_HP: 100,
  MAX_ENERGY: 100,
  ENERGY_DEALT: 1.3,
  ENERGY_TAKEN: 0.7,
  BLOCK_REDUCE: 0.25,
  WALK_SPEED: 16,
  RUN_SPEED: 27,
  START_COINS: 250,
  COIN_WIN: 60,
  COIN_LOSE: 20,
  COIN_KO: 15,
  GACHA_COST: 500,
  DASH_CD: 2.2,
  DASH_DUR: 0.38,
  DASH_SPEED: 58,
  CLASH_STEP: 0.045,
  CLASH_DURATION: 6.5,
  ARENA_RADIUS: 52,
  COMIC_WORDS: ['POW!', 'BAM!', 'WHAM!', 'BUK!', 'DUAR!', 'KAPOW!', 'PLAK!', 'BOOM!'],
};

export const MODES: ModeConfig[] = [
  { id: 'duo', name: '2 vs 2', min: 4, max: 4, team: 2, color: '#409cff', countdown: 3, desc: 'Tim Biru vs Tim Merah (2v2 AI)' },
  { id: 'squad', name: '5 vs 5', min: 10, max: 10, team: 5, color: '#ff5454', countdown: 3, desc: 'Perang Tim Besar (5v5 AI)' },
  { id: 'mix', name: 'CAMPURAN', min: 2, max: 12, team: 1, color: '#ffc828', countdown: 2, desc: 'Duel Cepat 1v1 / Acak' },
];

export const TEAMS = {
  A: { name: 'BIRU', color: '#3c96ff' },
  B: { name: 'MERAH', color: '#ff4650' },
} as const;

export const M1_COMBOS: Record<'fist' | 'blade' | 'heavy', { cd: number; reset: number; steps: M1Step[] }> = {
  fist: {
    cd: 0.22,
    reset: 0.9,
    steps: [
      { dur: 0.26, hit: 0.08, dmg: 5, range: 6.5, stun: 0.3, kb: 10 },
      { dur: 0.3, hit: 0.1, dmg: 6, range: 6.5, stun: 0.35, kb: 12 },
      { dur: 0.36, hit: 0.13, dmg: 7, range: 6.8, stun: 0.4, kb: 16 },
      { dur: 0.62, hit: 0.22, dmg: 12, range: 7, stun: 0.7, kb: 45, up: 34 },
    ],
  },
  blade: {
    cd: 0.26,
    reset: 0.95,
    steps: [
      { dur: 0.32, hit: 0.12, dmg: 6, range: 7.5, stun: 0.35, kb: 14 },
      { dur: 0.32, hit: 0.12, dmg: 6, range: 7.5, stun: 0.35, kb: 14 },
      { dur: 0.48, hit: 0.2, dmg: 8, range: 8, stun: 0.45, kb: 20 },
      { dur: 0.6, hit: 0.24, dmg: 13, range: 8, stun: 0.7, kb: 48, up: 20 },
    ],
  },
  heavy: {
    cd: 0.4,
    reset: 1.1,
    steps: [
      { dur: 0.5, hit: 0.2, dmg: 10, range: 7.5, stun: 0.45, kb: 24 },
      { dur: 0.5, hit: 0.2, dmg: 10, range: 7.5, stun: 0.45, kb: 24 },
      { dur: 0.85, hit: 0.38, dmg: 18, range: 8.5, stun: 0.9, kb: 60, up: 35 },
    ],
  },
};

export const SKILLS: SkillDef[] = [
  { n: 1, id: 'tinju_angin', name: 'Tinju Angin', kind: 'skill', arch: 'proj', price: 0, cd: 4, dmg: 9, rel: 0.22, dur: 0.6, icon: '🌪', color: '#dcfaff', color2: '#5ad2ff', desc: 'Pukulan jarak jauh berbentuk pusaran angin.', p: { speed: 110, range: 55, radius: 3, count: 1, shape: 'wind', size: 3, stun: 0.4, kb: 35 } },
  { n: 2, id: 'tendangan_petir', name: 'Tendangan Petir', kind: 'skill', arch: 'dashhit', price: 0, cd: 5, dmg: 12, rel: 0.18, dur: 0.65, icon: '⚡', color: '#fff078', color2: '#ffc81e', desc: 'Meluncur sambil menendang, meninggalkan jejak petir.', p: { dist: 26, width: 5, stun: 0.5, kb: 40, up: 10 } },
  { n: 3, id: 'rantai_jerat', name: 'Rantai Jerat', kind: 'skill', arch: 'pull', price: 0, cd: 8, dmg: 13, rel: 0.17, dur: 1.1, icon: '⛓', color: '#be78ff', color2: '#783cdc', desc: 'Lempar rantai sihir dan tarik musuh ke dekatmu.', p: { range: 32, cone: 0.55, stun: 2.0, hit: 0.45 } },
  { n: 4, id: 'hantam_bumi', name: 'Hantam Bumi', kind: 'skill', arch: 'slam', price: 350, cd: 10, dmg: 20, rel: 0.26, dur: 1.3, icon: '💥', color: '#ffc878', color2: '#ff783c', desc: 'Lompat tinggi lalu hantam tanah, semua di sekitar terpental.', p: { radius: 13, stun: 0.9, up: 55, kb: 30, land: 0.75, jump: 75, fwd: 22 } },
  { n: 5, id: 'bola_api', name: 'Bola Api', kind: 'skill', arch: 'proj', price: 300, cd: 7, dmg: 14, rel: 0.3, dur: 0.75, icon: '🔥', color: '#ffaa3c', color2: '#ff4628', desc: 'Bola api yang meledak saat kena.', p: { speed: 70, range: 60, radius: 3, count: 1, shape: 'fire', size: 3.5, explode: 9, stun: 0.5, kb: 40, up: 15 } },
  { n: 6, id: 'hujan_es', name: 'Hujan Es', kind: 'skill', arch: 'meteor', price: 450, cd: 9, dmg: 4, rel: 0.35, dur: 0.9, icon: '❄', color: '#c8f0ff', color2: '#5aaaff', desc: 'Pecahan es jatuh dari langit di depanmu.', p: { count: 8, area: 10, dist: 18, radius: 4, spread: 0.9, shape: 'shard', stun: 0.85, kb: 8 } },
  { n: 7, id: 'pusaran_badai', name: 'Pusaran Badai', kind: 'skill', arch: 'aoe', price: 500, cd: 9, dmg: 4, rel: 0.15, dur: 0.95, icon: '🌀', color: '#c8fff5', color2: '#3cdcc8', desc: 'Berputar jadi badai, menyedot musuh ke dalam.', p: { radius: 12, ticks: 4, tick: 0.2, pull: true, stun: 0.3, kb: 25, spin: true } },
  { n: 8, id: 'tebasan_bulan', name: 'Tebasan Bulan', kind: 'skill', arch: 'proj', price: 400, cd: 6, dmg: 11, rel: 0.22, dur: 0.65, icon: '🌙', color: '#f0e1ff', color2: '#aa6eff', desc: 'Gelombang sabit bulan yang menembus musuh.', p: { speed: 95, range: 60, radius: 4.5, count: 1, shape: 'crescent', size: 7, pierce: true, stun: 0.45, kb: 30 } },
  { n: 9, id: 'kilat_bayangan', name: 'Kilat Bayangan', kind: 'skill', arch: 'teleport', price: 600, cd: 8, dmg: 13, rel: 0.25, dur: 0.7, icon: '👤', color: '#966ed2', color2: '#281446', desc: 'Menghilang lalu muncul di belakang musuh dan menyerang.', p: { range: 30, stun: 0.6, kb: 35 } },
  { n: 10, id: 'seribu_pukulan', name: 'Seribu Pukulan', kind: 'skill', arch: 'barrage', price: 550, cd: 9, dmg: 2, rel: 0.12, dur: 1.0, icon: '👊', color: '#fff5a0', color2: '#ffbe28', desc: 'Rentetan pukulan super cepat, ditutup pukulan keras.', p: { hits: 10, span: 0.75, range: 8, final: 7, stun: 0.25, kb: 45 } },
  { n: 11, id: 'naga_naik', name: 'Naga Naik', kind: 'skill', arch: 'uppercut', price: 500, cd: 8, dmg: 14, rel: 0.2, dur: 0.75, icon: '🐉', color: '#ffd278', color2: '#e63228', desc: 'Uppercut api yang melempar musuh ke udara.', p: { range: 8, up: 95, stun: 0.8, kb: 10 } },
  { n: 12, id: 'cermin_kristal', name: 'Cermin Kristal', kind: 'skill', arch: 'counter', price: 650, cd: 10, dmg: 15, rel: 0.05, dur: 1.0, icon: '💎', color: '#dcffff', color2: '#ff82dc', desc: 'Kuda-kuda counter. Kalau diserang, balas otomatis!', p: { window: 0.9, stun: 0.8, kb: 50 } },
  { n: 13, id: 'mode_berserk', name: 'Mode Berserk', kind: 'skill', arch: 'buff', price: 700, cd: 18, dmg: 0, rel: 0.35, dur: 0.9, icon: '😡', color: '#ff7878', color2: '#c8001e', desc: 'Damage +35% dan lebih cepat selama 8 detik.', p: { time: 8, dmgMul: 1.35, speed: 4 } },
  { n: 14, id: 'langkah_kilat', name: 'Langkah Kilat', kind: 'skill', arch: 'buff', price: 450, cd: 14, dmg: 0, rel: 0.2, dur: 0.6, icon: '💨', color: '#befaff', color2: '#28c8ff', desc: 'Kecepatan lari naik drastis selama 6 detik.', p: { time: 6, dmgMul: 1, speed: 12 } },
  { n: 15, id: 'gempa_retak', name: 'Gempa Retak', kind: 'skill', arch: 'wave', price: 550, cd: 8, dmg: 9, rel: 0.28, dur: 0.85, icon: '🪨', color: '#ffd28c', color2: '#a0643c', desc: 'Tanah retak dan batu menyembur berurutan ke depan.', p: { steps: 6, spacing: 5, radius: 4, stepT: 0.07, shape: 'rock', stun: 0.5, up: 40, kb: 10 } },
  { n: 16, id: 'lubang_hitam', name: 'Lubang Hitam', kind: 'skill', arch: 'zone', price: 800, cd: 12, dmg: 2, rel: 0.3, dur: 0.8, icon: '🕳', color: '#9650ff', color2: '#140a28', desc: 'Lubang hitam yang menyedot dan melukai musuh.', p: { dist: 16, radius: 10, time: 2.4, tick: 0.3, pull: 22, shape: 'hole', stun: 0.3 } },
  { n: 17, id: 'tombak_cahaya', name: 'Tombak Cahaya', kind: 'skill', arch: 'proj', price: 500, cd: 6, dmg: 12, rel: 0.28, dur: 0.7, icon: '🔱', color: '#fffac8', color2: '#ffc828', desc: 'Tombak cahaya super cepat yang menembus.', p: { speed: 160, range: 80, radius: 2.2, count: 1, shape: 'spear', size: 7, pierce: true, stun: 0.4, kb: 30 } },
  { n: 18, id: 'ledakan_nova', name: 'Ledakan Nova', kind: 'skill', arch: 'aoe', price: 750, cd: 12, dmg: 18, rel: 0.6, dur: 1.1, icon: '✨', color: '#ffe6fa', color2: '#ff5ac8', desc: 'Mengumpulkan tenaga lalu meledak ke segala arah.', p: { radius: 16, ticks: 1, tick: 0, stun: 0.8, kb: 60, up: 30 } },
  { n: 19, id: 'bantingan_raksasa', name: 'Bantingan Raksasa', kind: 'skill', arch: 'grab', price: 650, cd: 10, dmg: 16, rel: 0.15, dur: 1.0, icon: '🤼', color: '#ffdc9e', color2: '#ff8c28', desc: 'Tangkap musuh, angkat, lalu lempar jauh.', p: { range: 8, hold: 0.45, stun: 1.0, kb: 70, up: 55 } },
  { n: 20, id: 'tornado_api', name: 'Tornado Api', kind: 'skill', arch: 'zone', price: 700, cd: 11, dmg: 2.5, rel: 0.3, dur: 0.8, icon: '🔥', color: '#ffc85a', color2: '#ff3c14', desc: 'Tornado api yang berjalan maju membakar musuh.', p: { dist: 8, radius: 7, time: 2.0, tick: 0.25, move: 9, shape: 'tornado', stun: 0.25 } },
  { n: 21, id: 'bunga_sakura', name: 'Bunga Sakura', kind: 'skill', arch: 'meteor', price: 600, cd: 9, dmg: 2.5, rel: 0.3, dur: 0.85, icon: '🌸', color: '#ffd2e6', color2: '#ff78aa', desc: 'Hujan kelopak sakura tajam.', p: { count: 14, area: 9, dist: 16, radius: 3, spread: 0.8, shape: 'petal', stun: 0.2, kb: 6 } },
  { n: 22, id: 'cakar_serigala', name: 'Cakar Serigala', kind: 'skill', arch: 'barrage', price: 450, cd: 7, dmg: 3, rel: 0.15, dur: 0.85, icon: '🐺', color: '#dcebff', color2: '#7896dc', desc: 'Cakaran beruntun secepat serigala.', p: { hits: 6, span: 0.55, range: 9, final: 6, stun: 0.3, kb: 35, claw: true } },
  { n: 23, id: 'gelombang_ombak', name: 'Gelombang Ombak', kind: 'skill', arch: 'wave', price: 600, cd: 9, dmg: 8, rel: 0.3, dur: 0.85, icon: '🌊', color: '#beebff', color2: '#1e78ff', desc: 'Ombak besar menyapu ke depan.', p: { steps: 5, spacing: 6, radius: 5, stepT: 0.08, shape: 'water', stun: 0.5, kb: 45, up: 15 } },
  { n: 24, id: 'tinju_meteor', name: 'Tinju Meteor', kind: 'skill', arch: 'leap', price: 750, cd: 10, dmg: 18, rel: 0.22, dur: 1.15, icon: '☄', color: '#ffbe78', color2: '#ff5028', desc: 'Melompat ke musuh dan menghantam seperti meteor.', p: { range: 30, radius: 10, land: 0.75, stun: 0.8, up: 45, kb: 30 } },
  // ULTIMATE
  { n: 25, id: 'meriam_power', name: 'Meriam Power', kind: 'ult', arch: 'beam', price: 0, cd: 2, dmg: 38, rel: 1.2, dur: 2.2, icon: '☀', color: '#dcfaff', color2: '#3cbeff', desc: 'Kumpulkan energi lalu tembakkan meriam raksasa.', p: { range: 70, width: 7, stun: 1.2, kb: 70, up: 50, cutin: 0.9 } },
  { n: 26, id: 'tebasan_galaksi', name: 'Tebasan Galaksi', kind: 'ult', arch: 'multislash', price: 1500, cd: 2, dmg: 34, rel: 0.9, dur: 2.1, icon: '🌌', color: '#ebd2ff', color2: '#8c3cff', desc: 'Iaido kilat menembus musuh, dunia jadi galaksi.', p: { range: 40, width: 6, stun: 1.4, kb: 60, up: 40, cutin: 0.5 } },
  { n: 27, id: 'hujan_meteor', name: 'Hujan Meteor', kind: 'ult', arch: 'meteor', price: 1800, cd: 2, dmg: 7, rel: 0.85, dur: 2.2, icon: '☄', color: '#ffdc96', color2: '#ff5a1e', desc: 'Panggil hujan meteor raksasa dari langit.', p: { count: 14, area: 18, dist: 24, radius: 7, spread: 1.6, shape: 'meteor', stun: 0.6, kb: 30, up: 25, cutin: 0.5 } },
  { n: 28, id: 'penjara_rantai', name: 'Penjara Rantai Iblis', kind: 'ult', arch: 'skychains', price: 2000, cd: 2, dmg: 30, rel: 1.0, dur: 2.2, icon: '🔮', color: '#e6beff', color2: '#9628ff', desc: 'Lingkaran sihir raksasa, rantai dari langit mengunci semua musuh.', p: { radius: 20, stun: 2.2, kb: 0, up: 30, cutin: 0.6 } },
  { n: 29, id: 'matahari_kecil', name: 'Matahari Kecil', kind: 'ult', arch: 'proj', price: 2200, cd: 2, dmg: 40, rel: 1.1, dur: 2.2, icon: '🌞', color: '#fffac8', color2: '#ffa014', desc: 'Lempar matahari mini yang meledak dahsyat.', p: { speed: 45, range: 70, radius: 6, count: 1, shape: 'sun', size: 9, explode: 18, stun: 1.0, kb: 80, up: 45, cutin: 0.5 } },
  { n: 30, id: 'badai_petir', name: 'Badai Petir Dewa', kind: 'ult', arch: 'thunder', price: 2500, cd: 2, dmg: 26, rel: 0.9, dur: 2.1, icon: '🌩', color: '#ffffd2', color2: '#78aaff', desc: 'Petir dewa menyambar semua musuh di arena.', p: { range: 90, radius: 7, max: 6, stun: 1.0, kb: 20, up: 40, cutin: 0.4 } },
];

export const SKILL_BY_ID: Record<string, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

export const WEAPONS: WeaponDef[] = [
  { n: 1, id: 'tinju', name: 'Tangan Kosong', price: 0, style: 'fist', dmg: 1, spd: 1, range: 0, icon: '✊', color: '#ffdcb4', desc: 'Kombo jab, cross, hook berputar, dan hantaman ganda.' },
  { n: 2, id: 'sarung_emas', name: 'Sarung Tinju Emas', price: 600, style: 'fist', dmg: 1.15, spd: 1.05, range: 0.5, icon: '🥊', color: '#ffcd3c', desc: 'Tinju petinju juara: hook cepat, uppercut, rentetan cepat, dan pukulan meteor.' },
  { n: 3, id: 'pedang_besi', name: 'Pedang Besi', price: 400, style: 'blade', dmg: 1.1, spd: 1, range: 1.5, icon: '🗡', color: '#d2d7e6', desc: 'Tebasan diagonal ksatria, tusukan lurus, dan putaran tebasan 360°.' },
  { n: 4, id: 'katana_neon', name: 'Katana Neon', price: 900, style: 'blade', dmg: 1.15, spd: 1.15, range: 2, icon: '⚔', color: '#5ae6ff', desc: 'Gaya iaido super cepat, tebasan silang X-slash, dan kilatan sabit neon.' },
  { n: 5, id: 'tongkat_sihir', name: 'Tongkat Sihir', price: 700, style: 'blade', dmg: 1.05, spd: 1.05, range: 2.5, icon: '🪄', color: '#be78ff', desc: 'Ayunan sihir, putaran tongkat mistik, tembakan kristal, dan hentakan nova.' },
  { n: 6, id: 'kapak_viking', name: 'Kapak Viking', price: 800, style: 'heavy', dmg: 1.25, spd: 0.85, range: 1.5, icon: '🪓', color: '#be8c5a', desc: 'Tebasan kapak brutal, sayatan ke atas, dan lompatan eksekusi berat.' },
  { n: 7, id: 'palu_raksasa', name: 'Palu Raksasa', price: 1000, style: 'heavy', dmg: 1.35, spd: 0.8, range: 1.5, icon: '🔨', color: '#ff785a', desc: 'Ayunan raksasa, pusaran palu 360°, dan hantaman gempa bumi.' },
  { n: 8, id: 'sabit_bulan', name: 'Sabit Bulan', price: 1200, style: 'blade', dmg: 1.15, spd: 0.95, range: 3, icon: '🌙', color: '#dcc8ff', desc: 'Ayunan sabit sabit bulan, tarikan sabit, putaran helikopter, dan guillotine.' },
];

export const WEAPON_BY_ID: Record<string, WeaponDef> = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

export const TITLES: TitleDef[] = [
  { id: 'pemula', text: 'Pemula', price: 0, wins: 0, c1: '#dcdce6', c2: '#a0a0b4' },
  { id: 'si_kalem', text: 'Si Kalem', price: 100, wins: 0, c1: '#b4f0ff', c2: '#78c8ff' },
  { id: 'petarung', text: 'Petarung', price: 150, wins: 0, c1: '#ffc878', c2: '#ff823c' },
  { id: 'jagoan', text: 'Jagoan Kampung', price: 400, wins: 0, c1: '#96ff96', c2: '#28be5a' },
  { id: 'ninja_kertas', text: 'Ninja Kertas', price: 500, wins: 0, c1: '#f0f0f0', c2: '#5a5a6e' },
  { id: 'monster_combo', text: 'Monster Combo', price: 600, wins: 0, c1: '#ff96dc', c2: '#c832a0' },
  { id: 'raja_pukul', text: 'Raja Pukul', price: 800, wins: 3, c1: '#ffe664', c2: '#ff9600' },
  { id: 'si_bintang', text: 'Pembuat Bintang', price: 900, wins: 5, c1: '#fffab4', c2: '#ffc83c' },
  { id: 'raja_panggung', text: 'Raja Panggung', price: 1200, wins: 8, c1: '#78dcff', c2: '#3c5aff' },
  { id: 'dewa_power', text: 'DEWA POWER', price: 2000, wins: 12, c1: '#ff7878', c2: '#aa003c' },
  { id: 'tak_terkalahkan', text: 'Tak Terkalahkan', price: 2500, wins: 25, c1: '#c896ff', c2: '#5a1ec8' },
  { id: 'legenda', text: 'LEGENDA ADU POWER', price: 4000, wins: 50, c1: '#fff5a0', c2: '#ff50c8' },
];

export const TITLE_BY_ID: Record<string, TitleDef> = Object.fromEntries(TITLES.map((t) => [t.id, t]));

export const RARITY_COLORS: Record<AuraDef['rarity'], string> = {
  Common: '#bec8d7',
  Uncommon: '#5fdc78',
  Rare: '#50afff',
  Epic: '#c35fff',
  Legendary: '#ffc332',
  Mythic: '#ff375f',
};

export const AURAS: AuraDef[] = [
  { id: 'aura_angin', name: 'Aura Angin', rarity: 'Common', weight: 36, icon: '💨', c1: '#b4ebff', c2: '#78c8eb', desc: 'Hembusan angin sepoi-sepoi di sekitar tubuh' },
  { id: 'aura_tanah', name: 'Aura Batu', rarity: 'Common', weight: 26, icon: '🪨', c1: '#c8a578', c2: '#876441', desc: 'Serpihan batu dan debu kekuatan' },
  { id: 'aura_daun', name: 'Aura Rimba', rarity: 'Uncommon', weight: 14, icon: '🍃', c1: '#6ef078', c2: '#28aa50', desc: 'Energi alam hijau yang segar' },
  { id: 'aura_listrik', name: 'Aura Petir', rarity: 'Uncommon', weight: 10, icon: '⚡', c1: '#fff05a', c2: '#ffaa14', desc: 'Percikan listrik statis bertegangan tinggi' },
  { id: 'aura_es', name: 'Aura Kristal Es', rarity: 'Rare', weight: 6, icon: '❄️', c1: '#a0f5ff', c2: '#46a0ff', desc: 'Kristal es berkilau yang membekukan udara' },
  { id: 'aura_api', name: 'Aura Kobaran Api', rarity: 'Rare', weight: 4, icon: '🔥', c1: '#ffa032', c2: '#ff321e', desc: 'Nyala api membara mengelilingi petarung' },
  { id: 'aura_bayangan', name: 'Aura Bayangan', rarity: 'Epic', weight: 2.2, icon: '🌑', c1: '#a550ff', c2: '#2d0f5a', desc: 'Kabut gelap misterius penuh energi ungu' },
  { id: 'aura_galaksi', name: 'Aura Galaksi', rarity: 'Epic', weight: 1.1, icon: '🌌', c1: '#78c8ff', c2: '#d25aff', desc: 'Bintang dan nebula berputar di sekeliling tubuh' },
  { id: 'aura_naga', name: 'Aura Naga Emas', rarity: 'Legendary', weight: 0.5, icon: '🐉', c1: '#ffeb64', c2: '#ff7814', desc: 'Aura keemasan agung sang juara tak terkalahkan' },
  { id: 'aura_blackhole', name: 'Aura Black Hole', rarity: 'Mythic', weight: 0.2, icon: '🕳️', c1: '#aa3cff', c2: '#ff5a28', desc: 'Lubang hitam berputar dengan cakram akresi & hisapan kosmik', special: 'blackhole' },
];

export const AURA_BY_ID: Record<string, AuraDef> = Object.fromEntries(AURAS.map((a) => [a.id, a]));

export const DEFAULT_LOADOUT: PlayerLoadout = {
  s1: 'tinju_angin',
  s2: 'tendangan_petir',
  s3: 'rantai_jerat',
  ult: 'meriam_power',
  weapon: 'tinju',
  title: 'pemula',
  aura: '',
};

const STORAGE_KEY = 'adu_power_profile_v5';

export function createDefaultProfile(): PlayerProfile {
  const ownedSkills: Record<string, boolean> = {};
  const ownedWeapons: Record<string, boolean> = {};
  const ownedTitles: Record<string, boolean> = {};
  SKILLS.forEach((s) => {
    if (s.price === 0) ownedSkills[s.id] = true;
  });
  WEAPONS.forEach((w) => {
    if (w.price === 0) ownedWeapons[w.id] = true;
  });
  TITLES.forEach((t) => {
    if (t.price === 0) ownedTitles[t.id] = true;
  });

  return {
    name: 'Kamu (Petarung)',
    coins: CONFIG.START_COINS,
    wins: 0,
    kos: 0,
    donated: 0,
    owned: {
      skills: ownedSkills,
      weapons: ownedWeapons,
      titles: ownedTitles,
      auras: {},
    },
    loadout: { ...DEFAULT_LOADOUT },
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const def = createDefaultProfile();
    return {
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : def.name,
      coins: typeof parsed.coins === 'number' ? parsed.coins : def.coins,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      kos: typeof parsed.kos === 'number' ? parsed.kos : 0,
      donated: typeof parsed.donated === 'number' ? parsed.donated : 0,
      owned: {
        skills: { ...def.owned.skills, ...(parsed.owned?.skills || {}) },
        weapons: { ...def.owned.weapons, ...(parsed.owned?.weapons || {}) },
        titles: { ...def.owned.titles, ...(parsed.owned?.titles || {}) },
        auras: { ...(parsed.owned?.auras || {}) },
      },
      loadout: {
        ...def.loadout,
        ...(parsed.loadout || {}),
      },
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function rollGachaAura(): AuraDef {
  const totalWeight = AURAS.reduce((acc, a) => acc + a.weight, 0);
  let r = Math.random() * totalWeight;
  for (const a of AURAS) {
    r -= a.weight;
    if (r <= 0) return a;
  }
  return AURAS[0];
}

export const BOT_NAMES = [
  'RajaTinju99',
  'SuryaKilat',
  'NagaKertas',
  'BimaSakti',
  'BayanganID',
  'SakuraSlash',
  'PetirMerah',
  'TornadoBoy',
  'GarudaStrike',
  'KsatriaNeon',
];

export const NPC_LEADERBOARD_WINS = [
  { name: 'RajaTinju99', wins: 42 },
  { name: 'GarudaStrike', wins: 29 },
  { name: 'SakuraSlash', wins: 19 },
  { name: 'SuryaKilat', wins: 14 },
  { name: 'NagaKertas', wins: 9 },
  { name: 'KsatriaNeon', wins: 5 },
];

export const NPC_LEADERBOARD_DONATE = [
  { name: 'SultanPower', donated: 4500 },
  { name: 'BosArena', donated: 2200 },
  { name: 'DewaKoin', donated: 1000 },
  { name: 'RajaTinju99', donated: 500 },
];
