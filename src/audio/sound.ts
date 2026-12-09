import type { CivilizationId } from '../data/civs';
import type { UnitId } from '../data/units';
import { defaultAudio, type AudioSettings } from '../save/store';

/** Medeniyet başına müzik dizisi (yarım ton, kök D3) ve tempo. Özgün, kodla sentezlenir. */
const themes: Record<CivilizationId, { notes: readonly number[]; beat: number; wave: OscillatorType }> = {
  ottomans: { notes: [0, 1, 4, 5, 7, 5, 4, 1, 0, 1, 4, 1], beat: 0.42, wave: 'triangle' },
  english: { notes: [0, 2, 4, 7, 9, 7, 4, 2, 0, 4, 7, 4], beat: 0.46, wave: 'triangle' },
  french: { notes: [0, 2, 3, 5, 7, 8, 7, 5, 3, 2, 0, 3], beat: 0.44, wave: 'sine' },
  mongols: { notes: [0, 3, 5, 7, 10, 7, 5, 3, 0, 0, 7, 5], beat: 0.36, wave: 'sawtooth' },
  chinese: { notes: [0, 2, 4, 7, 9, 12, 9, 7, 4, 2, 4, 7], beat: 0.5, wave: 'sine' },
  romans: { notes: [0, 2, 3, 5, 7, 8, 10, 7, 5, 3, 2, 0], beat: 0.48, wave: 'square' },
};

/** Birim cevabının olayı: seçilince, yürü, saldır, çalış (topla / inşa / onar). */
export type VoiceEvent = 'select' | 'move' | 'attack' | 'work';

/** Seslendirme dosyası adı: işçinin saldır satırı yok (çalış), askerin çalış satırı yok (yürü). */
export function voiceFile(civilization: CivilizationId, unit: UnitId, event: VoiceEvent): string {
  const resolved = unit === 'villager' ? (event === 'attack' ? 'work' : event) : event === 'work' ? 'move' : event;
  return `${civilization}/${unit}-${resolved}`;
}

export type Effect = 'command' | 'select' | 'trained' | 'built' | 'hit' | 'ageUp' | 'victory' | 'defeat';

/**
 * Ses: müzik, efekt ve birim cevabı. Web Audio ile sentezlenir; dosya gerekmez.
 * Birim cevabı dosyası (`audio/voices/<medeniyet>/<birim>-<olay>.mp3`, `tools/ses-kayit`) yoksa sentez nara çalınır.
 * iOS için ilk dokunuşta `unlock` çağrılmalı.
 */
export class Sound {
  settings: AudioSettings = { ...defaultAudio };
  /** Geliştirme/test: çalınan efekt sayaçları. */
  readonly played: Record<string, number> = {};
  private context?: AudioContext;
  private nextBeat = 0;
  private beat = 0;
  private lastHit = 0;
  private voice?: HTMLAudioElement;
  private missing = new Set<string>();

  get running(): boolean {
    return this.context?.state === 'running';
  }

  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    const audio = this.context ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => undefined);
  }

  /** Her karede: müziğin bir sonraki notası zamanı geldiyse çalınır. */
  music(civilization: CivilizationId): void {
    const context = this.context;
    if (!context || context.state !== 'running' || this.settings.music <= 0 || context.currentTime < this.nextBeat) return;
    const theme = themes[civilization];
    this.nextBeat = Math.max(context.currentTime, this.nextBeat) + theme.beat;
    const note = theme.notes[this.beat % theme.notes.length];
    const volume = this.settings.music / 2600;
    this.tone(146.83 * 2 ** (note / 12), theme.beat * 0.9, volume, theme.wave);
    if (this.beat % 4 === 0) this.tone(73.42, theme.beat * 3.5, volume * 1.1, 'sine');
    if (this.beat % 2 === 1) this.noise(0.05, volume * 0.5, 2400);
    this.beat++;
  }

  effect(kind: Effect): void {
    this.played[kind] = (this.played[kind] ?? 0) + 1;
    const volume = this.settings.sfx / 1100;
    if (volume <= 0) return;
    switch (kind) {
      case 'command': return this.tone(392, 0.09, volume, 'triangle');
      case 'select': return this.tone(523, 0.06, volume * 0.7, 'sine');
      case 'trained': return this.chord([523, 659], 0.22, volume);
      case 'built': return this.chord([392, 523, 659], 0.35, volume);
      case 'hit': {
        const now = this.context?.currentTime ?? 0;
        if (now - this.lastHit < 0.12) return;
        this.lastHit = now;
        return this.noise(0.08, volume * 0.8, 1400);
      }
      case 'ageUp': return this.arpeggio([392, 494, 587, 784], 0.14, volume * 1.2);
      case 'victory': return this.arpeggio([523, 659, 784, 1047], 0.2, volume * 1.3);
      case 'defeat': return this.arpeggio([392, 349, 311, 262], 0.28, volume * 1.1);
    }
  }

  /** Birim cevabı: kayıtlı ses dosyası, yoksa medeniyete göre sentez nara. */
  respond(civilization: CivilizationId, unit: UnitId, event: VoiceEvent): void {
    this.played.voice = (this.played.voice ?? 0) + 1;
    const volume = this.settings.voice / 100;
    if (volume <= 0) return;
    const file = voiceFile(civilization, unit, event);
    if (this.missing.has(file) || typeof Audio === 'undefined') return this.shout(civilization, volume);
    this.voice ??= new Audio();
    this.voice.pause();
    this.voice.src = `${import.meta.env.BASE_URL}audio/voices/${file}.mp3`;
    this.voice.volume = volume;
    void this.voice.play().catch(() => {
      this.missing.add(file);
      this.shout(civilization, volume);
    });
  }

  /** Kelimesiz nara: süzülmüş testere dalga + hava sesi. */
  private shout(civilization: CivilizationId, volume: number): void {
    const base = civilization === 'mongols' ? 196 : civilization === 'romans' ? 147 : 175;
    this.tone(base, 0.3, volume / 9, 'sawtooth', base * 1.5);
    this.noise(0.25, volume / 14, 900);
  }

  private chord(hertz: number[], duration: number, volume: number): void {
    for (const value of hertz) this.tone(value, duration, volume / hertz.length * 1.5, 'triangle');
  }

  private arpeggio(hertz: number[], step: number, volume: number): void {
    hertz.forEach((value, index) => this.tone(value, step * 1.6, volume, 'triangle', undefined, index * step));
  }

  private tone(hertz: number, duration: number, volume: number, type: OscillatorType, glide?: number, delay = 0): void {
    const context = this.context;
    if (!context || context.state !== 'running' || volume <= 0) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(hertz, now);
    if (glide) oscillator.frequency.exponentialRampToValueAtTime(glide, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0002), now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  private noise(duration: number, volume: number, cutoff: number): void {
    const context = this.context;
    if (!context || context.state !== 'running' || volume <= 0) return;
    const length = Math.ceil(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x3fffffff - 1) * (1 - i / length);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
  }
}

export const sound = new Sound();
