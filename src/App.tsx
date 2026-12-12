import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, HelpCircle, LogOut } from 'lucide-react';
import {
  AuraDef,
  CONFIG,
  PlayerProfile,
  RARITY_COLORS,
  SKILL_BY_ID,
  TITLE_BY_ID,
  WEAPON_BY_ID,
  loadProfile,
  saveProfile,
} from './game/data';
import {
  ClashUiState,
  ComicPopup,
  CutInData,
  GameEngine,
  HudState,
  ModalType,
} from './game/GameEngine';
import { sound } from './game/sound';
import { ShopModal } from './components/ShopModal';
import { GachaModal } from './components/GachaModal';
import { DonateLeaderboardModal } from './components/DonateLeaderboardModal';

const INITIAL_HUD: HudState = {
  mode: 'lobby',
  hp: CONFIG.MAX_HP,
  maxHp: CONFIG.MAX_HP,
  energy: 0,
  maxEnergy: CONFIG.MAX_ENERGY,
  blocking: false,
  stunned: false,
  buffActive: false,
  nearPrompt: null,
  queueCountdown: null,
  cooldowns: { dash: 0, s1: 0, s2: 0, s3: 0, ult: 0 },
  matchInfo: null,
};

const INITIAL_CLASH: ClashUiState = {
  active: false,
  value: 0.5,
  timeLeft: 0,
  playerName: '',
  enemyName: '',
  playerSkill: '',
  enemySkill: '',
  playerColor: '#3c96ff',
  enemyColor: '#ff4650',
};

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [clash, setClash] = useState<ClashUiState>(INITIAL_CLASH);
  const [modal, setModal] = useState<ModalType>(null);
  const [muted, setMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const [banner, setBanner] = useState<{ title: string; sub?: string } | null>(null);
  const [cutIn, setCutIn] = useState<CutInData | null>(null);
  const [popups, setPopups] = useState<ComicPopup[]>([]);
  const [feeds, setFeeds] = useState<Array<{ id: number; text: string; color: string }>>([]);

  const bannerTimer = useRef<number | null>(null);
  const cutInTimer = useRef<number | null>(null);
  const feedSeq = useRef(1);

  const pushFeed = useCallback((text: string, color = '#ffffff') => {
    const id = feedSeq.current++;
    setFeeds((prev) => [...prev.slice(-3), { id, text, color }]);
    window.setTimeout(() => {
      setFeeds((prev) => prev.filter((f) => f.id !== id));
    }, 3600);
  }, []);

  const updateAndSaveProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      saveProfile(next);
      if (engineRef.current) {
        engineRef.current.syncProfile(next.name, next.loadout);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!mountRef.current) return;
    const initProf = loadProfile();
    const engine = new GameEngine(
      mountRef.current,
      { name: initProf.name, loadout: initProf.loadout },
      {
        onHudUpdate: (nextHud) => setHud(nextHud),
        onToast: (text, color) => pushFeed(text, color ?? '#ffdf66'),
        onBanner: (title, sub, durationMs = 2000) => {
          setBanner({ title, sub });
          if (bannerTimer.current) window.clearTimeout(bannerTimer.current);
          bannerTimer.current = window.setTimeout(() => setBanner(null), durationMs);
        },
        onFeed: (text, color) => pushFeed(text, color ?? '#ffffff'),
        onCutIn: (data) => {
          setCutIn(data);
          if (cutInTimer.current) window.clearTimeout(cutInTimer.current);
          cutInTimer.current = window.setTimeout(() => setCutIn(null), 1350);
        },
        onPopup: (popup) => {
          setPopups((prev) => [...prev.slice(-10), popup]);
          window.setTimeout(() => {
            setPopups((prev) => prev.filter((p) => p.id !== popup.id));
          }, 700);
        },
        onClashUpdate: (cl) => setClash(cl),
        onOpenModal: (m) => setModal(m),
        onMatchReward: (coins, won, kos) => {
          updateAndSaveProfile((prev) => ({
            ...prev,
            coins: prev.coins + coins,
            wins: prev.wins + (won ? 1 : 0),
            kos: prev.kos + kos,
          }));
          pushFeed(`🎁 Hadiah Pertandingan: +${coins} Koin!`, '#ffdf66');
        },
        onDummyHitCoin: (coins) => {
          updateAndSaveProfile((prev) => ({ ...prev, coins: prev.coins + coins }));
        },
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushFeed, updateAndSaveProfile]);

  useEffect(() => {
    engineRef.current?.setModalOpen(modal !== null || showHelp);
  }, [modal, showHelp]);

  const handleBuy = (kind: 'skill' | 'weapon' | 'title', id: string) => {
    updateAndSaveProfile((prev) => {
      let price = 0;
      let reqWins = 0;
      if (kind === 'skill') {
        const s = SKILL_BY_ID[id];
        if (!s || prev.owned.skills[id]) return prev;
        price = s.price;
      } else if (kind === 'weapon') {
        const w = WEAPON_BY_ID[id];
        if (!w || prev.owned.weapons[id]) return prev;
        price = w.price;
      } else {
        const t = TITLE_BY_ID[id];
        if (!t || prev.owned.titles[id]) return prev;
        price = t.price;
        reqWins = t.wins;
      }
      if (prev.coins < price || prev.wins < reqWins) return prev;
      sound.play('gachaWin', 1.15, 0.25);

      const nextOwned = {
        skills: { ...prev.owned.skills },
        weapons: { ...prev.owned.weapons },
        titles: { ...prev.owned.titles },
        auras: { ...prev.owned.auras },
      };
      if (kind === 'skill') nextOwned.skills[id] = true;
      if (kind === 'weapon') nextOwned.weapons[id] = true;
      if (kind === 'title') nextOwned.titles[id] = true;

      return { ...prev, coins: prev.coins - price, owned: nextOwned };
    });
  };

  const handleEquipSkill = (id: string, slot: 's1' | 's2' | 's3' | 'ult') => {
    sound.play('click', 1.2);
    updateAndSaveProfile((prev) => {
      const loadout = { ...prev.loadout };
      if (slot === 'ult') {
        loadout.ult = id;
      } else {
        const old = loadout[slot];
        for (const k of ['s1', 's2', 's3'] as const) {
          if (k !== slot && loadout[k] === id) loadout[k] = old;
        }
        loadout[slot] = id;
      }
      return { ...prev, loadout };
    });
  };

  const handleEquipWeapon = (id: string) => {
    sound.play('click', 1.2);
    updateAndSaveProfile((prev) => ({
      ...prev,
      loadout: { ...prev.loadout, weapon: id },
    }));
  };

  const handleEquipTitle = (id: string) => {
    sound.play('click', 1.2);
    updateAndSaveProfile((prev) => ({
      ...prev,
      loadout: { ...prev.loadout, title: id },
    }));
  };

  const handleEquipAura = (id: string) => {
    sound.play('click', 1.2);
    updateAndSaveProfile((prev) => ({
      ...prev,
      loadout: { ...prev.loadout, aura: id },
    }));
  };

  const handleGachaComplete = (won: AuraDef) => {
    updateAndSaveProfile((prev) => {
      const shouldAutoEquip =
        prev.loadout.aura === '' || won.rarity === 'Legendary' || won.rarity === 'Mythic';
      return {
        ...prev,
        coins: Math.max(0, prev.coins - CONFIG.GACHA_COST),
        owned: {
          ...prev.owned,
          auras: { ...prev.owned.auras, [won.id]: true },
        },
        loadout: {
          ...prev.loadout,
          aura: shouldAutoEquip ? won.id : prev.loadout.aura,
        },
      };
    });
    pushFeed(`🎲 Dapat ${won.name} (${won.rarity})!`, RARITY_COLORS[won.rarity]);
  };

  const handleDonate = (amount: number) => {
    if (profile.coins < amount) return;
    sound.play('gachaWin', 1.25, 0.25);
    updateAndSaveProfile((prev) => ({
      ...prev,
      coins: prev.coins - amount,
      donated: prev.donated + amount,
    }));
    pushFeed(`💎 Terima kasih donasi ${amount} Koin!`, '#66dcff');
  };

  const s1 = SKILL_BY_ID[profile.loadout.s1];
  const s2 = SKILL_BY_ID[profile.loadout.s2];
  const s3 = SKILL_BY_ID[profile.loadout.s3];
  const ult = SKILL_BY_ID[profile.loadout.ult];
  const ultReady = hud.energy >= CONFIG.MAX_ENERGY || hud.mode === 'lobby';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#18142b]">
      {/* 3D Canvas Container */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Top-Left Player Stats + Help/Mute */}
      <div className="pointer-events-none fixed top-3 left-3 z-20 flex flex-col gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="comic-border-sm rounded-xl bg-[#241f3d]/95 px-3 py-1.5 text-xs font-black text-[#ffdf66]">
            💰 {profile.coins.toLocaleString()}
          </div>
          <div className="comic-border-sm rounded-xl bg-[#241f3d]/95 px-3 py-1.5 text-xs font-black text-[#6eff8f]">
            🏆 {profile.wins} Menang
          </div>
          <div className="comic-border-sm rounded-xl bg-[#241f3d]/95 px-3 py-1.5 text-xs font-black text-[#ff8794]">
            ⚔️ {profile.kos} KO
          </div>
          <button
            onClick={() => {
              sound.muted = !muted;
              setMuted(!muted);
            }}
            className="comic-border-sm flex h-8 w-8 items-center justify-center rounded-xl bg-[#241f3d]/95 text-white hover:bg-[#38305e]"
            title={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-[#ff6d7c]" /> : <Volume2 className="h-4 w-4 text-[#78e6ff]" />}
          </button>
          <button
            onClick={() => setShowHelp((v) => !v)}
            className="comic-border-sm flex h-8 w-8 items-center justify-center rounded-xl bg-[#241f3d]/95 text-[#ffdf66] hover:bg-[#38305e]"
            title="Kontrol Permainan"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>

        {/* HP & Energy Mini Bar */}
        <div className="comic-border-sm w-56 rounded-2xl bg-[#201b36]/90 p-2">
          <div className="mb-1 flex items-center justify-between text-[11px] font-black">
            <span className="text-white">HP {hud.hp}/{hud.maxHp}</span>
            <span className="text-[#d4a8ff]">⚡ {hud.energy}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full border-2 border-[#141222] bg-[#3a3154]">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${(hud.hp / hud.maxHp) * 100}%`,
                backgroundColor: hud.hp > 45 ? '#5ae66e' : hud.hp > 20 ? '#ffc83c' : '#ff4c58',
              }}
            />
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full border border-[#141222] bg-[#2a2242]">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${(hud.energy / hud.maxEnergy) * 100}%`,
                backgroundColor: hud.energy >= 100 ? '#ffeb5a' : '#aa6eff',
              }}
            />
          </div>
        </div>
      </div>

      {/* Top-Right Quick Navigation / Match Shortcuts */}
      <div className="fixed top-3 right-3 z-20 flex flex-wrap justify-end gap-1.5">
        {hud.mode === 'lobby' ? (
          <>
            <button
              onClick={() => {
                sound.play('click');
                setModal('shop');
              }}
              className="comic-border-sm rounded-xl bg-[#ffb830] px-3 py-1.5 text-xs font-black text-[#141222] hover:brightness-105"
            >
              🛒 TOKO
            </button>
            <button
              onClick={() => {
                sound.play('click');
                setModal('gacha');
              }}
              className="comic-border-sm rounded-xl bg-[#9b59ff] px-3 py-1.5 text-xs font-black text-white hover:brightness-110"
            >
              🎲 GACHA
            </button>
            <button
              onClick={() => {
                sound.play('click');
                setModal('donate');
              }}
              className="comic-border-sm rounded-xl bg-[#46c8ff] px-3 py-1.5 text-xs font-black text-[#141222] hover:brightness-105"
            >
              🏆 PAPAN
            </button>
            <button
              onClick={() => {
                sound.play('click');
                engineRef.current?.teleportLobbyStation('training');
              }}
              className="comic-border-sm rounded-xl bg-[#38305e] px-3 py-1.5 text-xs font-black text-white hover:bg-[#4b407d]"
            >
              🥊 LATIHAN
            </button>
            <button
              onClick={() => {
                sound.play('click');
                engineRef.current?.startQuickMatch('mix');
              }}
              className="comic-border-sm rounded-xl bg-[#ff5263] px-3 py-1.5 text-xs font-black text-white hover:brightness-110"
            >
              ⚔️ 1v1
            </button>
            <button
              onClick={() => {
                sound.play('click');
                engineRef.current?.startQuickMatch('duo');
              }}
              className="comic-border-sm rounded-xl bg-[#3c96ff] px-3 py-1.5 text-xs font-black text-white hover:brightness-110"
            >
              ⚔️ 2v2
            </button>
            <a
              href="/Hanya%20Adu%20Power%20Itu%20Saja%20v508877.rbxlx"
              download="Hanya Adu Power Itu Saja v508877.rbxlx"
              onClick={() => sound.play('click')}
              title="Download file Roblox Studio (.rbxlx) yang sudah diperbaiki"
              className="comic-border-sm rounded-xl bg-[#5ae66e] px-3 py-1.5 text-xs font-black text-[#141222] hover:brightness-105"
            >
              ⬇️ .RBXLX
            </a>
          </>
        ) : (
          <button
            onClick={() => {
              sound.play('click');
              engineRef.current?.returnToLobby();
            }}
            className="comic-border-sm flex items-center gap-1.5 rounded-xl bg-[#ff5263] px-3 py-1.5 text-xs font-black text-white hover:brightness-110"
          >
            <LogOut className="h-3.5 w-3.5" /> KEMBALI KE LOBBY
          </button>
        )}
      </div>

      {/* Match Scoreboard (Top Center) */}
      {hud.matchInfo && (
        <div className="pointer-events-none fixed top-3 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center">
          <div className="comic-border-sm flex items-center gap-3 rounded-2xl bg-[#221e38]/95 px-4 py-1.5">
            <span className="font-comic text-2xl text-[#45a2ff] text-outline-sm">
              {hud.matchInfo.scoreA}
            </span>
            <span className="text-xs font-black text-white">VS</span>
            <span className="font-comic text-2xl text-[#ff5263] text-outline-sm">
              {hud.matchInfo.scoreB}
            </span>
          </div>
          <div className="mt-1 rounded-lg bg-[#141222]/85 px-2.5 py-0.5 text-[11px] font-black text-[#ffeb78]">
            {hud.matchInfo.modeName} • RONDE {hud.matchInfo.round}/{hud.matchInfo.maxRounds}
          </div>
          {hud.matchInfo.spectating && (
            <div className="mt-1 rounded-lg bg-[#ff4c58] px-2.5 py-0.5 text-[11px] font-black text-white">
              KAMU KO — MENONTON RONDE
            </div>
          )}
        </div>
      )}

      {/* Kill & Toast Feed */}
      <div className="pointer-events-none fixed top-24 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1">
        {feeds.map((f) => (
          <div
            key={f.id}
            className="comic-border-sm rounded-xl bg-[#18142b]/90 px-3 py-1 text-xs font-black text-outline-sm"
            style={{ color: f.color }}
          >
            {f.text}
          </div>
        ))}
      </div>

      {/* Center Announcement Banner */}
      {banner && (
        <div className="pointer-events-none fixed top-[26%] left-1/2 z-30 -translate-x-1/2 -translate-y-1/2 text-center">
          <div className="animate-pop font-comic text-4xl tracking-wider text-[#ffe13c] text-outline sm:text-5xl">
            {banner.title}
          </div>
          {banner.sub && (
            <div className="mt-1 text-sm font-black text-white text-outline-sm sm:text-base">
              {banner.sub}
            </div>
          )}
        </div>
      )}

      {/* Ultimate Cut-In Comic Stripe */}
      {cutIn && (
        <div
          key={cutIn.id}
          className="animate-cutin pointer-events-none fixed top-[42%] right-0 left-0 z-40 flex h-24 items-center justify-between border-y-4 border-[#141222] px-8 shadow-2xl"
          style={{
            background: `linear-gradient(90deg, ${cutIn.color2} 0%, ${cutIn.color} 100%)`,
          }}
        >
          <div className="flex items-center gap-4">
            <span className="text-5xl drop-shadow-md">{cutIn.icon}</span>
            <div>
              <div className="text-xs font-black tracking-widest text-white/90 text-outline-sm">
                {cutIn.name} — JURUS PAMUNGKAS!
              </div>
              <div className="font-comic text-3xl text-white text-outline sm:text-4xl">
                ⚡ {cutIn.skillName} ⚡
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Comic Damage Popups */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        {popups.map((p) => (
          <div
            key={p.id}
            className="animate-pop absolute -translate-x-1/2 -translate-y-1/2 text-center"
            style={{ left: p.x, top: p.y }}
          >
            <div className="font-comic text-2xl text-outline" style={{ color: p.color }}>
              {p.text}
            </div>
            {p.dmg !== undefined && (
              <div className="text-xs font-black text-white text-outline-sm">-{p.dmg}</div>
            )}
          </div>
        ))}
      </div>

      {/* Queue Countdown / Near Prompt */}
      {hud.queueCountdown && (
        <div className="pointer-events-none fixed bottom-28 left-1/2 z-20 -translate-x-1/2">
          <div className="comic-border rounded-2xl bg-[#241f3d]/95 px-5 py-2.5 text-center">
            <div className="font-comic text-xl text-[#ffdf66] text-outline-sm">
              MEMASUKI {hud.queueCountdown.modeName}... {hud.queueCountdown.secondsLeft}
            </div>
            <div className="text-xs font-bold text-white/80">Keluar dari pad untuk batal</div>
          </div>
        </div>
      )}

      {!hud.queueCountdown && hud.nearPrompt && !clash.active && (
        <div className="fixed bottom-28 left-1/2 z-20 -translate-x-1/2">
          <button
            onClick={() => engineRef.current?.triggerAction('interact')}
            className="comic-border rounded-2xl bg-[#ffd63c] px-5 py-2 font-comic text-lg text-[#141222] transition hover:brightness-105 active:translate-y-0.5"
          >
            {hud.nearPrompt.label}
          </button>
        </div>
      )}

      {/* ⚡ ADU KEKUATAN! (Power Clash Overlay) */}
      {clash.active && (
        <div className="fixed right-0 bottom-6 left-0 z-40 mx-auto flex w-full max-w-lg flex-col items-center px-4">
          <div className="font-comic mb-1.5 text-2xl text-[#ffeb5a] text-outline">
            ⚡ ADU KEKUATAN! ⚡ {clash.timeLeft.toFixed(1)}s
          </div>
          {/* Tug-of-war bar */}
          <div className="comic-border relative h-7 w-full overflow-hidden rounded-full bg-[#ff4c58]">
            <div
              className="h-full bg-[#3c96ff] transition-all duration-75"
              style={{ width: `${clash.value * 100}%` }}
            />
            <div
              className="comic-border-sm absolute top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-sm"
              style={{ left: `${clash.value * 100}%` }}
            >
              ⚡
            </div>
          </div>
          <div className="mt-1 flex w-full justify-between text-xs font-black text-outline-sm">
            <span className="text-[#78c8ff]">
              {clash.playerName} ({clash.playerSkill})
            </span>
            <span className="text-[#ff8590]">
              {clash.enemyName} ({clash.enemySkill})
            </span>
          </div>

          <button
            onClick={() => engineRef.current?.pressClash()}
            className="comic-border mt-3 rounded-3xl bg-[#ffd232] px-10 py-4 font-comic text-2xl text-white text-outline transition active:scale-95"
          >
            KLIK / SPASI TERUS!
          </button>
        </div>
      )}

      {/* Bottom Action Hotbar */}
      {!clash.active && (
        <div className="fixed bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-end gap-1.5 sm:gap-2">
          <ActionBtn
            label="PUKUL"
            keyHint="KLIK/J"
            icon="👊"
            color="#ffc83c"
            cd={0}
            maxCd={1}
            onClick={() => engineRef.current?.triggerAction('m1')}
          />
          <ActionBtn
            label="DASH"
            keyHint="Q"
            icon="💨"
            color="#6ed2ff"
            cd={hud.cooldowns.dash}
            maxCd={CONFIG.DASH_CD}
            onClick={() => engineRef.current?.triggerAction('dash')}
          />
          <ActionBtn
            label={s1?.name.split(' ')[0] ?? 'SKILL 1'}
            keyHint="E"
            icon={s1?.icon ?? '🌪'}
            color={s1?.color2 ?? '#be78ff'}
            cd={hud.cooldowns.s1}
            maxCd={s1?.cd ?? 5}
            onClick={() => engineRef.current?.triggerAction('s1')}
          />
          <ActionBtn
            label={s2?.name.split(' ')[0] ?? 'SKILL 2'}
            keyHint="R"
            icon={s2?.icon ?? '⚡'}
            color={s2?.color2 ?? '#ff825a'}
            cd={hud.cooldowns.s2}
            maxCd={s2?.cd ?? 6}
            onClick={() => engineRef.current?.triggerAction('s2')}
          />
          <ActionBtn
            label={s3?.name.split(' ')[0] ?? 'SKILL 3'}
            keyHint="T"
            icon={s3?.icon ?? '⛓'}
            color={s3?.color2 ?? '#78e6a0'}
            cd={hud.cooldowns.s3}
            maxCd={s3?.cd ?? 8}
            onClick={() => engineRef.current?.triggerAction('s3')}
          />
          <ActionBtn
            label="ULTI"
            keyHint="F"
            icon={ult?.icon ?? '☀'}
            color={ultReady ? '#ff5abe' : '#655c78'}
            cd={hud.cooldowns.ult}
            maxCd={ult?.cd ?? 2}
            highlight={ultReady && hud.cooldowns.ult <= 0}
            onClick={() => engineRef.current?.triggerAction('ult')}
          />
          <ActionBtn
            label="BLOK"
            keyHint="G"
            icon="🛡"
            color={hud.blocking ? '#78e6ff' : '#b4bed2'}
            cd={0}
            maxCd={1}
            onMouseDown={() => engineRef.current?.triggerAction('block_down')}
            onMouseUp={() => engineRef.current?.triggerAction('block_up')}
            onClick={() => {}}
          />
        </div>
      )}

      {/* Controls Help Overlay */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="comic-border w-full max-w-md rounded-3xl bg-[#241f3d] p-5">
            <div className="mb-3 font-comic text-2xl text-[#ffdf66] text-outline-sm">
              🎮 KONTROL & CARA MAIN
            </div>
            <ul className="space-y-1.5 text-sm text-white/90">
              <li><strong className="text-[#ffdf66]">WASD / Panah:</strong> Gerak (+ <strong>Shift</strong> untuk Lari)</li>
              <li><strong className="text-[#ffdf66]">Klik Kanan + Geser:</strong> Putar Kamera (Scroll untuk Zoom)</li>
              <li><strong className="text-[#ffdf66]">Klik Kiri / J:</strong> Pukulan Kombo 4-Hit</li>
              <li><strong className="text-[#ffdf66]">Q:</strong> Dash Cepat (Kebal sesaat)</li>
              <li><strong className="text-[#ffdf66]">E / R / T:</strong> Gunakan Skill 1, 2, 3</li>
              <li><strong className="text-[#ffdf66]">F:</strong> Ultimate (Saat Energi 100%)</li>
              <li><strong className="text-[#ffdf66]">Tahan G:</strong> Blok Serangan (-75% Damage)</li>
              <li><strong className="text-[#ffdf66]">B:</strong> Buka Toko / Gacha / Donasi / Pad Arena</li>
            </ul>
            <div className="mt-4 rounded-xl bg-[#1a162b] p-3 text-xs text-white/75">
              ⚡ <strong>Adu Kekuatan:</strong> Saat bertarung di Arena, benturan skill memicu <em>Power Clash</em> — spam Klik atau Spasi secepat mungkin!
            </div>
            <button
              onClick={() => setShowHelp(false)}
              className="comic-border-sm mt-4 w-full rounded-xl bg-[#ffd63c] py-2 font-comic text-lg text-[#141222]"
            >
              MENGERTI!
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      {modal === 'shop' && (
        <ShopModal
          profile={profile}
          onClose={() => setModal(null)}
          onBuy={handleBuy}
          onEquipSkill={handleEquipSkill}
          onEquipWeapon={handleEquipWeapon}
          onEquipTitle={handleEquipTitle}
          onEquipAura={handleEquipAura}
        />
      )}

      {modal === 'gacha' && (
        <GachaModal
          profile={profile}
          onClose={() => setModal(null)}
          onSpinComplete={handleGachaComplete}
        />
      )}

      {modal === 'donate' && (
        <DonateLeaderboardModal
          profile={profile}
          onClose={() => setModal(null)}
          onDonate={handleDonate}
        />
      )}
    </div>
  );
}

interface ActionBtnProps {
  label: string;
  keyHint: string;
  icon: string;
  color: string;
  cd: number;
  maxCd: number;
  highlight?: boolean;
  onClick: () => void;
  onMouseDown?: () => void;
  onMouseUp?: () => void;
}

const ActionBtn: React.FC<ActionBtnProps> = ({
  label,
  keyHint,
  icon,
  color,
  cd,
  maxCd,
  highlight,
  onClick,
  onMouseDown,
  onMouseUp,
}) => {
  const ratio = cd > 0 ? Math.min(1, cd / Math.max(0.1, maxCd)) : 0;

  return (
    <button
      onClick={onClick}
      onMouseDown={onMouseDown}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
      className={`comic-border-sm relative flex h-14 w-13 flex-col items-center justify-center overflow-hidden rounded-2xl transition active:scale-95 sm:h-16 sm:w-16 ${
        highlight ? 'ring-3 ring-[#ffeb5a]' : ''
      }`}
      style={{ backgroundColor: color }}
    >
      <span className="absolute top-0.5 left-1 text-[9px] font-black text-white text-outline-sm">
        {keyHint}
      </span>
      <span className="text-xl leading-none sm:text-2xl">{icon}</span>
      <span className="mt-0.5 line-clamp-1 max-w-full px-0.5 text-[9px] font-black text-white text-outline-sm sm:text-[10px]">
        {label}
      </span>
      {ratio > 0 && (
        <div
          className="absolute right-0 bottom-0 left-0 flex items-center justify-center bg-[#141222]/75 text-xs font-black text-white"
          style={{ height: `${ratio * 100}%` }}
        >
          {cd.toFixed(1)}
        </div>
      )}
    </button>
  );
};

export default App;
