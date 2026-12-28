export interface ConcertAcousticsDSP {
  directDelayMs: number;
  lrDelayDiffMs?: number;
  stereoPan: number;
  directGainDb: number;
  bassGainDb: number;
  lowPassHz: number;
  reverbWetMix: number;
}

const CHORUS_START_SEC = 38.5; // "Fa fa fa..." chorus start
const CHORUS_END_SEC = 53.2;   // "Fa fa fa..." chorus end

let cachedArrayBuffer: ArrayBuffer | null = null;

/**
 * Generates a rich stereo Arena Impulse Response (RT60 ≈ 2.4s)
 * so distant rear-bowl seats have a vivid, unmistakable stadium echo.
 */
function createArenaImpulseResponse(ctx: AudioContext, rt60Sec = 2.4): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * rt60Sec);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const decay = Math.pow(1 - t, 2.3);
      data[i] = (Math.random() * 2 - 1) * decay * 0.75;
    }
  }
  return buffer;
}

/**
 * Seat-specific Spatial Acoustic Preview Engine for the Grand Concert Arena.
 * Plays the "Fa fa fa..." chorus (38.5s - 53.2s) from /concert-track.m4a
 * with clearly audible per-seat differences in clarity, bass, loudness,
 * stereo balance, and stadium reverberation.
 */
export class ConcertAudioEngine {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private lowShelf: BiquadFilterNode | null = null;
  private lowPass: BiquadFilterNode | null = null;
  private panner: StereoPannerNode | null = null;
  private directGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private slapDelay: DelayNode | null = null;
  private slapGain: GainNode | null = null;
  private masterVolume: GainNode | null = null;
  private stopTimer: number | null = null;
  private running = false;
  private volume = 0.8;

