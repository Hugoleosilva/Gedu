// Motor de efeitos sonoros alegres e orgânicos para crianças de 7 anos (Web Audio API)
// + Narração PT-BR amigável (otimizada para Microsoft Edge) com leitura de opções A-D!

import { OptionKey } from '../types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private muted = false;
  private ttsEnabled = true;
  private speechToken = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopNarration();
    }
  }

  isMuted() {
    return this.muted;
  }

  setTtsEnabled(enabled: boolean) {
    this.ttsEnabled = enabled;
    if (!enabled) this.stopNarration();
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.18,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Aplausos alegres e acolhedores + acorde festivo de estrelas!
   */
  playHappyApplause() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1) Palmas alegres orgânicas em camadas
    const clapCount = 24;
    for (let i = 0; i < clapCount; i++) {
      const offset = 0.04 + i * 0.062 + Math.random() * 0.025;
      const clapSrc = ctx.createBufferSource();
      clapSrc.buffer = this.createNoiseBuffer(ctx, 0.05);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400 + Math.random() * 1400;
      bp.Q.value = 2.0;

      const env = ctx.createGain();
      const fadeEnvelope = Math.sin((i / clapCount) * Math.PI);
      const peak = 0.13 * (0.45 + 0.55 * fadeEnvelope);
      env.gain.setValueAtTime(0.0001, now + offset);
      env.gain.linearRampToValueAtTime(peak, now + offset + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.045);

      clapSrc.connect(bp);
      bp.connect(env);
      env.connect(ctx.destination);
      clapSrc.start(now + offset);
    }

    // 2) Brilho de marimba/xilofone feliz (Dó - Mi - Sol - Dó agudo)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.28, 'sine', 0.15, idx * 0.075);
      this.playTone(n * 2, 0.18, 'triangle', 0.05, idx * 0.075);
    });
  }

  /**
   * Som bem-humorado e leve no erro ("ops! boing-womp" de desenho animado — sem assustar criança!)
   */
  playGentleOops() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Duas notas descendentes suaves e divertidas de marimba/trombone brincalhão
    this.playTone(392.0, 0.2, 'triangle', 0.18, 0, 349.23);
    this.playTone(329.63, 0.34, 'triangle', 0.17, 0.17, 246.94);
    this.playTone(196.0, 0.24, 'sine', 0.1, 0.22, 164.81);
  }

  playDiceTick() {
    // Clique orgânico de dado de madeira/acrílico rolando
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.032);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500 + Math.random() * 800;
    bp.Q.value = 2.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  playDiceLand() {
    this.playDiceTick();
    window.setTimeout(() => this.playDiceTick(), 65);
    this.playTone(587.33, 0.12, 'sine', 0.12, 0.07);
  }

  /**
   * Som alegre e orgânico de pulo/passo na Ilha da Aventura (marimba suave subindo)
   */
  playStep(stepIndex = 0) {
    const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99];
    const freq = scale[Math.abs(stepIndex) % scale.length];
    this.playTone(freq, 0.13, 'sine', 0.22, 0, freq * 1.06);
    this.playTone(freq * 2, 0.07, 'triangle', 0.06, 0.01);
  }

  /**
   * Som suave de passo voltando na trilha
   */
  playStepBack() {
    this.playTone(310, 0.12, 'sine', 0.16, 0, 235);
  }

  /**
   * Som suave de carta virando
   */
  playCardFlip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.13);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(3400, now + 0.11);
    bp.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  /**
   * Som mágico e divertido ao revelar uma nova dica no DESCUBRA-ME
   */
  playClueReveal(stepIdx = 0) {
    this.playCardFlip();
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0];
    const base = scale[stepIdx % scale.length];
    this.playTone(base, 0.22, 'sine', 0.16, 0.03);
    this.playTone(base * 1.5, 0.18, 'triangle', 0.07, 0.06);
  }

  playCorrect() {
    this.playHappyApplause();
  }

  playWrong() {
    this.playGentleOops();
  }

  playPieSplat() {
    // Som bem-humorado de "ploft" + trombone leve divertido (nada assustador!)
    const ctx = this.ensureContext();
    if (ctx) {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 0.12);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(850, now);
      lp.frequency.exponentialRampToValueAtTime(240, now + 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    }
    this.playGentleOops();
  }

  /**
   * Som vibrante de SIRENE DE GAME SHOW ao bater o botão!
   */
  playSiren(playerIndex = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.95;

    // 1) Campainha brilhante de game show
    const dingFreq = playerIndex === 0 ? 1046.5 : 1174.66;
    this.playTone(dingFreq, 0.22, 'triangle', 0.28, 0);
    this.playTone(dingFreq * 1.5, 0.16, 'sine', 0.18, 0);

    // 2) Sirene modulada por LFO com filtro suave
    const carrier = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const masterGain = ctx.createGain();

    const centerFreq = playerIndex === 0 ? 740 : 840;
    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(centerFreq, now);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(4.2, now);
    lfoGain.gain.value = 210;

    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);

    filter.type = 'bandpass';
    filter.frequency.value = 1350;
    filter.Q.value = 1.3;

    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.22, now + 0.04);
    masterGain.gain.setValueAtTime(0.2, now + duration - 0.16);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    carrier.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    carrier.start(now);
    lfo.start(now);
    carrier.stop(now + duration + 0.04);
    lfo.stop(now + duration + 0.04);
  }

  playCountdownTick(secondsLeft: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.028);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = secondsLeft <= 2 ? 2200 : 1650;
    bp.Q.value = 3.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    if (secondsLeft <= 2) {
      this.playTone(880, 0.07, 'sine', 0.1);
    }
  }

  playTimeUp() {
    // Sino duplo suave de fim de tempo (sem assustar!)
    this.playTone(659.25, 0.18, 'triangle', 0.2, 0);
    this.playTone(523.25, 0.34, 'triangle', 0.2, 0.14);
  }

  playVictory() {
    // Fanfarra alegre de campeão + aplausos!
    const fanfare = [
      { f: 523.25, d: 0.14, t: 0 },
      { f: 659.25, d: 0.14, t: 0.12 },
      { f: 783.99, d: 0.16, t: 0.24 },
      { f: 1046.5, d: 0.45, t: 0.38 },
      { f: 783.99, d: 0.14, t: 0.62 },
      { f: 1046.5, d: 0.55, t: 0.76 },
    ];
    fanfare.forEach((n) => {
      this.playTone(n.f, n.d, 'triangle', 0.2, n.t);
      this.playTone(n.f * 1.5, n.d * 0.7, 'sine', 0.07, n.t);
    });
    window.setTimeout(() => this.playHappyApplause(), 220);
  }

  stopNarration() {
    this.speechToken++;
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  private pickKidFriendlyVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    // Otimizado para vozes naturais PT-BR do Microsoft Edge / Windows e Chrome
    const preferred = [
      (v: SpeechSynthesisVoice) =>
        /pt[-_]br/i.test(v.lang) && /francisca|thalita|antonio|fabio|brenda/i.test(v.name) && /natural|online/i.test(v.name),
      (v: SpeechSynthesisVoice) => /pt[-_]br/i.test(v.lang) && /natural|online|google/i.test(v.name),
      (v: SpeechSynthesisVoice) => /pt[-_]br/i.test(v.lang) && /maria|daniel|microsoft/i.test(v.name),
      (v: SpeechSynthesisVoice) => /pt[-_]br/i.test(v.lang),
      (v: SpeechSynthesisVoice) => /^pt/i.test(v.lang),
    ];

    for (const matcher of preferred) {
      const found = voices.find(matcher);
      if (found) return found;
    }
    return null;
  }

  speakText(
    text: string,
    callbacks?: { onStart?: () => void; onEnd?: () => void; rate?: number; pitch?: number }
  ) {
    this.stopNarration();
    if (this.muted || !this.ttsEnabled) {
      callbacks?.onEnd?.();
      return;
    }
    const token = this.speechToken;
    this.speakUtterance(text, token, callbacks);
  }

  private speakUtterance(
    text: string,
    token: number,
    callbacks?: { onStart?: () => void; onEnd?: () => void; rate?: number; pitch?: number }
  ) {
    if (token !== this.speechToken) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      callbacks?.onEnd?.();
      return;
    }
    try {
      // Melhora pronúncia de símbolos matemáticos para crianças de 7 anos
      const spokenText = text
        .replace(/×/g, ' vezes ')
        .replace(/÷/g, ' dividido por ')
        .replace(/\+/g, ' mais ')
        .replace(/\s*-\s*(\d)/g, ' menos $1')
        .replace(/=/g, ' igual a ')
        .replace(/R\$\s*/g, 'reais ')
        .replace(/\s*->\s*/g, ', depois ');

      const utter = new SpeechSynthesisUtterance(spokenText);
      utter.lang = 'pt-BR';
      utter.rate = callbacks?.rate ?? 0.99; // Ritmo claro e amigável para criança de 7 anos
      utter.pitch = callbacks?.pitch ?? 1.06;

      const voice = this.pickKidFriendlyVoice();
      if (voice) utter.voice = voice;

      utter.onstart = () => {
        if (token === this.speechToken) callbacks?.onStart?.();
      };
      utter.onend = () => {
        if (token === this.speechToken) callbacks?.onEnd?.();
      };
      utter.onerror = () => {
        if (token === this.speechToken) callbacks?.onEnd?.();
      };

      window.speechSynthesis.speak(utter);
    } catch {
      callbacks?.onEnd?.();
    }
  }

  /**
   * Lê a pergunta e, quando Áudio Opções estiver ON (padrão), lê também as opções A, B, C e D!
   */
  speakQuestion(
    text: string,
    audioUrl?: string,
    callbacks?: { onStart?: () => void; onEnd?: () => void },
    options?: Record<OptionKey, string> | null
  ) {
    this.stopNarration();
    if (this.muted || !this.ttsEnabled) {
      callbacks?.onEnd?.();
      return;
    }

    const token = this.speechToken;

    const speakOptionsChain = () => {
      if (token !== this.speechToken) return;
      if (!options) {
        callbacks?.onEnd?.();
        return;
      }
      const optsText = `Letra A: ${options.A}. Letra B: ${options.B}. Letra C: ${options.C}. Letra D: ${options.D}.`;
      this.speakUtterance(optsText, token, {
        rate: 0.98,
        pitch: 1.04,
        onEnd: () => callbacks?.onEnd?.(),
      });
    };

    const speakQuestionFallback = () => {
      if (token !== this.speechToken) return;
      this.speakUtterance(text, token, {
        rate: 0.99,
        pitch: 1.06,
        onStart: () => callbacks?.onStart?.(),
        onEnd: speakOptionsChain,
      });
    };

    if (audioUrl && !audioUrl.startsWith('res://')) {
      const audio = new Audio(audioUrl);
      this.currentAudio = audio;
      let fellBack = false;

      const doFallback = () => {
        if (fellBack || token !== this.speechToken) return;
        fellBack = true;
        if (this.currentAudio === audio) {
          this.currentAudio = null;
          speakQuestionFallback();
        }
      };

      audio.onplay = () => {
        if (token === this.speechToken) callbacks?.onStart?.();
      };
      audio.onended = () => {
        if (this.currentAudio === audio) {
          this.currentAudio = null;
          speakOptionsChain();
        }
      };
      audio.onerror = doFallback;

      audio.play().catch(doFallback);
    } else {
      speakQuestionFallback();
    }
  }
}

export const soundEngine = new SoundEngine();
