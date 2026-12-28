export interface ConcertAcousticsDSP {
  directDelayMs: number;
  lrDelayDiffMs?: number;
  stereoPan: number;
  directGainDb: number;
  bassGainDb: number;
  lowPassHz: number;
  reverbWetMix: number;
}

function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

/**
 * Generates a procedural stereo Arena Impulse Response with RT60 ≈ 1.85s
 * matching concert/docs/ARENA_DATA_SPEC.md.
 */
function createArenaImpulseResponse(ctx: AudioContext, rt60Sec = 1.85): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * rt60Sec);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const decay = Math.pow(1 - t, 3.0);
      data[i] = (Math.random() * 2 - 1) * decay * 0.55;
    }
  }
  return buffer;
}

/**
 * Seat-specific Spatial Acoustic Preview Engine for the Grand Concert Arena.
 *
 * Signal chain:
 *   Dry Concert Synth
 *     -> LowShelf (85 Hz, gain = bassGainDb)
 *     -> LowPass (freq = lowPassHz, Q = 0.7)
 *     -> StereoPanner (pan = stereoPan)
 *     -> Seat Distance Gain (directGainDb)
 *     -> DelayNode (directDelayMs / 1000)
 *          -> Dry Bus (1 - reverbWetMix) ──┐
 *          -> Convolver (Arena IR 1.85s) -> Wet Bus (reverbWetMix)
 *     -> User Volume Gain
 *     -> DynamicsCompressorNode (safety limiter so previews are never unexpectedly loud)
 *     -> Destination
 */
export class ConcertAudioEngine {
  private ctx: AudioContext | null = null;
  private lowShelf: BiquadFilterNode | null = null;
  private lowPass: BiquadFilterNode | null = null;
  private panner: StereoPannerNode | null = null;
  private directGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private masterVolume: GainNode | null = null;
  private loopTimer: number | null = null;
  private stopTimer: number | null = null;
  private step = 0;
  private running = false;
  private volume = 0.7;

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
    lowShelf.frequency.value = 85;

    const lowPass = ctx.createBiquadFilter();
    lowPass.type = "lowpass";
    lowPass.Q.value = 0.7;

    const panner = ctx.createStereoPanner();
    const directGain = ctx.createGain();
    const delayNode = ctx.createDelay(0.5);

    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = createArenaImpulseResponse(ctx, 1.85);

    const masterVolume = ctx.createGain();
    masterVolume.gain.setValueAtTime(0.001, ctx.currentTime);
    masterVolume.gain.linearRampToValueAtTime(this.volume * 0.65, ctx.currentTime + 0.15);

    // Safety compressor/limiter so previews are always comfortable and never spike
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 12;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.005;
    limiter.release.value = 0.12;

    lowShelf.connect(lowPass);
    lowPass.connect(panner);
    panner.connect(directGain);
    directGain.connect(delayNode);

    delayNode.connect(dryGain);
    dryGain.connect(masterVolume);

    delayNode.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(masterVolume);

    masterVolume.connect(limiter);
    limiter.connect(ctx.destination);

    this.lowShelf = lowShelf;
    this.lowPass = lowPass;
    this.panner = panner;
    this.directGain = directGain;
    this.delayNode = delayNode;
    this.dryGain = dryGain;
    this.wetGain = wetGain;
    this.masterVolume = masterVolume;

    this.update(dsp);
    this.running = true;
    this.step = 0;

    // Rich live-concert progression (sub-bass kick + warm stage pad + bright lead harmonics)
    const chords = [
      [110, 220, 277.18, 329.63, 659.25],
      [98, 196, 246.94, 293.66, 587.33],
      [146.83, 293.66, 369.99, 440, 880],
      [123.47, 246.94, 293.66, 369.99, 739.99],
    ];

    const triggerBeat = () => {
      if (!this.ctx || !this.lowShelf || !this.running) return;
      const now = this.ctx.currentTime;
      const chord = chords[Math.floor(this.step / 4) % chords.length];
      const beat = this.step % 4;

      if (beat === 0 || beat === 2) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = "sine";
        kick.frequency.setValueAtTime(115, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        kGain.gain.setValueAtTime(0.32, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        kick.connect(kGain);
        kGain.connect(this.lowShelf);
        kick.start(now);
        kick.stop(now + 0.26);
      }

      if (beat === 0) {
        for (const freq of chord.slice(1, 4)) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.052, now + 0.08);
          g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
          osc.connect(g);
          g.connect(this.lowShelf);
          osc.start(now);
          osc.stop(now + 1.4);
        }
      }

      // Crisp upper-register shimmer so low-pass air absorption is clearly audible between front & rear
      const hiFreq = chord[2 + (beat % 3)] * 2.5;
      const hi = this.ctx.createOscillator();
      const hiGain = this.ctx.createGain();
      hi.type = "triangle";
      hi.frequency.setValueAtTime(hiFreq, now);
      hiGain.gain.setValueAtTime(0.075, now);
      hiGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      hi.connect(hiGain);
      hiGain.connect(this.lowShelf);
      hi.start(now);
      hi.stop(now + 0.24);

      this.step++;
    };

    triggerBeat();
    this.loopTimer = window.setInterval(triggerBeat, 360);
    this.scheduleAutoStop(options?.durationSec ?? null, options?.onAutoStop);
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
        this.volume * 0.65,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  update(dsp: ConcertAcousticsDSP) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const smooth = 0.08;

    // Emphasize bass & LPF contrast safely so A/B seat comparisons are immediately audible
    this.lowShelf?.gain.setTargetAtTime(
      Math.max(-6, Math.min(8, dsp.bassGainDb * 1.4)),
      now,
      smooth
    );
    this.lowPass?.frequency.setTargetAtTime(
      Math.max(1800, Math.min(18500, dsp.lowPassHz)),
      now,
      smooth
    );
    this.panner?.pan.setTargetAtTime(
      Math.max(-0.85, Math.min(0.85, dsp.stereoPan)),
      now,
      smooth
    );
    const linearGain = Math.max(0.22, Math.min(1.0, dbToLinear(dsp.directGainDb) * 0.9));
    this.directGain?.gain.setTargetAtTime(linearGain, now, smooth);
    this.delayNode?.delayTime.setTargetAtTime(
      Math.max(0, Math.min(0.35, dsp.directDelayMs / 1000)),
      now,
      smooth
    );
    const wet = Math.max(0.08, Math.min(0.82, dsp.reverbWetMix));
    this.dryGain?.gain.setTargetAtTime(1 - wet * 0.65, now, smooth);
    this.wetGain?.gain.setTargetAtTime(wet, now, smooth);
  }

  stop() {
    this.running = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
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
    this.masterVolume = null;
  }
}
