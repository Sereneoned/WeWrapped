/**
 * Pure Web Audio API procedural sound engine for WeWrapped.
 * Zero external audio files -> works 100% offline inside standalone single-file HTML on Phone & PC!
 *
 * Includes:
 * - Adaptive ambient BGM (Obsidian Lo-Fi Nocturnal Synth Pad vs Almanac Warm Music-Box Rhodes)
 * - Tactile UI Foley (page turn whoosh + rising pentatonic chime, button tap, fanfare celebration)
 */

import type { ThemeId } from "../types/report";

// Warm Cmaj9 -> Am9 -> Fmaj9 -> G6 progression (Hz)
const CHORDS: number[][] = [
  [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
  [110.0, 164.81, 220.0, 246.94, 329.63],  // Am9
  [87.31, 174.61, 220.0, 261.63, 329.63],  // Fmaj9
  [98.0, 196.0, 246.94, 293.66, 329.63],   // G6
];

// Gentle pentatonic sparkle notes (C5, D5, E5, G5, A5, C6, D6, E6)
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

class WeWrappedSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private enabled = false;
  private theme: ThemeId = "obsidian";
  private stepTimer: number | null = null;
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.0001;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setTheme(theme: ThemeId): void {
    this.theme = theme;
  }

  public enable(): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain) return false;
    this.enabled = true;
    const now = ctx.currentTime;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(0.32, now, 0.35);
    if (this.stepTimer === null) {
      this.stepIndex = 0;
      this.tickBgm();
      this.stepTimer = window.setInterval(() => this.tickBgm(), 700);
    }
    return true;
  }

  public disable(): void {
    this.enabled = false;
    if (this.ctx && this.bgmGain) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(0.0001, now, 0.18);
    }
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  public toggle(): boolean {
    if (this.enabled) {
      this.disable();
      return false;
    }
    const ok = this.enable();
    if (ok) this.playTap();
    return ok;
  }

  private tickBgm(): void {
    if (!this.enabled || !this.ctx || !this.bgmGain) return;
    if (this.ctx.state !== "running") return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const barBeat = this.stepIndex % 8; // 8 steps per chord (~5.6s per chord)
    const chordIdx = Math.floor(this.stepIndex / 8) % CHORDS.length;
    const chord = CHORDS[chordIdx];

    // On beat 0: swell warm pad chord
    if (barBeat === 0) {
      chord.forEach((freq, i) => {
        this.playPadVoice(freq, now + i * 0.04, 5.4, i === 0 ? 0.14 : 0.075);
      });
    }

    // Gentle melodic arpeggio / music-box pluck on selected beats
    const arpPattern = this.theme === "almanac" ? [0, 2, 3, 4, 2, 3, 5, 4] : [0, -1, 2, 4, -1, 3, 2, -1];
    const pick = arpPattern[barBeat];
    if (pick >= 0) {
      const baseNote = chord[pick % chord.length];
      const octaveMul = pick >= chord.length ? 2 : this.theme === "almanac" ? 2 : 1;
      this.playBellNote(baseNote * octaveMul, now + 0.02, this.theme === "almanac" ? 1.5 : 1.1, 0.07);
    }

    // Subtle deep pulse on beats 0 and 4 in Obsidian mode
    if (this.theme === "obsidian" && (barBeat === 0 || barBeat === 4)) {
      this.playSubPulse(chord[0] * 0.5, now, 0.085);
    }

    this.stepIndex += 1;
  }

  private playPadVoice(freq: number, startTime: number, duration: number, peak: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = this.theme === "almanac" ? "sine" : "triangle";
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(this.theme === "almanac" ? 1100 : 720, startTime);
    filter.Q.value = 0.8;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 1.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playBellNote(freq: number, startTime: number, duration: number, peak: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playSubPulse(freq: number, startTime: number, peak: number): void {
    if (!this.ctx || !this.bgmGain) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(Math.max(46, freq), startTime);
    osc.frequency.exponentialRampToValueAtTime(38, startTime + 0.22);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.28);

    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(startTime);
    osc.stop(startTime + 0.32);
  }

  /** Soft directional page whoosh + subtle rising pentatonic chime */
  public playSlideTurn(slideIdx: number, direction: number = 1): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // 1. Soft filtered noise air whoosh
    const bufLen = Math.floor(ctx.sampleRate * 0.14);
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufLen) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(direction > 0 ? 600 : 1200, now);
    filter.frequency.exponentialRampToValueAtTime(direction > 0 ? 1500 : 520, now + 0.13);
    filter.Q.value = 1.4;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);

    // 2. Melodic crystal note pitched by slide progress
    const note = PENTATONIC[Math.abs(slideIdx) % PENTATONIC.length];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(note, now + 0.02);

    g.gain.setValueAtTime(0.0001, now + 0.02);
    g.gain.linearRampToValueAtTime(0.14, now + 0.045);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now + 0.02);
    osc.stop(now + 0.46);
  }

  /** Crisp glass-marimba tap for buttons/pills */
  public playTap(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.06);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Sparkly celebratory arpeggio on climax slides (Poster / #1 Champion / Claim Card) */
  public playCelebration(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);

      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }
}

export const soundEngine = new WeWrappedSoundEngine();
