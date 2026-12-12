import React, { useState } from 'react';
import { X, Check, Lock } from 'lucide-react';
import {
  AURAS,
  PlayerProfile,
  RARITY_COLORS,
  SKILLS,
  TITLES,
  WEAPONS,
} from '../game/data';
import { sound } from '../game/sound';

interface ShopModalProps {
  profile: PlayerProfile;
  onClose: () => void;
  onBuy: (kind: 'skill' | 'weapon' | 'title', id: string) => void;
  onEquipSkill: (id: string, slot: 's1' | 's2' | 's3' | 'ult') => void;
  onEquipWeapon: (id: string) => void;
  onEquipTitle: (id: string) => void;
  onEquipAura: (id: string) => void;
}

type Tab = 'skill' | 'ult' | 'weapon' | 'title' | 'aura';

export const ShopModal: React.FC<ShopModalProps> = ({
  profile,
  onClose,
  onBuy,
  onEquipSkill,
  onEquipWeapon,
  onEquipTitle,
  onEquipAura,
}) => {
  const [tab, setTab] = useState<Tab>('skill');
  const [pickingSlotFor, setPickingSlotFor] = useState<string | null>(null);

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'skill', label: '⚡ Skill (24)' },
    { id: 'ult', label: '🔥 Ultimate (6)' },
    { id: 'weapon', label: '⚔️ Senjata (8)' },
    { id: 'title', label: '👑 Title (12)' },
    { id: 'aura', label: '✨ Aura Saya' },
  ];

  const regularSkills = SKILLS.filter((s) => s.kind === 'skill');
  const ultSkills = SKILLS.filter((s) => s.kind === 'ult');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs">
      <div className="comic-border flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-[#241f3d]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-[#141222] bg-[#ffb830] px-5 py-3">
          <div className="flex items-center gap-3">
            <span className="font-comic text-2xl tracking-wide text-white text-outline">
              🛒 TOKO POWER
            </span>
            <span className="comic-border-sm rounded-xl bg-[#241f3d] px-3 py-1 text-sm font-bold text-[#ffdf66]">
              💰 {profile.coins.toLocaleString()} Koin
            </span>
          </div>
          <button
            onClick={() => {
              sound.play('click');
              onClose();
            }}
            className="comic-border-sm flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff5263] text-white transition hover:brightness-110 active:translate-y-0.5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b-[3px] border-[#141222] bg-[#1c1830] px-4 py-2.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                sound.play('click');
                setTab(t.id);
                setPickingSlotFor(null);
              }}
              className={`comic-border-sm rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                tab === t.id
                  ? 'bg-[#ffd63c] text-[#141222]'
                  : 'bg-[#352e58] text-white/90 hover:bg-[#453c70]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Current Loadout Bar */}
        <div className="flex flex-wrap items-center gap-2 bg-[#1a162b] px-4 py-2 text-xs text-white/80">
          <span className="font-bold text-[#ffdf66]">LOADOUT:</span>
          <span className="rounded-lg bg-[#2e274c] px-2 py-0.5">
            S1: {SKILLS.find((s) => s.id === profile.loadout.s1)?.name}
          </span>
          <span className="rounded-lg bg-[#2e274c] px-2 py-0.5">
            S2: {SKILLS.find((s) => s.id === profile.loadout.s2)?.name}
          </span>
          <span className="rounded-lg bg-[#2e274c] px-2 py-0.5">
            S3: {SKILLS.find((s) => s.id === profile.loadout.s3)?.name}
          </span>
          <span className="rounded-lg bg-[#4a2658] px-2 py-0.5 text-[#ff9eff]">
            ULT: {SKILLS.find((s) => s.id === profile.loadout.ult)?.name}
          </span>
          <span className="rounded-lg bg-[#2e274c] px-2 py-0.5">
            Senjata: {WEAPONS.find((w) => w.id === profile.loadout.weapon)?.name}
          </span>
        </div>

        {/* Content Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {(tab === 'skill' || tab === 'ult') && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(tab === 'skill' ? regularSkills : ultSkills).map((sk) => {
                const owned = Boolean(profile.owned.skills[sk.id]);
                const equippedSlot =
                  profile.loadout.s1 === sk.id
                    ? 'SLOT 1 [E]'
                    : profile.loadout.s2 === sk.id
                    ? 'SLOT 2 [R]'
                    : profile.loadout.s3 === sk.id
                    ? 'SLOT 3 [T]'
                    : profile.loadout.ult === sk.id
                    ? 'ULTI [F]'
                    : null;

                return (
                  <div
                    key={sk.id}
                    className="comic-border-sm flex flex-col justify-between rounded-2xl bg-[#312a52] p-3"
                  >
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="comic-border-sm flex h-10 w-10 items-center justify-center rounded-xl text-xl"
                            style={{ backgroundColor: sk.color2 }}
                          >
                            {sk.icon}
                          </span>
                          <div>
                            <div className="font-bold leading-tight text-white">{sk.name}</div>
                            <div className="text-[11px] text-white/65">
                              DMG {sk.dmg} • CD {sk.cd}s
                            </div>
                          </div>
                        </div>
                        {equippedSlot && (
                          <span className="rounded-lg bg-[#47d16c] px-2 py-0.5 text-[10px] font-black text-[#141222]">
                            {equippedSlot}
                          </span>
                        )}
                      </div>
                      <p className="mb-3 text-xs text-white/80">{sk.desc}</p>
                    </div>

                    {owned ? (
                      sk.kind === 'ult' ? (
                        <button
                          onClick={() => onEquipSkill(sk.id, 'ult')}
                          disabled={profile.loadout.ult === sk.id}
                          className={`comic-border-sm w-full rounded-xl py-1.5 text-xs font-black transition ${
                            profile.loadout.ult === sk.id
                              ? 'bg-[#47d16c] text-[#141222]'
                              : 'bg-[#5a8eff] text-white hover:brightness-110'
                          }`}
                        >
                          {profile.loadout.ult === sk.id ? '✓ TERPASANG' : 'PASANG ULTI'}
                        </button>
                      ) : pickingSlotFor === sk.id ? (
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['s1', 's2', 's3'] as const).map((slot, idx) => (
                            <button
                              key={slot}
                              onClick={() => {
                                onEquipSkill(sk.id, slot);
                                setPickingSlotFor(null);
                              }}
                              className="comic-border-sm rounded-lg bg-[#ffd63c] py-1.5 text-xs font-black text-[#141222] hover:brightness-105"
                            >
                              Slot {idx + 1}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            sound.play('click');
                            setPickingSlotFor(sk.id);
                          }}
                          className="comic-border-sm w-full rounded-xl bg-[#5a8eff] py-1.5 text-xs font-black text-white transition hover:brightness-110"
                        >
                          PILIH SLOT (1-3)
                        </button>
                      )
                    ) : (
                      <button
                        onClick={() => onBuy('skill', sk.id)}
                        disabled={profile.coins < sk.price}
                        className={`comic-border-sm w-full rounded-xl py-1.5 text-xs font-black transition ${
                          profile.coins >= sk.price
                            ? 'bg-[#ffd63c] text-[#141222] hover:brightness-105'
                            : 'cursor-not-allowed bg-[#463f68] text-white/45'
                        }`}
                      >
                        BELI • 💰 {sk.price}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'weapon' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {WEAPONS.map((w) => {
                const owned = Boolean(profile.owned.weapons[w.id]);
                const equipped = profile.loadout.weapon === w.id;
                return (
                  <div
                    key={w.id}
                    className="comic-border-sm flex flex-col justify-between rounded-2xl bg-[#312a52] p-3"
                  >
                    <div className="mb-3 flex items-center gap-3">
                      <span
                        className="comic-border-sm flex h-12 w-12 items-center justify-center rounded-xl text-2xl"
                        style={{ backgroundColor: w.color }}
                      >
                        {w.icon}
                      </span>
                      <div>
                        <div className="font-bold text-white">{w.name}</div>
                        <div className="text-xs text-white/70">
                          Gaya: {w.style.toUpperCase()} • DMG x{w.dmg} • SPD x{w.spd}
                        </div>
                      </div>
                    </div>
                    {owned ? (
                      <button
                        onClick={() => onEquipWeapon(w.id)}
                        disabled={equipped}
                        className={`comic-border-sm w-full rounded-xl py-1.5 text-xs font-black ${
                          equipped
                            ? 'bg-[#47d16c] text-[#141222]'
                            : 'bg-[#5a8eff] text-white hover:brightness-110'
                        }`}
                      >
                        {equipped ? '✓ TERPASANG' : 'PAKAI SENJATA'}
                      </button>
                    ) : (
                      <button
                        onClick={() => onBuy('weapon', w.id)}
                        disabled={profile.coins < w.price}
                        className={`comic-border-sm w-full rounded-xl py-1.5 text-xs font-black ${
                          profile.coins >= w.price
                            ? 'bg-[#ffd63c] text-[#141222]'
                            : 'cursor-not-allowed bg-[#463f68] text-white/45'
                        }`}
                      >
                        BELI • 💰 {w.price}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'title' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TITLES.map((t) => {
                const owned = Boolean(profile.owned.titles[t.id]);
                const equipped = profile.loadout.title === t.id;
                const enoughWins = profile.wins >= t.wins;
                return (
                  <div
                    key={t.id}
                    className="comic-border-sm flex flex-col justify-between rounded-2xl bg-[#312a52] p-3"
                  >
                    <div className="mb-3">
                      <div
                        className="font-comic text-lg text-outline-sm"
                        style={{ color: t.c1 }}
                      >
                        [{t.text}]
                      </div>
                      <div className="text-xs text-white/70">
                        Syarat: {t.wins} Menang (Kamu: {profile.wins})
                      </div>
                    </div>
                    {owned ? (
                      <button
                        onClick={() => onEquipTitle(t.id)}
                        disabled={equipped}
                        className={`comic-border-sm w-full rounded-xl py-1.5 text-xs font-black ${
                          equipped ? 'bg-[#47d16c] text-[#141222]' : 'bg-[#5a8eff] text-white'
                        }`}
                      >
                        {equipped ? '✓ TERPASANG' : 'PAKAI TITLE'}
                      </button>
                    ) : (
                      <button
                        onClick={() => onBuy('title', t.id)}
                        disabled={profile.coins < t.price || !enoughWins}
                        className={`comic-border-sm flex w-full items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-black ${
                          profile.coins >= t.price && enoughWins
                            ? 'bg-[#ffd63c] text-[#141222]'
                            : 'cursor-not-allowed bg-[#463f68] text-white/45'
                        }`}
                      >
                        {!enoughWins && <Lock className="h-3.5 w-3.5" />}
                        {enoughWins ? `BELI • 💰 ${t.price}` : `BUTUH ${t.wins} WIN`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'aura' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {AURAS.map((a) => {
                const owned = Boolean(profile.owned.auras[a.id]);
                const equipped = profile.loadout.aura === a.id;
                const rCol = RARITY_COLORS[a.rarity];
                return (
                  <div
                    key={a.id}
                    className="comic-border-sm flex items-center justify-between gap-3 rounded-2xl bg-[#312a52] p-3"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="comic-border-sm flex h-12 w-12 items-center justify-center rounded-xl text-2xl"
                        style={{ backgroundColor: a.c1 }}
                      >
                        {a.icon}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{a.name}</span>
                          <span
                            className="rounded-md px-1.5 py-0.5 text-[10px] font-black text-[#141222]"
                            style={{ backgroundColor: rCol }}
                          >
                            {a.rarity}
                          </span>
                        </div>
                        <div className="text-xs text-white/70">{a.desc}</div>
                      </div>
                    </div>
                    {owned ? (
                      <button
                        onClick={() => onEquipAura(equipped ? '' : a.id)}
                        className={`comic-border-sm shrink-0 rounded-xl px-3 py-1.5 text-xs font-black ${
                          equipped ? 'bg-[#47d16c] text-[#141222]' : 'bg-[#5a8eff] text-white'
                        }`}
                      >
                        {equipped ? (
                          <span className="flex items-center gap-1">
                            <Check className="h-3.5 w-3.5" /> LEPAS
                          </span>
                        ) : (
                          'PAKAI'
                        )}
                      </button>
                    ) : (
                      <span className="shrink-0 rounded-xl bg-[#221d3b] px-3 py-1.5 text-[11px] font-bold text-white/50">
                        Dari Gacha
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
