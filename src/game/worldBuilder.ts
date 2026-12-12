import * as THREE from 'three';
import {
  AURAS,
  AURA_BY_ID,
  CONFIG,
  MODES,
  ModeConfig,
  TITLE_BY_ID,
  WEAPON_BY_ID,
} from './data';

const INK_COLOR = 0x141222;

export function makeTextTexture(
  text: string,
  opts: {
    width?: number;
    height?: number;
    bg?: string;
    color?: string;
    fontSize?: number;
    stroke?: string;
    subtext?: string;
    subColor?: string;
  } = {}
): THREE.CanvasTexture {
  const w = opts.width ?? 512;
  const h = opts.height ?? 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  const lines = text.split('\n');
  const fs = opts.fontSize ?? Math.floor(h * (lines.length > 1 ? 0.34 : 0.48));
  ctx.font = `900 ${fs}px "Luckiest Guy", "Fredoka", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const startY = opts.subtext ? h * 0.38 : h * 0.5;
  const lineH = fs * 1.15;
  const baseTop = startY - ((lines.length - 1) * lineH) / 2;

  lines.forEach((line, idx) => {
    const y = baseTop + idx * lineH;
    if (opts.stroke !== 'none') {
      ctx.lineWidth = Math.max(6, fs * 0.16);
      ctx.strokeStyle = opts.stroke ?? '#141222';
      ctx.lineJoin = 'round';
      ctx.strokeText(line, w / 2, y);
    }
    ctx.fillStyle = opts.color ?? '#ffffff';
    ctx.fillText(line, w / 2, y);
  });

  if (opts.subtext) {
    const sfs = Math.floor(fs * 0.55);
    ctx.font = `700 ${sfs}px "Fredoka", sans-serif`;
    ctx.lineWidth = Math.max(4, sfs * 0.14);
    ctx.strokeStyle = '#141222';
    ctx.strokeText(opts.subtext, w / 2, h * 0.76);
    ctx.fillStyle = opts.subColor ?? '#fff096';
    ctx.fillText(opts.subtext, w / 2, h * 0.76);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: THREE.ColorRepresentation,
  opts: {
    ink?: boolean;
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    ry?: number;
    rx?: number;
    rz?: number;
    opacity?: number;
  } = {}
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshToonMaterial({
    color,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.opacity !== undefined && opts.opacity < 1,
    opacity: opts.opacity ?? 1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (opts.ink) {
    const edges = new THREE.EdgesGeometry(geo);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: INK_COLOR })
    );
    mesh.add(line);
  }
  parent.add(mesh);
  return mesh;
}

export function addCylinder(
  parent: THREE.Object3D,
  r: number,
  h: number,
  x: number,
  y: number,
  z: number,
  color: THREE.ColorRepresentation,
  opts: {
    ink?: boolean;
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    segs?: number;
    rBottom?: number;
  } = {}
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, opts.rBottom ?? r, h, opts.segs ?? 32);
  const mat = new THREE.MeshToonMaterial({
    color,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (opts.ink) {
    const edges = new THREE.EdgesGeometry(geo, 30);
    mesh.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: INK_COLOR })));
  }
  parent.add(mesh);
  return mesh;
}

export function addCloud(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const parts = [
    [0, 0, 0, 5.5],
    [-4.2, -0.6, 0.8, 4],
    [4.4, -0.5, -0.6, 4.2],
    [1.2, 1.5, 0.5, 3.6],
    [-2.0, 1.2, -0.7, 3.4],
  ];
  const mat = new THREE.MeshToonMaterial({ color: 0xffffff });
  for (const [px, py, pz, r] of parts) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r * scale, 10, 10), mat);
    m.position.set(px * scale, py * scale, pz * scale);
    m.scale.set(1.25, 0.72, 1.0);
    g.add(m);
  }
  parent.add(g);
}

export interface QueuePadRef {
  mode: ModeConfig;
  center: THREE.Vector3;
  countSprite: THREE.Sprite;
  countTex: THREE.CanvasTexture;
}

export interface LobbyRefs {
  group: THREE.Group;
  center: THREE.Vector3;
  pads: QueuePadRef[];
  shopPos: THREE.Vector3;
  gachaPos: THREE.Vector3;
  donatePos: THREE.Vector3;
  trainingPos: THREE.Vector3;
  gachaChestGroup: THREE.Group;
  gachaChestBaseY: number;
  dummySpawns: THREE.Vector3[];
}

export function buildLobby(scene: THREE.Scene): LobbyRefs {
  const group = new THREE.Group();
  const C0 = new THREE.Vector3(0, 0, 0);

  // Floating grassy island + earthy underside
  addCylinder(group, 78, 5, 0, -2.5, 0, 0x6ed75f, { ink: true, segs: 40 });
  addCylinder(group, 74, 10, 0, -10, 0, 0x966946, { ink: true, segs: 32, rBottom: 44 });
  addCylinder(group, 44, 9, 0, -19.5, 0, 0x735036, { ink: true, segs: 24, rBottom: 18 });

  // Center Plaza
  addCylinder(group, 26, 0.4, 0, 0.2, 0, 0xffe2a0, { segs: 36 });
  addCylinder(group, 20, 0.5, 0, 0.25, 0, 0xfff4d7, { segs: 36 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addBox(group, 2, 0.55, 9, Math.cos(a) * 14, 0.28, Math.sin(a) * 14, 0xffc878, {
      ry: -a + Math.PI / 2,
    });
  }

  // Cobblestone pathways
  addBox(group, 10, 0.4, 30, 0, 0.2, -36, 0xffe2a0);
  addBox(group, 10, 0.4, 24, 0, 0.2, 34, 0xffe2a0);
  addBox(group, 34, 0.4, 9, 32, 0.2, -4, 0xffe2a0);

  // Pink Spawn pad
  addBox(group, 10, 0.6, 10, 0, 0.4, 0, 0xff78c8, { ink: true });

  // Giant Billboard: HANYA ADU POWER, ITU SAJA
  const signGroup = new THREE.Group();
  signGroup.position.set(0, 0, 22);
  for (const sx of [-1, 1]) {
    addBox(signGroup, 3, 24, 3, 22.6 * sx, 12, 0, 0x965f37, { ink: true });
    addBox(signGroup, 7, 1.6, 7, 22.6 * sx, 0.8, 0, 0x6e6482, { ink: true });
  }
  addBox(signGroup, 42.5, 15.5, 1.2, 0, 18.5, 0, 0x3c2d5a, { ink: true });
  const boardMesh = addBox(signGroup, 40, 13, 1.5, 0, 18.5, 0, 0xffd63c, { ink: true });
  const signTex = makeTextTexture('HANYA ADU POWER,\nITU SAJA', {
    width: 1024,
    height: 360,
    bg: '#ffd63c',
    color: '#ffffff',
    fontSize: 96,
  });
  const signPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(39, 12.2),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signPlane.position.set(0, 0, -0.78);
  signPlane.rotation.y = Math.PI;
  boardMesh.add(signPlane);
  const signPlaneFront = signPlane.clone();
  signPlaneFront.position.set(0, 0, 0.78);
  signPlaneFront.rotation.y = 0;
  boardMesh.add(signPlaneFront);
  group.add(signGroup);

  // 3 Queue Pads (2 vs 2, 5 vs 5, CAMPURAN)
  const pads: QueuePadRef[] = [];
  MODES.forEach((mode, idx) => {
    const ang = ((idx - 1) * 38 * Math.PI) / 180;
    const px = Math.sin(ang) * 46;
    const pz = -Math.cos(ang) * 46;
    const padCenter = new THREE.Vector3(px, 0, pz);

    const padGroup = new THREE.Group();
    padGroup.position.set(px, 0, pz);
    const lookYaw = Math.atan2(-px, -pz);
    padGroup.rotation.y = lookYaw;

    addCylinder(padGroup, 11, 0.8, 0, 0.4, 0, 0xffffff, { ink: true });
    addCylinder(padGroup, 9.5, 1, 0, 0.5, 0, mode.color, {
      emissive: mode.color,
      emissiveIntensity: 0.4,
    });

    // Archway
    for (const s of [-1, 1]) {
      addBox(padGroup, 2.2, 16, 2.2, 11 * s, 8, 0, mode.color, { ink: true });
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 14, 14),
        new THREE.MeshToonMaterial({ color: 0xffffff })
      );
      ball.position.set(11 * s, 16.8, 0);
      padGroup.add(ball);
    }
    const header = addBox(padGroup, 26, 5, 1.6, 0, 15, 0, 0xffffff, { ink: true });
    const hTex = makeTextTexture(mode.name, {
      width: 512,
      height: 160,
      bg: '#ffffff',
      color: mode.color,
      fontSize: 78,
    });
    const hp1 = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.4), new THREE.MeshBasicMaterial({ map: hTex }));
    hp1.position.z = 0.82;
    header.add(hp1);
    const hp2 = hp1.clone();
    hp2.position.z = -0.82;
    hp2.rotation.y = Math.PI;
    header.add(hp2);

    const countTex = makeTextTexture(`MASUK ARENA\n(${mode.desc})`, {
      width: 512,
      height: 190,
      color: '#ffffff',
      subtext: 'BERDIRI DI PAD!',
      fontSize: 44,
    });
    const countSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: countTex, transparent: true }));
    countSprite.position.set(0, 8.8, 0);
    countSprite.scale.set(14, 5.2, 1);
    padGroup.add(countSprite);

    group.add(padGroup);
    pads.push({ mode, center: padCenter, countSprite, countTex });
  });

  // Area Latihan (Training Dummies)
  const trainingPos = new THREE.Vector3(0, 0, 48);
  addCylinder(group, 17, 0.5, 0, 0.25, 48, 0xffe2a0, { ink: true });
  for (const sx of [-6, 6]) {
    addBox(group, 1.2, 8, 1.2, sx, 4, 62, 0x965f37, { ink: true });
  }
  const tSign = addBox(group, 16, 4, 1, 0, 8, 62, 0x78d2ff, { ink: true });
  const tTex = makeTextTexture('AREA LATIHAN', {
    width: 512,
    height: 160,
    bg: '#78d2ff',
    color: '#ffffff',
    fontSize: 56,
  });
  const tp1 = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.6), new THREE.MeshBasicMaterial({ map: tTex }));
  tp1.position.z = -0.52;
  tp1.rotation.y = Math.PI;
  tSign.add(tp1);
  const tp2 = tp1.clone();
  tp2.position.z = 0.52;
  tp2.rotation.y = 0;
  tSign.add(tp2);

  const dummySpawns = [
    new THREE.Vector3(-10, 0.5, 48),
    new THREE.Vector3(0, 0.5, 48),
    new THREE.Vector3(10, 0.5, 48),
  ];

  // Toko Power (Kiosk)
  const shopPos = new THREE.Vector3(50, 0, -4);
  const shopGroup = new THREE.Group();
  shopGroup.position.copy(shopPos);
  shopGroup.rotation.y = Math.atan2(-shopPos.x, -shopPos.z);
  addBox(shopGroup, 14, 3.4, 4, 0, 1.7, -1, 0xc88c50, { ink: true });
  addBox(shopGroup, 14.4, 0.5, 4.4, 0, 3.6, -1, 0xfff6e1, { ink: true });
  for (const s2 of [-1, 1]) {
    addBox(shopGroup, 1, 12, 1, s2 * 6.8, 6, 1.5, 0xffffff, { ink: true });
  }
  for (let i = 0; i <= 6; i++) {
    addBox(
      shopGroup,
      2.1,
      0.8,
      7,
      -6.3 + i * 2.1,
      12.2,
      -0.5,
      i % 2 === 0 ? 0xff5078 : 0xffffff,
      { ink: true, rx: -0.21 }
    );
  }
  const sSign = addBox(shopGroup, 12, 3, 0.6, 0, 14.6, 1.5, 0xffd63c, { ink: true });
  const sTex = makeTextTexture('🛒 TOKO POWER', {
    width: 512,
    height: 150,
    bg: '#ffd63c',
    color: '#ffffff',
    fontSize: 56,
  });
  const sp1 = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 2.7), new THREE.MeshBasicMaterial({ map: sTex }));
  sp1.position.z = 0.32;
  sSign.add(sp1);
  const sp2 = sp1.clone();
  sp2.position.z = -0.32;
  sp2.rotation.y = Math.PI;
  sSign.add(sp2);

  for (let i = 1; i <= 4; i++) {
    const col = new THREE.Color().setHSL(i / 5, 0.7, 0.6);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 12, 12),
      new THREE.MeshToonMaterial({ color: col, emissive: col, emissiveIntensity: 0.45 })
    );
    orb.position.set(-4.5 + i * 1.8, 4.6, -1);
    shopGroup.add(orb);
  }
  const shopPromptSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeTextTexture('TEKAN [B] / KLIK TOKO', { width: 512, height: 120, color: '#fff078', fontSize: 38 }),
      transparent: true,
    })
  );
  shopPromptSprite.position.set(0, 7.5, 0);
  shopPromptSprite.scale.set(11, 2.6, 1);
  shopGroup.add(shopPromptSprite);
  group.add(shopGroup);

  // Tempat Gacha Aura (500 Koin)
  const gachaPos = new THREE.Vector3(44, 0, 34);
  const gachaGroup = new THREE.Group();
  gachaGroup.position.copy(gachaPos);
  gachaGroup.rotation.y = Math.atan2(-gachaPos.x, -gachaPos.z);
  addCylinder(gachaGroup, 11.5, 0.8, 0, 0.4, 0, 0x7341c8, { ink: true });
  addCylinder(gachaGroup, 9.2, 0.9, 0, 0.48, 0, 0x321e5f, { ink: true });
  addBox(gachaGroup, 5.6, 2.2, 4.4, 0, 1.9, 0, 0xffcd3c, { ink: true });

  const gachaChestGroup = new THREE.Group();
  const gachaChestBaseY = 4.6;
  gachaChestGroup.position.set(0, gachaChestBaseY, 0);
  addBox(gachaChestGroup, 4.6, 2.3, 3.2, 0, 0, 0, 0x824824, { ink: true });
  addBox(gachaChestGroup, 4.8, 0.42, 3.4, 0, 0.95, 0, 0xffcd32, { ink: true });
  addBox(gachaChestGroup, 0.45, 2.4, 3.35, -1.55, 0, 0, 0xffc32d, { ink: true });
  addBox(gachaChestGroup, 0.45, 2.4, 3.35, 1.55, 0, 0, 0xffc32d, { ink: true });
  addBox(gachaChestGroup, 0.9, 1.0, 0.4, 0, 0.55, 1.7, 0xffeb64, {
    ink: true,
    emissive: 0xffd63c,
    emissiveIntensity: 0.4,
  });
  addBox(gachaChestGroup, 4.7, 1.15, 3.3, 0, 1.72, 0, 0x96562a, { ink: true });
  addBox(gachaChestGroup, 4.5, 0.45, 2.5, 0, 2.4, 0, 0xffcd37, { ink: true });
  gachaGroup.add(gachaChestGroup);

  const gachaSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeTextTexture('🎲 GACHA AURA', {
        width: 512,
        height: 160,
        color: '#ffffff',
        subtext: '500 KOIN • [B] / KLIK',
        subColor: '#ffeb64',
        fontSize: 48,
      }),
      transparent: true,
    })
  );
  gachaSprite.position.set(0, 9.8, 0);
  gachaSprite.scale.set(12, 3.8, 1);
  gachaGroup.add(gachaSprite);
  group.add(gachaGroup);

  // Papan Juara + Podium Top Peringkat & Top Donate
  const boardPos = new THREE.Vector3(-48, 0, -4);
  const boardGroup = new THREE.Group();
  boardGroup.position.copy(boardPos);
  boardGroup.rotation.y = Math.atan2(-boardPos.x, -boardPos.z);

  addBox(boardGroup, 16, 12, 1.4, 0, 7, 0, 0x3a3264, { ink: true });
  const bPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(14.8, 10.8),
    new THREE.MeshBasicMaterial({
      map: makeTextTexture('🏆 PAPAN JUARA', {
        width: 512,
        height: 360,
        bg: '#272048',
        color: '#ffdc64',
        subtext: 'KLIK / [B] LIHAT PERINGKAT',
        fontSize: 52,
      }),
    })
  );
  bPlane.position.set(0, 7, 0.74);
  boardGroup.add(bPlane);

  const buildPodium = (offsetX: number, label: string, accent: number) => {
    const pg = new THREE.Group();
    pg.position.set(offsetX, 0, 2.5);
    const hdr = addBox(pg, 11, 2, 0.7, 0, 10.5, -1.5, accent, { ink: true });
    const hPl = new THREE.Mesh(
      new THREE.PlaneGeometry(10.2, 1.7),
      new THREE.MeshBasicMaterial({
        map: makeTextTexture(label, { width: 512, height: 110, bg: `#${accent.toString(16).padStart(6, '0')}`, fontSize: 46 }),
      })
    );
    hPl.position.z = 0.37;
    hdr.add(hPl);

    const specs = [
      { x: 0, h: 4.8, col: 0xffcd37 },
      { x: -3.8, h: 3.2, col: 0xd2dcee },
      { x: 3.8, h: 2.2, col: 0xdc9155 },
    ];
    for (const sp of specs) {
      addBox(pg, 3.6, sp.h, 3.6, sp.x, sp.h * 0.5, 0, sp.col, { ink: true });
    }
    boardGroup.add(pg);
  };
  buildPodium(-15, '👑 TOP PERINGKAT', 0xffaf2d);
  buildPodium(15, '💎 TOP DONATE', 0x46c8ff);

  // Pad Donasi Koin
  addBox(boardGroup, 6.2, 0.6, 4.4, 15, 0.3, 6.6, 0x50d7ff, {
    ink: true,
    emissive: 0x30a8ff,
    emissiveIntensity: 0.45,
  });
  const dSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeTextTexture('💎 DONASI KOIN', {
        width: 512,
        height: 140,
        color: '#a0f0ff',
        subtext: 'TEKAN [B] / KLIK',
        fontSize: 44,
      }),
      transparent: true,
    })
  );
  dSprite.position.set(15, 3.5, 6.6);
  dSprite.scale.set(9.5, 2.7, 1);
  boardGroup.add(dSprite);
  group.add(boardGroup);

  const donatePos = boardPos.clone().add(
    new THREE.Vector3(15, 0, 6.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), boardGroup.rotation.y)
  );

  // Floating Clouds around Lobby
  const cloudSpots = [
    [-90, 26, -70, 1.9],
    [95, 34, -85, 2.2],
    [110, 18, 60, 1.8],
    [-95, 22, 85, 2.0],
    [0, 42, -125, 2.5],
    [-35, -14, -105, 2.1],
    [60, -10, 110, 1.7],
  ];
  for (const [cx, cy, cz, cs] of cloudSpots) {
    addCloud(group, cx, cy, cz, cs);
  }

  scene.add(group);

  return {
    group,
    center: C0,
    pads,
    shopPos,
    gachaPos,
    donatePos,
    trainingPos,
    gachaChestGroup,
    gachaChestBaseY,
    dummySpawns,
  };
}

