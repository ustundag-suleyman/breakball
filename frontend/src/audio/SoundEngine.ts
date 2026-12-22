import type { GameSoundEvent, GameSoundEventType } from '@breakball/shared';

/**
 * Lightweight zero-asset Web Audio API synthesizer for breakball.
 * Matches the audio design matrix in design/HANDOFF_FRONTEND.md.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private crowdNoiseBuffer: AudioBuffer | null = null;
  private muted: boolean;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  public playEvent(event: GameSoundEvent): void {
    if (this.muted) return;
    this.play(event.type, event.intensity ?? 1);
  }

  public play(type: GameSoundEventType, intensity = 1): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const clampedIntensity = Math.max(0.2, Math.min(1, Number.isFinite(intensity) ? intensity : 1));
    const now = ctx.currentTime;

    switch (type) {
      case 'kick':
        this.playKick(ctx, now);
        break;
      case 'powershot_kick':
        this.playPowerShotKick(ctx, now);
        break;
      case 'powershot_pickup':
        this.playPowerShotPickup(ctx, now);
        break;
      case 'superkeeper_pickup':
        this.playSuperKeeperPickup(ctx, now);
        break;
      case 'superkeeper_block':
        this.playSuperKeeperBlock(ctx, now, clampedIntensity);
        break;
      case 'superspeed_pickup':
        this.playSuperSpeedPickup(ctx, now);
        break;
      case 'bounce_wall':
      case 'bounce_player':
        this.playBounce(ctx, now, clampedIntensity, type === 'bounce_player');
        break;
      case 'bounce_post':
        this.playPost(ctx, now);
        break;
      case 'bounce_net':
        this.playNetBounce(ctx, now, clampedIntensity);
        break;
      case 'dash':
        this.playDash(ctx, now);
        break;
      case 'whistle_start':
        this.playWhistle(ctx, now, false);
        break;
      case 'whistle_end':
        this.playWhistle(ctx, now, true);
        break;
      case 'countdown_tick':
        this.playCountdownTick(ctx, now);
        break;
      case 'overtime_start':
        this.playOvertimeStart(ctx, now);
        break;
      case 'goal':
        this.playGoal(ctx, now);
        break;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private getCrowdNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.crowdNoiseBuffer && this.crowdNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.crowdNoiseBuffer;
    }
    // ~2.95s smooth pink-tinted noise buffer (Paul Kellet filter) for warm, hiss-free stadium crowd roar
    const durationSec = 2.95;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let prevSmooth = 0;
    const fadeSamples = Math.min(Math.floor(ctx.sampleRate * 0.02), Math.floor(length * 0.1));

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;

      // Gentle 1-pole smoothing removes harsh ultrasonic grit before formant filtering
      const smoothed = prevSmooth * 0.24 + pink * 0.135 * 0.76;
      prevSmooth = smoothed;

      let env = 1;
      if (i < fadeSamples) {
        env = i / fadeSamples;
      } else if (i > length - fadeSamples) {
        env = (length - i) / fadeSamples;
      }

      data[i] = Math.max(-0.92, Math.min(0.92, smoothed * env));
    }

    this.crowdNoiseBuffer = buffer;
    return buffer;
  }

  private playKick(ctx: AudioContext, now: number): void {
    // Low triangle/sine thump (170Hz -> 55Hz) + short band-pass noise punch
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.09);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.Q.setValueAtTime(1.4, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.11, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.05);
  }

  private playPowerShotPickup(ctx: AudioContext, now: number): void {
    // Energetic ascending power-up arpeggio (E5 -> G#5 -> B5 -> E6) with warm sparkle
    const notes = [659.25, 830.61, 987.77, 1318.51];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.042;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === notes.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, start + 0.14);

      const peak = idx === notes.length - 1 ? 0.16 : 0.13;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.17);
    });
  }

  private playPowerShotKick(ctx: AudioContext, now: number): void {
    // Smooth rocket ignition & flame thrust whoosh (deep ignition thump + filtered jet flame sweep + warm harmonic tail)
    // Master envelope keeps sum comfortably below clipping with zero harsh fizz.
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.84, now);
    master.connect(ctx.destination);

    // 1. Deep ignition sub-thump (155Hz -> 40Hz)
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(155, now);
    subOsc.frequency.exponentialRampToValueAtTime(40, now + 0.17);

    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.32, now + 0.008);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    subOsc.connect(subGain);
    subGain.connect(master);
    subOsc.start(now);
    subOsc.stop(now + 0.2);

    // 2. Warm low-mid thrust rumble (filtered triangle 220Hz -> 64Hz)
    const thrustOsc = ctx.createOscillator();
    const thrustFilter = ctx.createBiquadFilter();
    const thrustGain = ctx.createGain();
    thrustOsc.type = 'triangle';
    thrustOsc.frequency.setValueAtTime(220, now);
    thrustOsc.frequency.exponentialRampToValueAtTime(64, now + 0.27);

    thrustFilter.type = 'lowpass';
    thrustFilter.frequency.setValueAtTime(920, now);
    thrustFilter.frequency.exponentialRampToValueAtTime(240, now + 0.27);

    thrustGain.gain.setValueAtTime(0.001, now);
    thrustGain.gain.linearRampToValueAtTime(0.15, now + 0.015);
    thrustGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    thrustOsc.connect(thrustFilter);
    thrustFilter.connect(thrustGain);
    thrustGain.connect(master);
    thrustOsc.start(now);
    thrustOsc.stop(now + 0.29);

    // 3. Smooth rocket flame / jet whoosh sweep (~0.38s): bandpass + lowpass smoothing
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(420, now);
    band.frequency.exponentialRampToValueAtTime(1550, now + 0.065);
    band.frequency.exponentialRampToValueAtTime(480, now + 0.38);
    band.Q.setValueAtTime(1.15, now);

    const smoothLp = ctx.createBiquadFilter();
    smoothLp.type = 'lowpass';
    smoothLp.frequency.setValueAtTime(2300, now);
    smoothLp.frequency.exponentialRampToValueAtTime(720, now + 0.38);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.24, now + 0.025);
    nGain.gain.linearRampToValueAtTime(0.17, now + 0.14);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.39);

    noise.connect(band);
    band.connect(smoothLp);
    smoothLp.connect(nGain);
    nGain.connect(master);
    noise.start(now);
    noise.stop(now + 0.4);

    // 4. Soft warm harmonic decay shimmer
    const tailOsc = ctx.createOscillator();
    const tailGain = ctx.createGain();
    tailOsc.type = 'sine';
    tailOsc.frequency.setValueAtTime(480, now + 0.01);
    tailOsc.frequency.exponentialRampToValueAtTime(240, now + 0.34);

    tailGain.gain.setValueAtTime(0.001, now + 0.01);
    tailGain.gain.linearRampToValueAtTime(0.055, now + 0.04);
    tailGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    tailOsc.connect(tailGain);
    tailGain.connect(master);
    tailOsc.start(now + 0.01);
    tailOsc.stop(now + 0.36);
  }

  private playSuperKeeperPickup(ctx: AudioContext, now: number): void {
    // Reassuring, bright crystalline shield activation (D5 -> F#5 -> A5 -> D6 + soft protective anchor & shimmer)
    const anchor = ctx.createOscillator();
    const anchorGain = ctx.createGain();
    anchor.type = 'sine';
    anchor.frequency.setValueAtTime(293.66, now); // D4
    anchorGain.gain.setValueAtTime(0.001, now);
    anchorGain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    anchorGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    anchor.connect(anchorGain);
    anchorGain.connect(ctx.destination);
    anchor.start(now);
    anchor.stop(now + 0.31);

    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.048;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      const peak = idx === notes.length - 1 ? 0.14 : 0.11;
      const dur = idx === notes.length - 1 ? 0.28 : 0.19;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.01);
    });

    // Subtle high energy shield shimmer
    const shimmer = ctx.createOscillator();
    const sGain = ctx.createGain();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(1760, now + 0.12);
    shimmer.frequency.exponentialRampToValueAtTime(2349.32, now + 0.36);

    sGain.gain.setValueAtTime(0.001, now + 0.12);
    sGain.gain.linearRampToValueAtTime(0.042, now + 0.18);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.39);

    shimmer.connect(sGain);
    sGain.connect(ctx.destination);
    shimmer.start(now + 0.12);
    shimmer.stop(now + 0.4);
  }

  private playSuperKeeperBlock(ctx: AudioContext, now: number, intensity: number): void {
    // Punchy energy-shield reflection thump + clean harmonic deflection resonance
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(215, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(88, now + 0.11);

    const bodyPeak = 0.17 + intensity * 0.08;
    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime(bodyPeak, now + 0.006);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.13);

    // Harmonic forcefield deflection ping (upward sweep then settle)
    const freqs: Array<[number, number, number, number]> = [
      [520, 790, 650, 0.11],
      [1040, 1460, 1240, 0.06],
    ];
    for (const [f0, f1, f2, peak] of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 0.045);
      osc.frequency.exponentialRampToValueAtTime(f2, now + 0.19);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak * (0.75 + intensity * 0.25), now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    }

    // Brief crisp high-band energy sparkle
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.09);
    filter.Q.setValueAtTime(2.4, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.048, now + 0.008);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.105);
  }

  private playSuperSpeedPickup(ctx: AudioContext, now: number): void {
    // Energetic upward acceleration sweep + crisp wind whoosh (distinct from PowerShot & SuperKeeper)
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.82, now);
    master.connect(ctx.destination);

    // 1. Crisp upward velocity glide (A4 -> A5 -> E6)
    const glide = ctx.createOscillator();
    const glideGain = ctx.createGain();
    glide.type = 'triangle';
    glide.frequency.setValueAtTime(440, now);
    glide.frequency.exponentialRampToValueAtTime(880, now + 0.085);
    glide.frequency.exponentialRampToValueAtTime(1318.51, now + 0.21);

    glideGain.gain.setValueAtTime(0.001, now);
    glideGain.gain.linearRampToValueAtTime(0.14, now + 0.015);
    glideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

    glide.connect(glideGain);
    glideGain.connect(master);
    glide.start(now);
    glide.stop(now + 0.24);

    // 2. Quick bright double-chevron chime (F#5 -> B5 -> D#6)
    const notes = [739.99, 987.77, 1244.51];
    notes.forEach((freq, idx) => {
      const start = now + 0.02 + idx * 0.036;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, start + 0.11);

      const peak = idx === notes.length - 1 ? 0.14 : 0.105;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);

      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + 0.14);
    });

    // 3. Smooth upward aerodynamic rush (filtered noise 700Hz -> 2400Hz)
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(700, now);
    band.frequency.exponentialRampToValueAtTime(2400, now + 0.18);
    band.Q.setValueAtTime(2.0, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.105, now + 0.03);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

    noise.connect(band);
    band.connect(nGain);
    nGain.connect(master);
    noise.start(now);
    noise.stop(now + 0.22);
  }

  private playBounce(
    ctx: AudioContext,
    now: number,
    intensity: number,
    isPlayer: boolean
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startFreq = isPlayer ? 200 : 230;
    const endFreq = isPlayer ? 110 : 125;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.055);

    const vol = 0.07 + intensity * 0.11;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  private playPost(ctx: AudioContext, now: number): void {
    // Metallic clang: 680Hz + 1040Hz rapid decay
    const freqs = [680, 1040];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.24);

      gain.gain.setValueAtTime(idx === 0 ? 0.18 : 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  private playNetBounce(ctx: AudioContext, now: number, intensity: number): void {
    // Soft fabric/rope rustle (band-pass filtered noise 520Hz -> 260Hz, Q=1.6)
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.13);
    filter.Q.setValueAtTime(1.6, now);

    const nGain = ctx.createGain();
    const peakNoise = 0.10 + intensity * 0.10;
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(peakNoise, now + 0.01);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.135);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.145);

    // Subtle muffled low sine body (110Hz -> 65Hz)
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.12);

    const peakBody = 0.04 + intensity * 0.05;
    oGain.gain.setValueAtTime(0.001, now);
    oGain.gain.linearRampToValueAtTime(peakBody, now + 0.01);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.135);
  }

  private playDash(ctx: AudioContext, now: number): void {
    // v0.2 Soft whistle + light narrow air layer (replaces harsh high-pass white noise)
    // 1. Clean sine curved frequency sweep: 480Hz -> 860Hz (45ms) -> 620Hz (115ms)
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.16);

    oGain.gain.setValueAtTime(0.001, now);
    oGain.gain.linearRampToValueAtTime(0.09, now + 0.018);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);

    // 2. Light air layer: narrow band-pass noise 1200Hz -> 1900Hz, Q=3.0
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + 0.145);
    filter.Q.setValueAtTime(3.0, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.05, now + 0.018);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.155);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.165);
  }

  private playWhistleBurst(ctx: AudioContext, start: number, duration: number, volume = 0.16): void {
    const freqs = [2680, 2740];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume * 0.55, start + 0.015);
      gain.gain.setValueAtTime(volume * 0.5, start + Math.max(0.02, duration - 0.03));
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.01);
    });
  }

  private playWhistle(ctx: AudioContext, now: number, isEnd: boolean): void {
    if (!isEnd) {
      this.playWhistleBurst(ctx, now, 0.22, 0.2);
      return;
    }
    // Short - Short - Long triple whistle
    this.playWhistleBurst(ctx, now, 0.12, 0.18);
    this.playWhistleBurst(ctx, now + 0.17, 0.12, 0.18);
    this.playWhistleBurst(ctx, now + 0.34, 0.32, 0.2);
  }

  private playCountdownTick(ctx: AudioContext, now: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  private playOvertimeStart(ctx: AudioContext, now: number): void {
    const freqs = [180, 360];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.42);

      gain.gain.setValueAtTime(idx === 0 ? 0.22 : 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    });
    this.playWhistleBurst(ctx, now + 0.08, 0.18, 0.15);
  }

  private playGoal(ctx: AudioContext, now: number): void {
    // v0.8 Multi-layered, click-free & clip-free stadium crowd roar/scream (~2.5s) + soft supportive goal chime
    const crowdBuffer = this.getCrowdNoiseBuffer(ctx);
    const totalDur = 2.58;

    // Shared master gain prevents clipping and guarantees silky click-free entry/exit
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.84, now + 0.04);
    master.gain.setValueAtTime(0.84, now + 2.15);
    master.gain.exponentialRampToValueAtTime(0.0001, now + totalDur);
    master.connect(ctx.destination);

    // 1. Stadium roar bed (wide warm bandpass 340Hz -> 580Hz -> 360Hz, ~0.30s soft fade-in, ~2.48s soft decay)
    const bedSrc = ctx.createBufferSource();
    bedSrc.buffer = crowdBuffer;
    const bedFilter = ctx.createBiquadFilter();
    bedFilter.type = 'bandpass';
    bedFilter.Q.setValueAtTime(0.72, now);
    bedFilter.frequency.setValueAtTime(340, now);
    bedFilter.frequency.exponentialRampToValueAtTime(580, now + 0.38);
    bedFilter.frequency.exponentialRampToValueAtTime(500, now + 1.15);
    bedFilter.frequency.exponentialRampToValueAtTime(360, now + 2.46);

    const bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.0001, now);
    bedGain.gain.linearRampToValueAtTime(0.36, now + 0.30);
    bedGain.gain.linearRampToValueAtTime(0.31, now + 1.05);
    bedGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.48);

    bedSrc.connect(bedFilter);
    bedFilter.connect(bedGain);
    bedGain.connect(master);
    bedSrc.start(now, 0);
    bedSrc.stop(now + 2.54);

    // 2. Vocal-formant cheering chorus (3 parallel human-voice formant bands + subtle 5.2Hz LFO swell)
    const chorusBus = ctx.createGain();
    chorusBus.gain.setValueAtTime(1.0, now);

    const chorusMod = ctx.createGain();
    chorusMod.gain.setValueAtTime(0.87, now);

    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.4, now);
    lfo.frequency.linearRampToValueAtTime(4.6, now + 2.45);
    lfoDepth.gain.setValueAtTime(0.13, now);
    lfo.connect(lfoDepth);
    lfoDepth.connect(chorusMod.gain);
    lfo.start(now);
    lfo.stop(now + 2.54);

    const chorusEnv = ctx.createGain();
    chorusEnv.gain.setValueAtTime(0.0001, now);
    chorusEnv.gain.linearRampToValueAtTime(1.0, now + 0.34);
    chorusEnv.gain.linearRampToValueAtTime(0.88, now + 1.12);
    chorusEnv.gain.exponentialRampToValueAtTime(0.0001, now + 2.46);

    chorusBus.connect(chorusMod);
    chorusMod.connect(chorusEnv);
    chorusEnv.connect(master);

    const formants: ReadonlyArray<{
      offset: number;
      fStart: number;
      fPeak: number;
      fEnd: number;
      peakAt: number;
      q: number;
      gain: number;
    }> = [
      { offset: 0.06, fStart: 780, fPeak: 1120, fEnd: 860, peakAt: 0.42, q: 2.5, gain: 0.24 },
      { offset: 0.14, fStart: 1150, fPeak: 1580, fEnd: 1240, peakAt: 0.48, q: 2.8, gain: 0.17 },
      { offset: 0.22, fStart: 1480, fPeak: 2020, fEnd: 1520, peakAt: 0.46, q: 2.9, gain: 0.19 },
    ];

    for (let i = 0; i < formants.length; i++) {
      const f = formants[i];
      const src = ctx.createBufferSource();
      src.buffer = crowdBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(f.q, now);
      bp.frequency.setValueAtTime(f.fStart, now);
      bp.frequency.exponentialRampToValueAtTime(f.fPeak, now + f.peakAt);
      bp.frequency.exponentialRampToValueAtTime(f.fEnd, now + 2.42);

      const g = ctx.createGain();
      g.gain.setValueAtTime(f.gain, now);

      src.connect(bp);
      bp.connect(g);
      g.connect(chorusBus);
      src.start(now, f.offset);
      src.stop(now + 2.52);
    }

    // 3. Excited crowd scream / upper cheer layer (2100Hz -> 2750Hz -> 1950Hz + 3700Hz lowpass smoothing)
    const screamSrc = ctx.createBufferSource();
    screamSrc.buffer = crowdBuffer;

    const screamBp = ctx.createBiquadFilter();
    screamBp.type = 'bandpass';
    screamBp.Q.setValueAtTime(2.0, now);
    screamBp.frequency.setValueAtTime(2100, now);
    screamBp.frequency.exponentialRampToValueAtTime(2750, now + 0.40);
    screamBp.frequency.exponentialRampToValueAtTime(2520, now + 0.95);
    screamBp.frequency.exponentialRampToValueAtTime(1950, now + 2.40);

    const screamLp = ctx.createBiquadFilter();
    screamLp.type = 'lowpass';
    screamLp.Q.setValueAtTime(0.7, now);
    screamLp.frequency.setValueAtTime(3700, now);
    screamLp.frequency.exponentialRampToValueAtTime(3200, now + 2.40);

    const screamGain = ctx.createGain();
    screamGain.gain.setValueAtTime(0.0001, now);
    screamGain.gain.linearRampToValueAtTime(0.21, now + 0.36);
    screamGain.gain.linearRampToValueAtTime(0.17, now + 0.98);
    screamGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.44);

    screamSrc.connect(screamBp);
    screamBp.connect(screamLp);
    screamLp.connect(screamGain);
    screamGain.connect(master);
    screamSrc.start(now, 0.30);
    screamSrc.stop(now + 2.52);

    // 4. Soft supportive background major arpeggio (C5 -> E5 -> G5 -> C6) letting crowd roar lead
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = now + i * 0.082;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.058, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);

      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + 0.40);
    });
  }
}
