import { GameSettings } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicLoopTimer: number | null = null;
  private isPlayingMusic = false;
  private settings: GameSettings = {
    musicEnabled: true,
    sfxEnabled: true,
    musicVolume: 0.45,
    sfxVolume: 0.65,
    touchControlsMode: 'auto',
    reducedShake: false,
  };
  private lastStepTime = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.settings.musicEnabled && !this.isPlayingMusic) {
      this.startMusic();
    }
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = { ...settings };
    this.applyVolumes();
    if (settings.musicEnabled) {
      if (!this.isPlayingMusic && this.ctx) {
        this.startMusic();
      }
    } else {
      this.stopMusic();
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(
      this.settings.musicEnabled ? this.settings.musicVolume * 0.28 : 0,
      now,
      0.08
    );
    this.sfxGain.gain.setTargetAtTime(
      this.settings.sfxEnabled ? this.settings.sfxVolume * 0.45 : 0,
      now,
      0.03
    );
  }

  public startMusic(): void {
    if (this.isPlayingMusic || !this.settings.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.isPlayingMusic = true;
    let beat = 0;
    // Dark Phrygian/minor suspense chord & pulse progression
    const bassNotes = [65.41, 65.41, 69.3, 61.74]; // C2, C2, Db2, B1
    const chimeNotes = [261.63, 311.13, 277.18, 392.0, 246.94, 349.23];

    const scheduleStep = () => {
      if (!this.isPlayingMusic || !this.ctx || !this.musicGain || !this.settings.musicEnabled) return;
      const now = this.ctx.currentTime;

      // Deep dark drone every 4 beats
      if (beat % 4 === 0) {
        const freq = bassNotes[Math.floor(beat / 4) % bassNotes.length];
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(180, now);
        filter.frequency.exponentialRampToValueAtTime(95, now + 2.2);

        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.32, now + 0.35);
        g.gain.exponentialRampToValueAtTime(0.001, now + 2.35);

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 2.4);
      }

      // Subtle tense heartbeat pulse
      if (beat % 2 === 0) {
        const sub = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(52, now);
        sub.frequency.exponentialRampToValueAtTime(34, now + 0.22);
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime(0.24, now + 0.02);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        sub.connect(sg);
        sg.connect(this.musicGain);
        sub.start(now);
        sub.stop(now + 0.3);
      }

      // Sparse eerie distant metallic chime
      if (beat % 3 === 1) {
        const note = chimeNotes[(beat * 5) % chimeNotes.length];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 1.3);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 1.35);
      }

      beat++;
    };

    scheduleStep();
    this.musicLoopTimer = window.setInterval(scheduleStep, 580);
  }

  public stopMusic(): void {
    this.isPlayingMusic = false;
    if (this.musicLoopTimer !== null) {
      clearInterval(this.musicLoopTimer);
      this.musicLoopTimer = null;
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.5,
    delay = 0
  ): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    }
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(volume, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  public playStep(): void {
    const now = performance.now();
    if (now - this.lastStepTime < 220) return;
    this.lastStepTime = now;
    this.playTone(135 + Math.random() * 25, 72, 0.055, 'triangle', 0.16);
  }

  public playClick(): void {
    this.playTone(480, 320, 0.06, 'sine', 0.25);
  }

  public playCoin(): void {
    this.playTone(880, 1320, 0.11, 'sine', 0.35);
    this.playTone(1320, 1760, 0.14, 'sine', 0.28, 0.06);
  }

  public playKey(): void {
    this.playTone(659, 987, 0.12, 'triangle', 0.4);
    this.playTone(987, 1318, 0.22, 'sine', 0.38, 0.08);
  }

  public playUnlock(): void {
    this.playTone(220, 160, 0.08, 'square', 0.28);
    this.playTone(440, 660, 0.18, 'triangle', 0.36, 0.06);
  }

  public playCheckpoint(): void {
    this.playTone(440, 440, 0.14, 'sine', 0.32);
    this.playTone(554.37, 554.37, 0.14, 'sine', 0.32, 0.08);
    this.playTone(659.25, 880, 0.25, 'sine', 0.35, 0.16);
  }

  public playPlate(): void {
    this.playTone(190, 290, 0.12, 'square', 0.25);
    this.playTone(380, 570, 0.14, 'triangle', 0.25, 0.06);
  }

  public playTunnel(): void {
    this.playTone(300, 920, 0.22, 'sine', 0.34);
    this.playTone(920, 420, 0.18, 'triangle', 0.24, 0.12);
  }

  public playCrumble(): void {
    this.playTone(150, 52, 0.22, 'sawtooth', 0.26);
  }

  public playSpike(): void {
    this.playTone(240, 80, 0.12, 'sawtooth', 0.22);
  }

  public playLaserZap(): void {
    this.playTone(680, 140, 0.2, 'sawtooth', 0.38);
  }

  public playMonsterAlert(): void {
    this.playTone(125, 310, 0.22, 'sawtooth', 0.34);
    this.playTone(133, 295, 0.24, 'square', 0.22, 0.02);
  }

  public playDecoy(): void {
    this.playTone(520, 760, 0.14, 'sine', 0.3);
    this.playTone(760, 540, 0.16, 'triangle', 0.24, 0.08);
  }

  public playFlare(): void {
    this.playTone(320, 960, 0.22, 'triangle', 0.4);
    this.playTone(880, 240, 0.28, 'sine', 0.32, 0.05);
  }

  public playSlash(): void {
    this.playTone(720, 190, 0.14, 'sawtooth', 0.34);
    this.playTone(460, 980, 0.11, 'triangle', 0.25, 0.03);
  }

  public playMonsterKill(): void {
    this.playTone(290, 68, 0.28, 'sawtooth', 0.4);
    this.playTone(520, 180, 0.2, 'triangle', 0.28, 0.04);
  }

  public playTorchToggle(): void {
    this.playTone(420, 620, 0.06, 'sine', 0.22);
  }

  public playBolt(): void {
    this.playTone(980, 320, 0.12, 'triangle', 0.32);
    this.playTone(1320, 640, 0.08, 'sine', 0.2, 0.02);
  }

  public playLockedExit(): void {
    this.playTone(140, 95, 0.14, 'square', 0.22);
  }

  public playDefeat(): void {
    this.playTone(220, 65, 0.38, 'sawtooth', 0.45);
    this.playTone(165, 55, 0.45, 'square', 0.32, 0.08);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.28, 'triangle', 0.35, idx * 0.09);
    });
  }
}

export const soundEngine = new SoundEngine();