export interface ArenaRefs {
  group: THREE.Group;
  center: THREE.Vector3;
  radius: number;
  spawnA: THREE.Vector3;
  spawnB: THREE.Vector3;
}

export function buildArena(scene: THREE.Scene, center: THREE.Vector3): ArenaRefs {
  const group = new THREE.Group();
  group.position.copy(center);
  const R = CONFIG.ARENA_RADIUS;

  // Main fighting disc
  addCylinder(group, R, 4, 0, -2, 0, 0x3b3556, { ink: true, segs: 48 });
  addCylinder(group, R - 2.5, 0.45, 0, 0.22, 0, 0x4b446d, { segs: 48 });
  // Glowing outer ring
  const ringGeo = new THREE.RingGeometry(R - 1.6, R - 0.3, 64);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x5ae6ff,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.48;
  group.add(ring);

  // Center emblem line
  addBox(group, 1.2, 0.08, R * 1.85, 0, 0.46, 0, 0xffd63c, { emissive: 0xffc828, emissiveIntensity: 0.35 });
  // Spawn pads A (Biru) & B (Merah)
  addCylinder(group, 6.5, 0.35, -32, 0.45, 0, 0x3c96ff, { emissive: 0x3c96ff, emissiveIntensity: 0.45 });
  addCylinder(group, 6.5, 0.35, 32, 0.45, 0, 0xff4650, { emissive: 0xff4650, emissiveIntensity: 0.45 });

  // Underside rock
  addCylinder(group, R * 0.85, 16, 0, -12, 0, 0x26213d, { ink: true, segs: 24, rBottom: R * 0.32 });

  // Clouds around arena
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    addCloud(group, Math.cos(a) * 115, -15 + (i % 3) * 24, Math.sin(a) * 115, 2.0);
  }

  scene.add(group);
  return {
    group,
    center: center.clone(),
    radius: R,
    spawnA: center.clone().add(new THREE.Vector3(-32, 0.5, 0)),
    spawnB: center.clone().add(new THREE.Vector3(32, 0.5, 0)),
  };
}

