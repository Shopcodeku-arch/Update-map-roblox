type SoundName =
  | 'swing'
  | 'hit'
  | 'heavy'
  | 'dash'
  | 'block'
  | 'chain'
  | 'slam'
  | 'charge'
  | 'cutin'
  | 'beam'
  | 'explode'
  | 'thunder'
  | 'ko'
  | 'gachaTick'
  | 'gachaWin'
  | 'clashHit'
  | 'click';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public play(name: SoundName, pitchScale = 1, volume = 0.25): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (
      type: OscillatorType,
      fStart: number,
      fEnd: number,
      dur: number,
      vol = volume,
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(fStart * pitchScale, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, fEnd * pitchScale), now + delay + dur);
      gain.gain.setValueAtTime(vol, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    const noise = (dur: number, filterFreq: number, vol = volume) => {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq * pitchScale, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    };

    switch (name) {
      case 'swing':
        noise(0.11, 900, volume * 0.8);
        tone('triangle', 340, 140, 0.1, volume * 0.5);
        break;
      case 'hit':
        noise(0.08, 450, volume);
        tone('square', 180, 65, 0.09, volume * 0.7);
        break;
      case 'heavy':
        noise(0.18, 280, volume * 1.1);
        tone('sawtooth', 140, 42, 0.2, volume * 0.9);
        break;
      case 'dash':
        noise(0.16, 1400, volume * 0.75);
        tone('sine', 420, 820, 0.14, volume * 0.45);
        break;
      case 'block':
        tone('triangle', 760, 440, 0.08, volume * 0.7);
        tone('sine', 1100, 620, 0.07, volume * 0.5);
        break;
      case 'chain':
        tone('sawtooth', 980, 520, 0.12, volume * 0.6);
        tone('square', 1350, 700, 0.08, volume * 0.4, 0.04);
        break;
      case 'slam':
        noise(0.28, 180, volume * 1.2);
        tone('sine', 120, 32, 0.28, volume);
        break;
      case 'charge':
        tone('sine', 240, 880, 0.42, volume * 0.65);
        tone('triangle', 320, 1120, 0.42, volume * 0.35);
        break;
      case 'cutin':
        tone('sawtooth', 520, 1040, 0.18, volume * 0.7);
        tone('square', 780, 1560, 0.2, volume * 0.5, 0.05);
        break;
      case 'beam':
        noise(0.45, 700, volume);
        tone('sawtooth', 260, 180, 0.45, volume * 0.7);
        break;
      case 'explode':
        noise(0.36, 220, volume * 1.2);
        tone('sawtooth', 110, 28, 0.35, volume * 0.9);
        break;
      case 'thunder':
        noise(0.34, 1200, volume * 1.1);
        tone('sawtooth', 560, 85, 0.24, volume * 0.8);
        break;
      case 'ko':
        tone('sawtooth', 360, 90, 0.35, volume * 0.9);
        tone('square', 240, 55, 0.4, volume * 0.7, 0.08);
        break;
      case 'gachaTick':
        tone('triangle', 740, 580, 0.04, volume * 0.5);
        break;
      case 'gachaWin':
        tone('triangle', 523.25, 523.25, 0.14, volume * 0.7, 0);
        tone('triangle', 659.25, 659.25, 0.14, volume * 0.7, 0.1);
        tone('triangle', 783.99, 783.99, 0.16, volume * 0.7, 0.2);
        tone('triangle', 1046.5, 1046.5, 0.35, volume * 0.85, 0.32);
        break;
      case 'clashHit':
        tone('square', 420 + Math.random() * 140, 220, 0.06, volume * 0.55);
        break;
      case 'click':
        tone('sine', 640, 480, 0.05, volume * 0.5);
        break;
    }
  }
}

export const sound = new SoundEngine();
