import React from 'react';
import { X, Trophy, Gem } from 'lucide-react';
import {
  NPC_LEADERBOARD_DONATE,
  NPC_LEADERBOARD_WINS,
  PlayerProfile,
} from '../game/data';
import { sound } from '../game/sound';

interface DonateLeaderboardModalProps {
  profile: PlayerProfile;
  onClose: () => void;
  onDonate: (amount: number) => void;
}

export const DonateLeaderboardModal: React.FC<DonateLeaderboardModalProps> = ({
  profile,
  onClose,
  onDonate,
}) => {
  const winsBoard = [
    ...NPC_LEADERBOARD_WINS,
    { name: profile.name, wins: profile.wins, isMe: true },
  ].sort((a, b) => b.wins - a.wins);

  const donateBoard = [
    ...NPC_LEADERBOARD_DONATE,
    { name: profile.name, donated: profile.donated, isMe: true },
  ].sort((a, b) => b.donated - a.donated);

  const tiers = [50, 150, 500, 1000];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs">
      <div className="comic-border flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-[#241f3d]">
        <div className="flex items-center justify-between border-b-[3px] border-[#141222] bg-[#46c8ff] px-5 py-3">
          <span className="font-comic text-2xl text-white text-outline">
            🏆 PAPAN JUARA & DONASI
          </span>
          <button
            onClick={() => {
              sound.play('click');
              onClose();
            }}
            className="comic-border-sm flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff5263] text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-2">
          {/* Top Peringkat */}
          <div className="comic-border-sm rounded-2xl bg-[#1b1630] p-4">
            <div className="mb-3 flex items-center gap-2 font-comic text-lg text-[#ffcf48] text-outline-sm">
              <Trophy className="h-5 w-5" /> TOP PERINGKAT (MENANG)
            </div>
            <div className="space-y-2">
              {winsBoard.map((row, idx) => (
                <div
                  key={row.name + idx}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-bold ${
                    'isMe' in row && row.isMe
                      ? 'border-2 border-[#ffdf66] bg-[#3b3068] text-[#ffdf66]'
                      : 'bg-[#2a234a] text-white'
                  }`}
                >
                  <span>
                    #{idx + 1} {row.name}
                  </span>
                  <span>🏆 {row.wins}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Top Donate + Donate Actions */}
          <div className="flex flex-col gap-4">
            <div className="comic-border-sm rounded-2xl bg-[#1b1630] p-4">
              <div className="mb-3 flex items-center gap-2 font-comic text-lg text-[#66dcff] text-outline-sm">
                <Gem className="h-5 w-5" /> TOP DONATE (KOIN)
              </div>
              <div className="space-y-2">
                {donateBoard.map((row, idx) => (
                  <div
                    key={row.name + idx}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-bold ${
                      'isMe' in row && row.isMe
                        ? 'border-2 border-[#66dcff] bg-[#2a3b64] text-[#8ee6ff]'
                        : 'bg-[#2a234a] text-white'
                    }`}
                  >
                    <span>
                      #{idx + 1} {row.name}
                    </span>
                    <span>💎 {row.donated.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="comic-border-sm rounded-2xl bg-[#1b1630] p-4">
              <div className="mb-1 font-bold text-[#8ee6ff]">
                💎 DONASI KOIN KE PODIUM (Koin: {profile.coins.toLocaleString()})
              </div>
              <p className="mb-3 text-xs text-white/70">
                Sumbangkan koin untuk naik ke Podium Top Donate!
              </p>
              <div className="grid grid-cols-2 gap-2">
                {tiers.map((amt) => (
                  <button
                    key={amt}
                    onClick={() => onDonate(amt)}
                    disabled={profile.coins < amt}
                    className={`comic-border-sm rounded-xl py-2 text-sm font-black transition ${
                      profile.coins >= amt
                        ? 'bg-[#46c8ff] text-[#141222] hover:brightness-105'
                        : 'cursor-not-allowed bg-[#393259] text-white/40'
                    }`}
                  >
                    💎 {amt} Koin
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