export interface FighterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Mesh;
  head: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  weaponGroup: THREE.Group;
  auraGroup: THREE.Group;
  shieldMesh: THREE.Mesh;
  labelSprite: THREE.Sprite;
  labelTex: THREE.CanvasTexture;
  wispMeshes: THREE.Mesh[];
  bhCore?: THREE.Mesh;
  bhHalo?: THREE.Mesh;
  bhDisc?: THREE.Mesh;
}

export function buildWeaponMesh(weaponId: string): THREE.Group {
  const g = new THREE.Group();
  const w = WEAPON_BY_ID[weaponId];
  if (!w || w.id === 'tinju') return g;

  const col = new THREE.Color(w.color);
  switch (w.id) {
    case 'sarung_emas':
      addBox(g, 1.08, 1.15, 1.08, 0, -1.35, 0, 0xffcd3c, {
        ink: true,
        emissive: 0xffaa00,
        emissiveIntensity: 0.25,
      });
      break;
    case 'pedang_besi':
      addBox(g, 0.22, 0.9, 0.22, 0, -1.3, 0, 0x553b26, { ink: true });
      addBox(g, 0.9, 0.22, 0.3, 0, -1.35, 0.45, 0xd8b45c, { ink: true });
      addBox(g, 0.16, 0.26, 3.6, 0, -1.35, 2.3, 0xd8dde8, { ink: true });
      break;
    case 'katana_neon':
      addBox(g, 0.2, 0.2, 1.0, 0, -1.35, 0.2, 0x1e1e2e, { ink: true });
      addBox(g, 0.65, 0.65, 0.15, 0, -1.35, 0.72, 0x5ae6ff, { emissive: 0x5ae6ff, emissiveIntensity: 0.6 });
      addBox(g, 0.12, 0.22, 4.1, 0, -1.35, 2.8, 0x5ae6ff, {
        ink: true,
        emissive: 0x38d8ff,
        emissiveIntensity: 0.8,
      });
      break;
    case 'tongkat_sihir': {
      addBox(g, 0.22, 0.22, 4.2, 0, -1.35, 1.8, 0x6b3e9e, { ink: true });
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55),
        new THREE.MeshToonMaterial({ color: 0xd078ff, emissive: 0xb048ff, emissiveIntensity: 0.8 })
      );
      gem.position.set(0, -1.35, 4.1);
      g.add(gem);
      break;
    }
    case 'kapak_viking':
      addBox(g, 0.26, 0.26, 3.8, 0, -1.35, 1.7, 0x7c5032, { ink: true });
      addBox(g, 0.22, 1.7, 1.3, 0, -1.35, 3.3, 0xb8c2d4, { ink: true });
      break;
    case 'palu_raksasa':
      addBox(g, 0.28, 0.28, 4.2, 0, -1.35, 1.8, 0x5a3822, { ink: true });
      addBox(g, 1.5, 1.4, 2.2, 0, -1.35, 3.7, col, { ink: true });
      break;
    case 'sabit_bulan':
      addBox(g, 0.2, 0.2, 4.4, 0, -1.35, 1.9, 0x2e2444, { ink: true });
      addBox(g, 0.18, 2.4, 0.85, 0, -1.9, 3.9, 0xdcc8ff, {
        ink: true,
        emissive: 0xaa78ff,
        emissiveIntensity: 0.65,
      });
      break;
  }
  return g;
}

