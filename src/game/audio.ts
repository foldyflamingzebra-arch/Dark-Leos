// Procedural Web Audio API combat sound & adaptive music synthesizer (zero external MP3 dependencies)

export type MusicMode = 'menu' | 'exploring' | 'boss' | 'boss_phase2';

class CombatAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private musicEnabled = true;
  private musicMode: MusicMode = 'menu';
  private windNode: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicDryGain: GainNode | null = null;
  private musicWetGain: GainNode | null = null;
  private musicReverb: ConvolverNode | null = null;
  private musicCompressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private musicTimerId: number | null = null;
  private nextStepTime = 0;
  private musicStep = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(mute ? 0 : 0.04, this.ctx.currentTime, 0.15);
    }
    this.syncMusicMasterGain();
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.syncMusicMasterGain();
  }

  public setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this.musicStep = 0;
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
    }
  }

  private syncMusicMasterGain(): void {
    if (!this.musicGain || !this.ctx) return;
    const target = !this.muted && this.musicEnabled ? 0.36 : 0;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1;
      this.sfxGain.connect(this.ctx.destination);
      if (typeof this.ctx.createMediaStreamDestination === 'function') {
        this.recordDest = this.ctx.createMediaStreamDestination();
        this.sfxGain.connect(this.recordDest);
      }
      this.buildNoiseBuffer();
      this.startNightAmbience();
      this.startMusicLoop();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public getAudioStream(): MediaStream | null {
    this.unlock();
    return this.recordDest ? this.recordDest.stream : null;
  }

  private getSfxOutput(): AudioNode | null {
    return this.sfxGain ?? this.ctx?.destination ?? null;
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private buildCathedralImpulse(durationSec = 2.6, decay = 2.4): AudioBuffer | null {
    if (!this.ctx) return null;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const impulse = this.ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        // Subtle early stone-hall reflections
        const early = i === Math.floor(sampleRate * (0.022 + ch * 0.008)) ? 0.55 : i === Math.floor(sampleRate * 0.055) ? 0.32 : 0;
        const white = (Math.random() * 2 - 1) * env;
        // One-pole low-pass keeps the cathedral tail dark and majestic, never fizzy
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * 0.65 + early;
      }
    }
    return impulse;
  }

  private startNightAmbience(): void {
    if (!this.ctx || !this.noiseBuffer || this.windNode) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 240;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.04;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    if (this.recordDest) {
      gain.connect(this.recordDest);
    }
    src.start();

    this.windNode = src;
    this.windGain = gain;
  }

  private startMusicLoop(): void {
    if (!this.ctx || this.musicTimerId !== null) return;

    const masterGain = this.ctx.createGain();
    masterGain.gain.value = !this.muted && this.musicEnabled ? 0.36 : 0;

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 16;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.015;
    comp.release.value = 0.22;

    const dry = this.ctx.createGain();
    dry.gain.value = 0.68;

    const wet = this.ctx.createGain();
    wet.gain.value = 0.56;

    const reverb = this.ctx.createConvolver();
    const impulse = this.buildCathedralImpulse(2.6, 2.35);
    if (impulse) {
      reverb.buffer = impulse;
    }

    // Dual bus: Dry + Cathedral Reverb -> Compressor -> Master Gain -> Destination
    dry.connect(comp);
    reverb.connect(wet);
    wet.connect(comp);
    comp.connect(masterGain);
    masterGain.connect(this.ctx.destination);
    if (this.recordDest) {
      masterGain.connect(this.recordDest);
    }

    this.musicGain = masterGain;
    this.musicDryGain = dry;
    this.musicWetGain = wet;
    this.musicReverb = reverb;
    this.musicCompressor = comp;
    this.nextStepTime = this.ctx.currentTime + 0.08;

    this.musicTimerId = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (this.muted || !this.musicEnabled) {
        this.nextStepTime = this.ctx.currentTime + 0.1;
        return;
      }
      while (this.nextStepTime < this.ctx.currentTime + 0.26) {
        this.scheduleMusicStep(this.musicStep, this.nextStepTime);
        const stepDur =
          this.musicMode === 'boss_phase2'
            ? 0.165
            : this.musicMode === 'boss'
            ? 0.195
            : this.musicMode === 'exploring'
            ? 0.31
            : 0.42;
        this.nextStepTime += stepDur;
        this.musicStep = (this.musicStep + 1) % 64;
      }
    }, 80);
  }

  private connectToMusicBus(node: AudioNode, sendWet = 1.0): void {
    if (!this.musicDryGain || !this.musicReverb) return;
    node.connect(this.musicDryGain);
    if (sendWet > 0.02) {
      node.connect(this.musicReverb);
    }
  }

  private scheduleChoirVoice(
    freq: number,
    startTime: number,
    dur: number,
    vol: number,
    vowel: 'ah' | 'oh' | 'oo' = 'ah'
  ): void {
    if (!this.ctx || !this.musicDryGain) return;
    // Formant peaks approximate real Latin mixed choir vowels
    const formants =
      vowel === 'ah'
        ? [
            { f: 710, q: 4.2, g: 1.0 },
            { f: 1180, q: 5.5, g: 0.65 },
            { f: 2550, q: 7.0, g: 0.28 },
          ]
        : vowel === 'oh'
        ? [
            { f: 460, q: 4.5, g: 1.0 },
            { f: 840, q: 5.5, g: 0.6 },
            { f: 2400, q: 7.0, g: 0.22 },
          ]
        : [
            { f: 320, q: 4.5, g: 1.0 },
            { f: 680, q: 6.0, g: 0.5 },
            { f: 2250, q: 7.5, g: 0.16 },
          ];

    const mix = this.ctx.createGain();
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0005, startTime);
    env.gain.linearRampToValueAtTime(vol, startTime + Math.min(0.24, dur * 0.28));
    env.gain.setValueAtTime(vol * 0.92, startTime + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0005, startTime + dur + 0.18);

    // Subtle ensemble pitch chorus (3 detuned vocalists)
    const detunes = [-11, 0, 11];
    detunes.forEach((cents) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime(cents, startTime);
      const oGain = this.ctx.createGain();
      oGain.gain.value = 0.28;
      osc.connect(oGain);
      oGain.connect(mix);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.22);
    });

    // Gentle vibrato shimmer on longer choir phrases
    if (dur > 0.55) {
      const vib = this.ctx.createOscillator();
      vib.type = 'sine';
      vib.frequency.value = 5.1;
      const vGain = this.ctx.createGain();
      vGain.gain.value = 0.08 * vol;
      vib.connect(vGain);
      vGain.connect(env.gain);
      vib.start(startTime);
      vib.stop(startTime + dur + 0.22);
    }

    formants.forEach((fm) => {
      if (!this.ctx) return;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(fm.f, startTime);
      bp.Q.value = fm.q;
      const fg = this.ctx.createGain();
      fg.gain.value = fm.g;
      mix.connect(bp);
      bp.connect(fg);
      fg.connect(env);
    });

    this.connectToMusicBus(env, 1.0);
  }

  private scheduleBrassHorn(
    freq: number,
    startTime: number,
    dur: number,
    vol: number,
    bright = false
  ): void {
    if (!this.ctx || !this.musicDryGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = bright ? 2.4 : 1.6;
    filter.frequency.setValueAtTime(220, startTime);
    filter.frequency.exponentialRampToValueAtTime(bright ? 2600 : 1450, startTime + Math.min(0.14, dur * 0.25));
    filter.frequency.exponentialRampToValueAtTime(bright ? 950 : 520, startTime + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0005, startTime);
    env.gain.linearRampToValueAtTime(vol, startTime + Math.min(0.08, dur * 0.16));
    env.gain.setValueAtTime(vol * 0.85, startTime + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0005, startTime + dur + 0.08);

    const detunes = bright ? [-8, 0, 8] : [-6, 6];
    detunes.forEach((cents) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime(cents, startTime);
      osc.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.12);
    });

    filter.connect(env);
    this.connectToMusicBus(env, 1.0);
  }

  private scheduleStringOstinato(freq: number, startTime: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicDryGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(Math.min(1800, freq * 3.4), startTime);
    filter.Q.value = 1.4;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0005, startTime);
    env.gain.linearRampToValueAtTime(vol, startTime + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0005, startTime + dur);

    [-6, 6].forEach((cents) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.setValueAtTime(cents, startTime);
      osc.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.03);
    });

    filter.connect(env);
    this.connectToMusicBus(env, 0.7);
  }

  private schedulePipeOrgan(freq: number, startTime: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicDryGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 980;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0005, startTime);
    env.gain.linearRampToValueAtTime(vol, startTime + 0.09);
    env.gain.setValueAtTime(vol * 0.9, startTime + dur * 0.8);
    env.gain.exponentialRampToValueAtTime(0.0005, startTime + dur + 0.14);

    // Organ drawbar stops: 16' sub, 8' principal, 4' octave, 2⅔' twelfth
    const stops: Array<[number, number, OscillatorType]> = [
      [0.5, 0.38, 'triangle'],
      [1.0, 0.44, 'sawtooth'],
      [2.0, 0.24, 'triangle'],
      [3.0, 0.1, 'sine'],
    ];
    stops.forEach(([ratio, gainVal, type]) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * ratio, startTime);
      const sg = this.ctx.createGain();
      sg.gain.value = gainVal;
      osc.connect(sg);
      sg.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.18);
    });

    filter.connect(env);
    this.connectToMusicBus(env, 1.0);
  }

  private scheduleCathedralBell(freq: number, startTime: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicDryGain) return;
    // Tubular church bell inharmonic partials
    const partials: Array<[number, number, number]> = [
      [1.0, 0.45, 1.0],
      [2.0, 0.28, 0.72],
      [2.42, 0.18, 0.56],
      [3.0, 0.14, 0.42],
      [4.2, 0.09, 0.28],
    ];
    partials.forEach(([ratio, amp, decayMult]) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, startTime);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0005, startTime);
      env.gain.linearRampToValueAtTime(vol * amp, startTime + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0004, startTime + dur * decayMult);
      osc.connect(env);
      this.connectToMusicBus(env, 1.0);
      osc.start(startTime);
      osc.stop(startTime + dur * decayMult + 0.05);
    });
  }

  private scheduleTimpani(freq: number, startTime: number, accent: boolean, vol = 0.42): void {
    if (!this.ctx || !this.musicDryGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * (accent ? 1.55 : 1.32), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq), startTime + 0.18);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(accent ? vol : vol * 0.62, startTime);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + (accent ? 0.48 : 0.28));

    osc.connect(env);
    this.connectToMusicBus(env, 0.85);
    osc.start(startTime);
    osc.stop(startTime + 0.5);

    // Mallet skin thwack transient
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = accent ? 480 : 340;
      lp.Q.value = 1.2;
      const nEnv = this.ctx.createGain();
      nEnv.gain.setValueAtTime(accent ? vol * 0.34 : vol * 0.18, startTime);
      nEnv.gain.exponentialRampToValueAtTime(0.001, startTime + 0.085);
      src.connect(lp);
      lp.connect(nEnv);
      this.connectToMusicBus(nEnv, 0.7);
      src.start(startTime);
      src.stop(startTime + 0.1);
    }
  }

  private scheduleCymbalCrash(startTime: number, dur: number, vol: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.musicDryGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(4200, startTime);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(7600, startTime);
    bp.Q.value = 0.65;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0005, startTime);
    env.gain.linearRampToValueAtTime(vol, startTime + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0004, startTime + dur);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(env);
    this.connectToMusicBus(env, 1.0);
    src.start(startTime);
    src.stop(startTime + dur + 0.05);
  }

  private scheduleMusicStep(step: number, t: number): void {
    // Original Dark Souls III-inspired D harmonic minor cathedral progression (8 bars × 8 steps):
    // Bar 0: Dm | Bar 1: Bb | Bar 2: Gm | Bar 3: A (V) | Bar 4: Dm | Bar 5: C | Bar 6: Bb | Bar 7: A7
    const bar = Math.floor(step / 8);
    const sub = step % 8;

    const barRoots = [73.42, 58.27, 49.0, 55.0, 73.42, 65.41, 58.27, 55.0]; // D2, Bb1, G1, A1, D2, C2, Bb1, A1
    const thirdRatios = [1.189, 1.26, 1.189, 1.26, 1.189, 1.26, 1.26, 1.26]; // m3, M3, m3, M3, m3, M3, M3, M3
    const fifthRatio = 1.498;
    const root = barRoots[bar];
    const third = thirdRatios[bar];

    // Soaring tragic-heroic soprano choir melody (note frequencies per bar)
    const choirMelody = [
      293.66, // D4
      349.23, // F4
      392.0,  // G4
      440.0,  // A4
      466.16, // Bb4
      440.0,  // A4
      349.23, // F4
      329.63, // E4 -> pulls dramatically back to D4!
    ];
    const upperHarmony = [
      440.0,  // A4
      466.16, // Bb4
      466.16, // Bb4
      554.37, // C#5 (harmonic minor tension!)
      587.33, // D5
      523.25, // C5
      466.16, // Bb4
      440.0,  // A4
    ];

    if (this.musicMode === 'menu') {
      // Solemn Firelink-like pipe organ & distant angelic/gothic choir
      if (sub === 0) {
        this.schedulePipeOrgan(root * 2, t, 3.25, 0.2);
        this.scheduleChoirVoice(root * 4, t, 3.1, 0.14, bar % 2 === 0 ? 'oo' : 'oh');
        this.scheduleChoirVoice(root * 4 * third, t, 2.9, 0.09, 'oo');
        if (bar === 0 || bar === 4) {
          this.scheduleCathedralBell(293.66, t, 3.4, 0.22);
        }
      }
      if (sub === 4 && (bar === 3 || bar === 7)) {
        this.scheduleCathedralBell(220.0, t, 2.8, 0.16);
      }
      // Sparse high mournful harp/organ arpeggio
      const menuArp = [4, 4 * third, 4 * fifthRatio, 8, 4 * fifthRatio, 4 * third];
      if (sub % 2 === 0 && sub < 6) {
        this.scheduleStringOstinato(root * menuArp[sub / 2], t, 0.9, 0.075);
      }
      return;
    }

    if (this.musicMode === 'exploring') {
      // Brooding fog-gate approach: low organ pedal, distant choir swell, stalking timpani
      if (sub === 0) {
        this.schedulePipeOrgan(root, t, 2.4, 0.24);
        this.scheduleTimpani(root, t, true, 0.34);
        if (bar % 2 === 0) {
          this.scheduleChoirVoice(choirMelody[bar] * 0.5, t, 2.35, 0.15, 'oh');
          this.scheduleChoirVoice(choirMelody[bar], t, 2.2, 0.09, 'oo');
        }
        if (bar === 0 || bar === 4) {
          this.scheduleCathedralBell(root * 4, t, 2.8, 0.16);
        }
      } else if (sub === 4) {
        this.scheduleTimpani(root * 1.12, t, false, 0.24);
      }
      const stalkNotes = [2, 2 * third, 2 * fifthRatio, 2 * third, 3, 2 * fifthRatio, 2 * third, 2];
      if (sub === 0 || sub === 3 || sub === 5 || sub === 7) {
        this.scheduleStringOstinato(root * stalkNotes[sub], t, 0.42, 0.11);
      }
      return;
    }

    // Epic Dark Souls 3 Boss Theme (Stage I & Phase II / Dismounted Rider)
    const isP2 = this.musicMode === 'boss_phase2';
    const stepDur = isP2 ? 0.165 : 0.195;
    const barDur = stepDur * 8;

    // 1. Towering Gothic Brass & Pipe Organ Foundation on Bar Downbeats
    if (sub === 0) {
      this.scheduleBrassHorn(root, t, barDur * 0.92, isP2 ? 0.3 : 0.24, isP2);
      this.scheduleBrassHorn(root * fifthRatio, t, barDur * 0.85, isP2 ? 0.2 : 0.15, isP2);
      this.schedulePipeOrgan(root, t, barDur * 0.95, 0.2);

      // Massive Mixed Gothic Choir singing the tragic-epic theme
      const vowel: 'ah' | 'oh' = bar === 3 || bar === 4 || bar === 7 ? 'ah' : 'oh';
      this.scheduleChoirVoice(choirMelody[bar], t, barDur * 0.95, isP2 ? 0.24 : 0.19, vowel);
      this.scheduleChoirVoice(choirMelody[bar] * 0.5, t, barDur * 0.95, 0.16, 'oh');
      if (isP2 || bar >= 4) {
        this.scheduleChoirVoice(upperHarmony[bar], t, barDur * 0.92, isP2 ? 0.19 : 0.12, 'ah');
      }

      // Dramatic Climax Cymbal Crash & Cathedral Bell Tolls
      if (bar === 0 || bar === 4 || (isP2 && (bar === 2 || bar === 6))) {
        this.scheduleCymbalCrash(t, 2.2, isP2 ? 0.22 : 0.15);
        this.scheduleCathedralBell(choirMelody[bar], t, 2.5, isP2 ? 0.24 : 0.16);
      }
    }

    // 2. Heroic Brass Fanfare Punch on mid-bar beat 4 (DS3 brass call-and-response!)
    if (sub === 4) {
      this.scheduleBrassHorn(root * 2 * (bar === 3 || bar === 7 ? third : 1.0), t, stepDur * 3.2, isP2 ? 0.22 : 0.16, true);
      if (isP2) {
        this.scheduleChoirVoice(upperHarmony[bar], t, stepDur * 3.8, 0.16, 'ah');
      }
    }

    // 3. Driving Orchestral String Spiccato Ostinato (galloping Soulsborne boss urgency)
    const stringMotif = [2, 2, 2 * third, 2 * fifthRatio, 2 * third, 2 * fifthRatio, 4, 2 * fifthRatio];
    const stringFreq = root * stringMotif[sub];
    this.scheduleStringOstinato(stringFreq, t, stepDur * 0.85, isP2 ? 0.15 : 0.12);
    if (isP2 && (sub === 6 || sub === 7)) {
      this.scheduleStringOstinato(stringFreq * 1.5, t + stepDur * 0.5, stepDur * 0.45, 0.1);
    }

    // 4. Thunderous Timpani & War Drums (syncopated epic battle march)
    if (sub === 0) {
      this.scheduleTimpani(root, t, true, isP2 ? 0.48 : 0.4);
    } else if (sub === 3) {
      this.scheduleTimpani(root * 1.19, t, false, isP2 ? 0.34 : 0.26);
    } else if (sub === 4) {
      this.scheduleTimpani(root, t, true, isP2 ? 0.42 : 0.35);
    } else if (sub === 6 || (isP2 && sub === 7)) {
      this.scheduleTimpani(root * 1.5, t, sub === 6 && isP2, isP2 ? 0.32 : 0.22);
    }
  }

  public playSwing(heavy = false): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 420 : 780, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 140 : 240, now + (heavy ? 0.28 : 0.16));
    filter.Q.value = 2.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(heavy ? 0.24 : 0.16, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.3 : 0.18));

    src.connect(filter);
    filter.connect(gain);
    const out = this.getSfxOutput();
    if (out) gain.connect(out);
    src.start(now);
    src.stop(now + 0.32);
  }

  public playHit(heavy = false): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Low body impact
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 135 : 170, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.22 : 0.13));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.34 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.24 : 0.14));

    osc.connect(gain);
    const out = this.getSfxOutput();
    if (out) gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.25);

    // Metallic bite
    const clang = this.ctx.createOscillator();
    clang.type = 'sine';
    clang.frequency.setValueAtTime(heavy ? 920 : 1280, now);
    clang.frequency.exponentialRampToValueAtTime(410, now + 0.11);
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.11, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    clang.connect(cGain);
    if (out) cGain.connect(out);
    clang.start(now);
    clang.stop(now + 0.13);
  }

  public playParry(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Resonant steel-on-steel harmonic ring
    const freqs = [1180, 1740, 2630];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.55);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);

      osc.connect(gain);
      const out = this.getSfxOutput();
      if (out) gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.6);
    });
  }

  public playBlock(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 950;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    const out = this.getSfxOutput();
    if (out) gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playBossDash(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Air-cutting surge
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(1150, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.42);
    filter.Q.value = 2.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    src.connect(filter);
    filter.connect(gain);
    const out = this.getSfxOutput();
    if (out) gain.connect(out);
    src.start(now);
    src.stop(now + 0.46);

    // Sub-bass thrust
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(40, now + 0.35);
    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.26, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(sGain);
    if (out) sGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.38);
  }

  public playBossSlam(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 0.45);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    osc.connect(filter);
    filter.connect(gain);
    const out = this.getSfxOutput();
    if (out) gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playDodge(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.19);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.22);
  }

  public playHeal(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.1, now + i * 0.06 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.38);
    });
  }

  public playStagger(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.45);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    const out = this.getSfxOutput();
    if (out) gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playFootstep(heavy = false): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = heavy ? 320 : 480;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.09 : 0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.09);

    // Subtle chainmail / armor clink
    const clink = this.ctx.createOscillator();
    clink.type = 'triangle';
    clink.frequency.setValueAtTime(heavy ? 760 : 1080, now);
    clink.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.022, now);
    cGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.05);
    clink.connect(cGain);
    cGain.connect(this.ctx.destination);
    clink.start(now);
    clink.stop(now + 0.055);
  }

  public playEquip(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.06);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playBuff(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.045 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.28);
    });
  }

  public playBowShoot(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Bowstring twang
    const twang = this.ctx.createOscillator();
    twang.type = 'triangle';
    twang.frequency.setValueAtTime(340, now);
    twang.frequency.exponentialRampToValueAtTime(115, now + 0.16);
    const tGain = this.ctx.createGain();
    tGain.gain.setValueAtTime(0.22, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    twang.connect(tGain);
    tGain.connect(this.ctx.destination);
    twang.start(now);
    twang.stop(now + 0.19);

    // Arrow flight whistle
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, now);
      filter.frequency.exponentialRampToValueAtTime(720, now + 0.14);
      filter.Q.value = 3.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.16);
    }
  }

  public playMinigunShot(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Punchy mechanical breech thump
    const thump = this.ctx.createOscillator();
    thump.type = 'sawtooth';
    thump.frequency.setValueAtTime(195 + Math.random() * 25, now);
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.065);

    const lowFilter = this.ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.value = 680;

    const tGain = this.ctx.createGain();
    tGain.gain.setValueAtTime(0.18, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    thump.connect(lowFilter);
    lowFilter.connect(tGain);
    const out = this.getSfxOutput();
    if (out) tGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.08);

    // Sharp muzzle crack
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.055);
      bp.Q.value = 1.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.16, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      src.connect(bp);
      bp.connect(nGain);
      if (out) nGain.connect(out);
      src.start(now);
      src.stop(now + 0.065);
    }
  }

  public playBonfireLevelUp(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [293.66, 440, 587.33, 880].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.055 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.055 + 0.65);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.68);
    });
  }

  public playFogTraverse(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(160, now);
      filter.frequency.exponentialRampToValueAtTime(760, now + 0.42);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.85);
      filter.Q.value = 1.8;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      src.connect(filter);
      filter.connect(gain);
      const out = this.getSfxOutput();
      if (out) gain.connect(out);
      src.start(now);
      src.stop(now + 0.92);
    }

    const chord = [110, 164.81, 220];
    const out = this.getSfxOutput();
    chord.forEach((f) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);
      osc.connect(gain);
      if (out) gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.98);
    });
  }

  public playTrailerBell(freq = 146.83): void {
    if (this.muted || !this.ctx) return;
    this.scheduleCathedralBell(freq, this.ctx.currentTime, 3.8, 0.34);
  }

  public playDragonRoar(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Deep chest growl
    const growl = this.ctx.createOscillator();
    growl.type = 'sawtooth';
    growl.frequency.setValueAtTime(118, now);
    growl.frequency.exponentialRampToValueAtTime(48, now + 0.72);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.72);
    const gGain = this.ctx.createGain();
    gGain.gain.setValueAtTime(0.001, now);
    gGain.gain.linearRampToValueAtTime(0.32, now + 0.08);
    gGain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    growl.connect(lp);
    lp.connect(gGain);
    const out = this.getSfxOutput();
    if (out) gGain.connect(out);
    growl.start(now);
    growl.stop(now + 0.8);

    // Snarl air-roar
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(640, now);
      bp.frequency.exponentialRampToValueAtTime(240, now + 0.68);
      bp.Q.value = 1.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.24, now + 0.1);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      src.connect(bp);
      bp.connect(nGain);
      if (out) nGain.connect(out);
      src.start(now);
      src.stop(now + 0.75);
    }
  }

  public playFireBreath(durationSec = 2.0): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOutput();
    if (!out) return;

    // Blazing roaring jet of flame (bandpass-swept noise)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.linearRampToValueAtTime(2200, now + 0.25);
    lp.frequency.exponentialRampToValueAtTime(480, now + durationSec);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.linearRampToValueAtTime(860, now + 0.35);
    bp.frequency.exponentialRampToValueAtTime(260, now + durationSec);
    bp.Q.value = 0.75;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.16);
    gain.gain.setValueAtTime(0.28, now + Math.max(0.25, durationSec - 0.35));
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec + 0.08);

    src.connect(lp);
    lp.connect(bp);
    bp.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + durationSec + 0.1);

    // Deep furnace rumble underneath
    const sub = this.ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(64, now);
    sub.frequency.linearRampToValueAtTime(52, now + durationSec);
    const subFilter = this.ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 180;
    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.16, now + 0.2);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec + 0.05);
    sub.connect(subFilter);
    subFilter.connect(sGain);
    sGain.connect(out);
    sub.start(now);
    sub.stop(now + durationSec + 0.08);
  }

  public playSantaSleighBell(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOutput();
    if (!out) return;
    // Sparkling winter sleighbell triad
    const notes = [1046.5, 1318.51, 1567.98, 2093.0];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0005, now + idx * 0.045);
      env.gain.linearRampToValueAtTime(0.11 / (idx * 0.25 + 1), now + idx * 0.045 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.045 + 0.42);
      osc.connect(env);
      env.connect(out);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.45);
    });
  }

  public playZombieGroan(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOutput();
    if (!out) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.52);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.92);

    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(64, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.92);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(240, now);
    bp.frequency.linearRampToValueAtTime(145, now + 0.85);
    bp.Q.value = 3.2;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.14);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.96);

    osc.connect(bp);
    sub.connect(bp);
    bp.connect(env);
    env.connect(out);
    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.98);
    sub.stop(now + 0.98);
  }

  public playThunderCrack(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOutput();
    if (!out) return;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + 0.65);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.32, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      src.connect(lp);
      lp.connect(env);
      env.connect(out);
      src.start(now);
      src.stop(now + 0.74);
    }
    const boom = this.ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(125, now);
    boom.frequency.exponentialRampToValueAtTime(34, now + 0.45);
    const bEnv = this.ctx.createGain();
    bEnv.gain.setValueAtTime(0.26, now);
    bEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    boom.connect(bEnv);
    bEnv.connect(out);
    boom.start(now);
    boom.stop(now + 0.5);
  }

  public playSoulChime(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOutput();
    if (!out) return;
    [329.63, 493.88, 659.25].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.7);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0008, now + idx * 0.06);
      env.gain.linearRampToValueAtTime(0.09, now + idx * 0.06 + 0.05);
      env.gain.exponentialRampToValueAtTime(0.0005, now + 0.78);
      osc.connect(env);
      env.connect(out);
      osc.start(now + idx * 0.06);
      osc.stop(now + 0.8);
    });
  }

  public dispose(): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    if (this.windNode) {
      try {
        this.windNode.stop();
        this.windNode.disconnect();
      } catch {
        // already stopped
      }
      this.windNode = null;
    }
    const musicNodes = [
      this.windGain,
      this.musicDryGain,
      this.musicWetGain,
      this.musicReverb,
      this.musicCompressor,
      this.musicGain,
      this.sfxGain,
      this.recordDest,
    ];
    musicNodes.forEach((node) => {
      if (node) {
        try {
          node.disconnect();
        } catch {
          // already disconnected
        }
      }
    });
    this.windGain = null;
    this.musicDryGain = null;
    this.musicWetGain = null;
    this.musicReverb = null;
    this.musicCompressor = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.recordDest = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const combatAudio = new CombatAudioEngine();