  start(
    dsp: ConcertAcousticsDSP,
    options?: { volume?: number; durationSec?: number | null; onAutoStop?: () => void }
  ) {
    if (options?.volume !== undefined) {
      this.volume = Math.max(0, Math.min(1, options.volume));
    }

    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    if (this.running) {
      this.update(dsp);
      this.setVolume(this.volume);
      this.scheduleAutoStop(options?.durationSec ?? null, options?.onAutoStop);
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = "lowshelf";
    lowShelf.frequency.value = 110;

    const lowPass = ctx.createBiquadFilter();
    lowPass.type = "lowpass";
    lowPass.Q.value = 0.85;

    const panner = ctx.createStereoPanner();
    const directGain = ctx.createGain();
    const delayNode = ctx.createDelay(0.5);

    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = createArenaImpulseResponse(ctx, 2.4);

    // Subtle stadium back-wall slapback echo for distant seats
    const slapDelay = ctx.createDelay(0.4);
    slapDelay.delayTime.value = 0.085;
    const slapGain = ctx.createGain();

    const masterVolume = ctx.createGain();
    masterVolume.gain.setValueAtTime(0.001, ctx.currentTime);
    masterVolume.gain.linearRampToValueAtTime(this.volume * 0.85, ctx.currentTime + 0.12);

    // High-threshold safety limiter: prevents clipping without flattening loudness differences
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.1;

    lowShelf.connect(lowPass);
    lowPass.connect(panner);
    panner.connect(directGain);
    directGain.connect(delayNode);

    // Dry bus
    delayNode.connect(dryGain);
    dryGain.connect(masterVolume);

    // Arena reverb bus
    delayNode.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(masterVolume);

    // Stadium slapback echo bus (audible in distant rear stands)
    delayNode.connect(slapDelay);
    slapDelay.connect(slapGain);
    slapGain.connect(masterVolume);

    masterVolume.connect(limiter);
    limiter.connect(ctx.destination);

    this.lowShelf = lowShelf;
    this.lowPass = lowPass;
    this.panner = panner;
    this.directGain = directGain;
    this.delayNode = delayNode;
    this.dryGain = dryGain;
    this.wetGain = wetGain;
    this.slapDelay = slapDelay;
    this.slapGain = slapGain;
    this.masterVolume = masterVolume;

    this.update(dsp);
    this.running = true;

    void this.loadAndPlayChorus(ctx, lowShelf, options?.durationSec ?? null, options?.onAutoStop);
  }

  private async loadAndPlayChorus(
    ctx: AudioContext,
    destination: AudioNode,
    durationSec: number | null,
    onAutoStop?: () => void
  ) {
    try {
      if (!cachedArrayBuffer) {
        const res = await fetch("/concert-track.m4a");
        if (!res.ok) return;
        cachedArrayBuffer = await res.arrayBuffer();
      }
      if (!this.running || this.ctx !== ctx) return;

      const audioBuffer = await ctx.decodeAudioData(cachedArrayBuffer.slice(0));
      if (!this.running || this.ctx !== ctx) return;

      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.loop = true;
      src.loopStart = Math.min(CHORUS_START_SEC, Math.max(0, audioBuffer.duration - 2));
      src.loopEnd = Math.min(CHORUS_END_SEC, audioBuffer.duration);
      src.connect(destination);
      src.start(0, src.loopStart);
      this.source = src;

      this.scheduleAutoStop(durationSec, onAutoStop);
    } catch {
      // ignore if stopped mid-load
    }
  }

  private scheduleAutoStop(durationSec: number | null, onAutoStop?: () => void) {
    if (!durationSec || durationSec <= 0) return;
    this.stopTimer = window.setTimeout(() => {
      this.stop();
      onAutoStop?.();
    }, durationSec * 1000);
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterVolume) {
      this.masterVolume.gain.setTargetAtTime(
        this.volume * 0.85,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  update(dsp: ConcertAcousticsDSP) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const smooth = 0.06;

    // 1. Clarity / Air absorption: map dataset 6.8kHz–16kHz dramatically onto 1.2kHz–18kHz
    //    so rear-bowl seats clearly sound warm/distant while VIP/front seats sound razor-crisp
    const normClarity = Math.max(0, Math.min(1, (dsp.lowPassHz - 7500) / 8000));
    const perceptualLpf = 1150 * Math.pow(16, normClarity); // 1,150 Hz -> 18,400 Hz
    this.lowPass?.frequency.setTargetAtTime(perceptualLpf, now, smooth);

    // 2. Bass punch: strong sub-bass up close (+8 dB), lighter bass in upper rear (-8 dB)
    const bassDb = Math.max(-8, Math.min(8, dsp.bassGainDb * 2.6));
    this.lowShelf?.gain.setTargetAtTime(bassDb, now, smooth);

    // 3. Stereo L/R balance: clearly audible shift for side stands vs dead-centre VIP Deck
    const pan = Math.max(-0.92, Math.min(0.92, dsp.stereoPan * 1.75));
    this.panner?.pan.setTargetAtTime(pan, now, smooth);

    // 4. Distance loudness: front/VIP loud & present (1.0), distant rear noticeably softer (0.34)
    const normGain = Math.max(0, Math.min(1, (dsp.directGainDb + 9) / 9));
    const loudness = 0.34 + normGain * 0.66;
    this.directGain?.gain.setTargetAtTime(loudness, now, smooth);

    // 5. Propagation delay
    this.delayNode?.delayTime.setTargetAtTime(
      Math.max(0, Math.min(0.35, dsp.directDelayMs / 1000)),
      now,
      smooth
    );

    // 6. Dry/Wet Arena Reverb + Slapback Echo:
    //    Front/VIP = tight & direct; Rear bowl = spacious echoing stadium hall
    const normWet = Math.max(0, Math.min(1, (dsp.reverbWetMix - 0.22) / 0.4));
    this.dryGain?.gain.setTargetAtTime(1.05 - normWet * 0.7, now, smooth);
    this.wetGain?.gain.setTargetAtTime(0.06 + normWet * 1.35, now, smooth);
    this.slapGain?.gain.setTargetAtTime(normWet * 0.28, now, smooth);
  }

  stop() {
    this.running = false;
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (this.source) {
      try {
        this.source.stop();
      } catch {
        // ignore
      }
      this.source = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.lowShelf = null;
    this.lowPass = null;
    this.panner = null;
    this.directGain = null;
    this.delayNode = null;
    this.dryGain = null;
    this.wetGain = null;
    this.slapDelay = null;
    this.slapGain = null;
    this.masterVolume = null;
  }
}