export function createFighterRig(
  opts: {
    name: string;
    titleId?: string;
    torsoColor: number;
    limbColor?: number;
    headColor?: number;
    weaponId?: string;
    auraId?: string;
    isDummy?: boolean;
  }
): FighterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 2.6;
  root.add(bodyPivot);

  const torso = addBox(bodyPivot, 2.0, 2.1, 1.05, 0, 0.35, 0, opts.torsoColor, { ink: true });
  const head = addBox(
    bodyPivot,
    1.35,
    1.35,
    1.35,
    0,
    2.15,
    0,
    opts.headColor ?? (opts.isDummy ? 0xffe096 : 0xffd6b0),
    { ink: true }
  );

  // Cute comic eyes facing +Z
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x141222 });
  for (const sx of [-0.28, 0.28]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.08), eyeMat);
    eye.position.set(sx, 0.1, 0.68);
    head.add(eye);
  }
  if (opts.isDummy) {
    // Target mark on dummy chest
    const targetMark = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.48, 20),
      new THREE.MeshBasicMaterial({ color: 0xff4650, side: THREE.DoubleSide })
    );
    targetMark.position.set(0, 0, 0.55);
    torso.add(targetMark);
  }

  const limbCol = opts.limbColor ?? 0x322b4d;
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-1.45, 1.2, 0);
  addBox(leftArmPivot, 0.85, 1.9, 0.85, 0, -0.75, 0, opts.headColor ?? 0xffd6b0, { ink: true });
  bodyPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(1.45, 1.2, 0);
  addBox(rightArmPivot, 0.85, 1.9, 0.85, 0, -0.75, 0, opts.headColor ?? 0xffd6b0, { ink: true });
  bodyPivot.add(rightArmPivot);

  const weaponGroup = buildWeaponMesh(opts.weaponId ?? 'tinju');
  rightArmPivot.add(weaponGroup);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.52, -0.7, 0);
  addBox(leftLegPivot, 0.9, 1.9, 0.9, 0, -0.95, 0, limbCol, { ink: true });
  bodyPivot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.52, -0.7, 0);
  addBox(rightLegPivot, 0.9, 1.9, 0.9, 0, -0.95, 0, limbCol, { ink: true });
  bodyPivot.add(rightLegPivot);

  // Block energy shield
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 18, 18),
    new THREE.MeshBasicMaterial({
      color: 0x80d8ff,
      transparent: true,
      opacity: 0.34,
      wireframe: true,
    })
  );
  shieldMesh.position.y = 0.2;
  shieldMesh.visible = false;
  bodyPivot.add(shieldMesh);

  // Aura group
  const auraGroup = new THREE.Group();
  auraGroup.position.y = 2.6;
  root.add(auraGroup);

  // Overhead Label Sprite (Name + Title + HP + Energy)
  const labelTex = makeTextTexture(opts.name, { width: 512, height: 180 });
  const labelSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex, transparent: true }));
  labelSprite.position.set(0, 6.4, 0);
  labelSprite.scale.set(6.5, 2.3, 1);
  root.add(labelSprite);

  const rig: FighterRig = {
    root,
    bodyPivot,
    torso,
    head,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    weaponGroup,
    auraGroup,
    shieldMesh,
    labelSprite,
    labelTex,
    wispMeshes: [],
  };

  applyAuraToRig(rig, opts.auraId ?? '');
  updateFighterLabel(rig, opts.name, opts.titleId ?? 'pemula', 100, 100, 0, opts.isDummy);
  return rig;
}

