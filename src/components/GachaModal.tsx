import React, { useEffect, useRef, useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import {
  AURAS,
  AuraDef,
  CONFIG,
  PlayerProfile,
  RARITY_COLORS,
  rollGachaAura,
} from '../game/data';
import { sound } from '../game/sound';

interface GachaModalProps {
  profile: PlayerProfile;
  onClose: () => void;
  onSpinComplete: (won: AuraDef) => void;
}

const CARD_COUNT = 28;
const WINNER_IDX = 23;
const CARD_W = 126; // px including gap

export const GachaModal: React.FC<GachaModalProps> = ({
  profile,
  onClose,
  onSpinComplete,
}) => {
  const [spinning, setSpinning] = useState(false);
  const [cards, setCards] = useState<AuraDef[]>([]);
  const [offsetX, setOffsetX] = useState(0);
  const [wonAura, setWonAura] = useState<AuraDef | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Preview cards
    const init: AuraDef[] = [];
    for (let i = 0; i < CARD_COUNT; i++) {
      init.push(AURAS[i % AURAS.length]);
    }
    setCards(init);
  }, []);

  const handleSpin = () => {
    if (spinning || profile.coins < CONFIG.GACHA_COST) return;
    sound.play('click', 1.2);
    setWonAura(null);

    const winner = rollGachaAura();
    const list: AuraDef[] = [];
    for (let i = 0; i < CARD_COUNT; i++) {
      list.push(i === WINNER_IDX ? winner : AURAS[Math.floor(Math.random() * AURAS.length)]);
    }
    setCards(list);
    setOffsetX(0);
    setSpinning(true);

    // Animate roulette smoothly over 3.2s
    const jitter = (Math.random() - 0.5) * 44;
    const targetOffset = WINNER_IDX * CARD_W + CARD_W / 2 + jitter;
    const start = performance.now();
    const duration = 3100;
    let lastCardStep = -1;

    const frame = (now: number) => {
      const u = Math.min(1, (now - start) / duration);
      // easeOutQuart
      const ease = 1 - Math.pow(1 - u, 4);
      const cur = targetOffset * ease;
      setOffsetX(cur);

      const step = Math.floor(cur / CARD_W);
      if (step !== lastCardStep) {
        lastCardStep = step;
        sound.play('gachaTick', 0.9 + ease * 0.4, 0.16);
      }

      if (u < 1) {
        requestAnimationFrame(frame);
      } else {
        setSpinning(false);
        setWonAura(winner);
        sound.play('gachaWin', 1, 0.35);
        onSpinComplete(winner);
      }
    };

    requestAnimationFrame(frame);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs">
      <div className="comic-border flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-[#241c42]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-[#141222] bg-[#8e44ff] px-5 py-3">
          <div className="flex items-center gap-3">
            <span className="font-comic text-2xl text-white text-outline">
              🎲 GACHA AURA 3D
            </span>
            <span className="comic-border-sm rounded-xl bg-[#241c42] px-3 py-1 text-sm font-bold text-[#ffdf66]">
              💰 {profile.coins.toLocaleString()} Koin
            </span>
          </div>
          <button
            onClick={() => {
              if (!spinning) onClose();
            }}
            disabled={spinning}
            className="comic-border-sm flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff5263] text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          {/* Roulette Strip */}
          <div className="comic-border relative mb-5 h-36 w-full overflow-hidden rounded-2xl bg-[#141026]">
            {/* Center Pointer */}
            <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-20 w-1 -translate-x-1/2 bg-[#ffeb64] shadow-[0_0_12px_#ffeb64]" />
            <div className="pointer-events-none absolute top-1 left-1/2 z-20 -translate-x-1/2 text-xs font-black text-[#ffeb64]">
              ▼
            </div>

            <div
              ref={stripRef}
              className="flex h-full items-center"
              style={{
                transform: `translateX(calc(50% - ${offsetX}px))`,
                willChange: 'transform',
              }}
            >
              {cards.map((a, idx) => {
                const col = RARITY_COLORS[a.rarity];
                return (
                  <div
                    key={idx}
                    className="comic-border-sm mx-1 flex h-28 shrink-0 flex-col items-center justify-center rounded-xl p-2 text-center"
                    style={{
                      width: `${CARD_W - 8}px`,
                      backgroundColor: '#2c2350',
                      borderColor: col,
                    }}
                  >
                    <div className="text-3xl">{a.icon}</div>
                    <div className="mt-1 line-clamp-1 text-xs font-bold text-white">{a.name}</div>
                    <div
                      className="mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-black text-[#141222]"
                      style={{ backgroundColor: col }}
                    >
                      {a.rarity}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Winner Banner */}
          {wonAura && (
            <div
              className="comic-border animate-pop mb-5 flex items-center justify-between rounded-2xl p-4"
              style={{ backgroundColor: '#2f2459', borderColor: RARITY_COLORS[wonAura.rarity] }}
            >
              <div className="flex items-center gap-3">
                <span className="text-4xl">{wonAura.icon}</span>
                <div>
                  <div className="text-xs font-black uppercase tracking-wider text-[#ffeb64]">
                    SELAMAT! KAMU MENDAPATKAN:
                  </div>
                  <div className="font-comic text-2xl text-white text-outline-sm">
                    {wonAura.name} ({wonAura.rarity})
                  </div>
                  <div className="text-xs text-white/80">{wonAura.desc}</div>
                </div>
              </div>
              <Sparkles className="h-8 w-8 text-[#ffeb64]" />
            </div>
          )}

          {/* Spin Button */}
          <div className="mb-5 flex justify-center">
            <button
              onClick={handleSpin}
              disabled={spinning || profile.coins < CONFIG.GACHA_COST}
              className={`comic-border rounded-2xl px-8 py-3 font-comic text-xl tracking-wide transition ${
                spinning || profile.coins < CONFIG.GACHA_COST
                  ? 'cursor-not-allowed bg-[#4b4270] text-white/50'
                  : 'bg-[#ffd63c] text-[#141222] hover:brightness-105 active:translate-y-0.5'
              }`}
            >
              {spinning
                ? 'MEMUTAR ROULETTE...'
                : profile.coins < CONFIG.GACHA_COST
                ? `KOIN KURANG (${CONFIG.GACHA_COST} KOIN)`
                : `🎲 PUTAR GACHA — ${CONFIG.GACHA_COST} KOIN`}
            </button>
          </div>

          {/* Drop Rates */}
          <div>
            <div className="mb-2 text-xs font-black uppercase tracking-wider text-white/70">
              DAFTAR AURA & PELUANG:
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {AURAS.map((a) => {
                const owned = Boolean(profile.owned.auras[a.id]);
                return (
                  <div
                    key={a.id}
                    className="comic-border-sm flex flex-col items-center rounded-xl bg-[#1b1533] p-2 text-center"
                  >
                    <span className="text-xl">{a.icon}</span>
                    <span className="mt-0.5 line-clamp-1 text-[11px] font-bold text-white">
                      {a.name}
                    </span>
                    <span
                      className="mt-0.5 rounded px-1.5 text-[9px] font-black text-[#141222]"
                      style={{ backgroundColor: RARITY_COLORS[a.rarity] }}
                    >
                      {a.rarity} ({a.weight}%)
                    </span>
                    {owned && (
                      <span className="mt-1 text-[9px] font-bold text-[#5ae66e]">✓ Dimiliki</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