export function applyWeaponToRig(rig: FighterRig, weaponId: string): void {
  rig.rightArmPivot.remove(rig.weaponGroup);
  rig.weaponGroup = buildWeaponMesh(weaponId);
  rig.rightArmPivot.add(rig.weaponGroup);
}

export function applyAuraToRig(rig: FighterRig, auraId: string): void {
  while (rig.auraGroup.children.length > 0) {
    rig.auraGroup.remove(rig.auraGroup.children[0]);
  }
  rig.wispMeshes = [];
  rig.bhCore = undefined;
  rig.bhHalo = undefined;
  rig.bhDisc = undefined;

  if (!auraId) return;
  const aura = AURA_BY_ID[auraId] ?? AURAS.find((a) => a.id === auraId);
  if (!aura) return;

  const c1 = new THREE.Color(aura.c1);
  const c2 = new THREE.Color(aura.c2);
  const count = aura.special === 'blackhole' ? 4 : 3;
  for (let i = 0; i < count; i++) {
    const col = i % 2 === 0 ? c1 : c2;
    const wisp = new THREE.Mesh(
      new THREE.SphereGeometry(aura.special === 'blackhole' ? 0.36 : 0.28, 10, 10),
      new THREE.MeshBasicMaterial({ color: col })
    );
    rig.auraGroup.add(wisp);
    rig.wispMeshes.push(wisp);
  }

  // Ground halo ring
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(2.1, 2.6, 32),
    new THREE.MeshBasicMaterial({ color: c1, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = -2.25;
  rig.auraGroup.add(haloRing);

  if (aura.special === 'blackhole') {
    const bhCore = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0x050308 })
    );
    bhCore.position.set(0, 0.9, -2.9);
    rig.auraGroup.add(bhCore);

    const bhHalo = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 18, 18),
      new THREE.MeshBasicMaterial({ color: c1, transparent: true, opacity: 0.42 })
    );
    bhHalo.position.copy(bhCore.position);
    rig.auraGroup.add(bhHalo);

    const bhDisc = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 3.1, 32),
      new THREE.MeshBasicMaterial({ color: c2, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    bhDisc.position.copy(bhCore.position);
    bhDisc.rotation.x = Math.PI * 0.38;
    rig.auraGroup.add(bhDisc);

    rig.bhCore = bhCore;
    rig.bhHalo = bhHalo;
    rig.bhDisc = bhDisc;
  }
}

export function updateFighterLabel(
  rig: FighterRig,
  name: string,
  titleId: string,
  hp: number,
  maxHp: number,
  energy: number,
  isDummy = false,
  teamColor?: string
): void {
  const canvas = rig.labelTex.image as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const title = TITLE_BY_ID[titleId];
  if (!isDummy && title) {
    ctx.font = '800 28px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#141222';
    ctx.strokeText(`[${title.text}]`, w / 2, 28);
    ctx.fillStyle = title.c1;
    ctx.fillText(`[${title.text}]`, w / 2, 28);
  }

  ctx.font = '900 36px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#141222';
  ctx.strokeText(name, w / 2, 68);
  ctx.fillStyle = teamColor ?? '#ffffff';
  ctx.fillText(name, w / 2, 68);

  // HP Bar
  const barX = 76;
  const barW = w - 152;
  const hpRatio = Math.max(0, Math.min(1, hp / maxHp));
  ctx.fillStyle = '#141222';
  ctx.fillRect(barX - 4, 96, barW + 8, 30);
  ctx.fillStyle = '#3a324d';
  ctx.fillRect(barX, 100, barW, 22);
  ctx.fillStyle = hpRatio > 0.45 ? '#5ae66e' : hpRatio > 0.2 ? '#ffc83c' : '#ff4c58';
  ctx.fillRect(barX, 100, barW * hpRatio, 22);

  // Energy Bar (for non-dummies)
  if (!isDummy) {
    const enRatio = Math.max(0, Math.min(1, energy / CONFIG.MAX_ENERGY));
    ctx.fillStyle = '#141222';
    ctx.fillRect(barX - 4, 130, barW + 8, 18);
    ctx.fillStyle = '#2d2444';
    ctx.fillRect(barX, 133, barW, 12);
    ctx.fillStyle = enRatio >= 1 ? '#ffeb5a' : '#aa6eff';
    ctx.fillRect(barX, 133, barW * enRatio, 12);
  }

  rig.labelTex.needsUpdate = true;
}
