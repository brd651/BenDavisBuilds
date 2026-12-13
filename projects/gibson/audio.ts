import type { Effect, Mode, Options, State } from "./model.ts";

interface Cue {
  at: number;
  speaker: string;
  text: string;
}
const dialogue: Cue[][] = [
  [
    {
      at: 0,
      speaker: "Nia",
      text: "Exchange floor, 02:14. Fifteen sections are steady. Cooling loop is holding.",
    },
    {
      at: 9,
      speaker: "Finch",
      text: "Directory glass is bright enough to read from the north aisle. I have the night watch.",
    },
    {
      at: 20,
      speaker: "Nia",
      text: "All right. Call out anything that moves outside its schedule.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Echo",
      text: "Carrier at the outer line. That is more than one handset negotiating.",
    },
    {
      at: 9,
      speaker: "Fathom",
      text: "Several remote sessions are arriving close together. They are not on our maintenance list.",
    },
    {
      at: 20,
      speaker: "Nia",
      text: "Keep the file paths read only until we know what they are looking for.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Finch",
      text: "The operator display just drew a smile over the sign in prompt.",
    },
    {
      at: 9,
      speaker: "Static",
      text: "A second terminal is printing messages. The affected aisle is still small.",
    },
    {
      at: 20,
      speaker: "Nia",
      text: "Record the time and section. Do not let a joke distract us from the access logs.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Echo",
      text: "There’s a little blue machine on my screen. It wants a cookie.",
    },
    {
      at: 9,
      speaker: "Finch",
      text: "Memory allocation is climbing. The image has reached three operator stations.",
    },
    {
      at: 20,
      speaker: "Nia",
      text: "The prompt may quiet the display. We still need to stop the process consuming memory.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Fathom",
      text: "Sign in index and overlay map are returning damaged entries.",
    },
    {
      at: 9,
      speaker: "Nia",
      text: "Keep one known good authentication path available for recovery.",
    },
    {
      at: 20,
      speaker: "Echo",
      text: "The failed entries are spreading into the adjacent directory view.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Finch",
      text: "Administration has a process copying itself into nearby listings.",
    },
    {
      at: 9,
      speaker: "Static",
      text: "That was one rabbit a minute ago. Now I can barely see the index.",
    },
    {
      at: 20,
      speaker: "Nia",
      text: "Contain the section first. We will compare the clean index before we restore it.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Echo",
      text: "Flu Shot is moving down the directory lanes.",
    },
    {
      at: 9,
      speaker: "Fathom",
      text: "Two sections are recovering. The administration queue is still rebuilding copies.",
    },
    {
      at: 20,
      speaker: "Nia",
      text: "Keep it focused. A broad cleanup now could erase evidence we still need.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Static",
      text: "The system is tracing the remote sessions.",
    },
    {
      at: 9,
      speaker: "Echo",
      text: "Some connections have dropped. The display cannot tell us who is behind a line by itself.",
    },
    {
      at: 20,
      speaker: "Nia",
      text: "Preserve the session record. Do not mistake a route for proof of identity.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Fathom",
      text: "New peers are lighting up the outer sections.",
    },
    {
      at: 9,
      speaker: "Finch",
      text: "Osaka, London, Sydney... Every line is lit. The tanker just sent a ballast alarm.",
    },
    {
      at: 20,
      speaker: "Nia",
      text: "Security wants the ledger erased. Get me a copy before they close the link.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Switch",
      text: "The worm is in the ledger. Somebody moved money and buried the orders in a waste folder.",
    },
    {
      at: 9,
      speaker: "Switch",
      text: "They traced this connection. I am dropping away before the path closes.",
    },
    {
      at: 20,
      speaker: "Finch",
      text: "I have the path and the partial record. Keep the relay open. I can finish the transfer.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Fathom",
      text: "The central processor is losing agreement with its section clocks.",
    },
    {
      at: 9,
      speaker: "Nia",
      text: "We can isolate the command core, but recovery commands will stop with it.",
    },
    {
      at: 20,
      speaker: "Echo",
      text: "The tanker model has returned to its local safety state. That control path is holding.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Static",
      text: "Core integrity is dropping. The outer sections are going dark in sequence.",
    },
    {
      at: 9,
      speaker: "Nia",
      text: "The evidence record is preserved. Keep the industrial controls independent.",
    },
    {
      at: 20,
      speaker: "Finch",
      text: "Last relay confirmed. I am closing the transfer.",
    },
  ],
  [
    {
      at: 0,
      speaker: "Nia",
      text: "The exchange is quiet. The incident record is ready for review.",
    },
    {
      at: 9,
      speaker: "Echo",
      text: "We have a recovery point and a list of sections that need verification.",
    },
    {
      at: 20,
      speaker: "Nia",
      text: "Review the decisions first. Then choose whether to walk the floor or run the incident again.",
    },
  ],
];

const educational = [
  "This opening is fictional. Real system health comes from measurements and logs, not a glowing room display.",
  "A modem handshake establishes a connection. A connection sound alone does not identify who is calling.",
  "Screen vandalism can be disruptive, but visible pranks do not establish access to sensitive information.",
  "A historical Multics prank repeatedly requested a cookie. Here the blue mechanical visitor also consumes simulated memory. Real systems can limit the resources each job can use.",
  "Authentication and overlay failures can prevent legitimate users from reaching a system. Availability matters alongside confidentiality.",
  "Computer folklore used “rabbit” for rapidly self-replicating jobs that could exhaust shared resources. This scene changes only bounded local simulation values.",
  "Containment limits spread while recovery restores trusted service. Antivirus labels in a story do not describe a universal fix.",
  "Tracing can help correlate sessions, but attribution requires evidence and careful handling. Network paths can be misleading.",
  "Distributed activity complicates incident response. Shared monitoring and clear ownership help teams coordinate.",
  "A worm can spread independently. A virus attaches to other code. The hidden file in this story is a local record. It cannot execute.",
  "The kernel is the privileged core of an operating system. A real system protects it with layered controls and recovery plans.",
  "A safe simulation never controls real industrial equipment. Critical operational technology needs independent safeguards and tested procedures.",
  "A useful after-action review records timeline, impact, decisions and recovery gaps without confusing a simulation with a real incident.",
];
const speakerPitch: Record<string, number> = {
  Nia: 1.02,
  Echo: 1.12,
  Fathom: 0.88,
  Finch: 1.2,
  Static: 0.98,
  Switch: 1.06,
};

export function caption(s: State): string {
  const stage = Math.max(0, Math.min(dialogue.length - 1, Math.floor(s.phase)));
  const cue =
    [...dialogue[stage]].reverse().find((line) => s.elapsed >= line.at) ??
    dialogue[stage][0];
  if (stage === 9 && s.relay && s.elapsed >= 17)
    return "Finch: I have the path and the partial record. Keep the relay open. I can finish the transfer.";
  if (stage === 12 && s.outcome && s.elapsed >= 16)
    return `Nia: Review the decisions first. ${s.outcome}`;
  return `${cue.speaker}: ${cue.text}`;
}
export const notes = educational;

const semitones = [0, 3, 7, 10, 7, 5, 3, 5, 0, 3, 7, 12, 10, 7, 5, 3];
const roots = [
  55, 55, 65.41, 65.41, 73.42, 73.42, 65.41, 73.42, 82.41, 73.42, 55, 49, 55,
];
const speeds = [72, 78, 98, 112, 116, 120, 112, 122, 132, 128, 116, 88, 0];
const validEffects: Effect[] = [
  "incoming",
  "pirate",
  "cookie",
  "zero",
  "rabbit",
  "flu",
  "trace",
  "gpi",
  "fsi",
  "corrupt",
  "kernel",
  "shutdown",
  "antivirus",
  "isolate",
  "recover",
  "congestion",
  "saturation",
];

export class Sound {
  private ctx?: AudioContext;
  private master?: GainNode;
  private musicBus?: GainNode;
  private effectsBus?: GainNode;
  private fanGain?: GainNode;
  private fanFilter?: BiquadFilterNode;
  private musicTimer?: number;
  private s?: State;
  private opts?: Options;
  private paused = true;
  private playbackSpeed = 1;
  private wasPaused = true;
  private beat = 0;
  private nextStepAt = 0;
  private phase = -1;
  private lastMode?: Mode;
  private lastDialogue = "";
  private lastEffectKey = "";
  private disposed = false;
  private endingSilence = false;

  start(): void {
    if (this.disposed) return;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ??
        (window as typeof window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return;
      const c = (this.ctx = new Ctx());
      const master = (this.master = c.createGain());
      const music = (this.musicBus = c.createGain());
      const effects = (this.effectsBus = c.createGain());
      music.connect(master);
      effects.connect(master);
      master.connect(c.destination);
      this.startRoomTone();
      this.musicTimer = window.setInterval(() => this.sequence(), 30);
    }
    if (this.ctx.state !== "running") void this.ctx.resume();
  }

  update(s: State, o: Options, paused: boolean, speed: number): void {
    if (this.s !== s) {
      this.lastEffectKey = "";
      this.lastDialogue = "";
      this.phase = -1;
      this.cancelSpeech();
    }
    this.s = s;
    this.opts = o;
    this.paused = paused;
    this.playbackSpeed = Math.min(2, Math.max(0.5, speed || 1));
    if (!this.ctx) return;
    const c = this.ctx,
      now = c.currentTime;
    const collapsed = s.phase === 12 || (s.phase === 11 && s.elapsed >= 25);
    if (paused || collapsed) {
      this.master!.gain.setTargetAtTime(
        paused ? Math.max(0, o.master) * 0.72 : 0,
        now,
        0.06,
      );
    } else {
      this.master!.gain.setTargetAtTime(
        Math.max(0, o.master) * 0.72,
        now,
        0.12,
      );
    }
    if (paused || collapsed || o.master <= 0 || o.dialogue <= 0)
      this.cancelSpeech();
    const quiet = paused || collapsed;
    this.musicBus!.gain.setTargetAtTime(
      quiet ? 0 : Math.max(0, o.music) * 0.26,
      now,
      0.15,
    );
    this.effectsBus!.gain.setTargetAtTime(
      quiet ? 0 : Math.max(0, o.effects) * 0.6,
      now,
      0.05,
    );
    this.fanGain!.gain.setTargetAtTime(
      quiet ? 0 : 0.023 + s.cpu * 0.00028,
      now,
      0.6,
    );
    this.fanFilter!.frequency.setTargetAtTime(260, now, 0.5);

    if (this.wasPaused && !paused) this.nextStepAt = now + 0.04;
    if (!quiet && s.mode !== "explore") {
      if (s.phase !== this.phase || s.mode !== this.lastMode) {
        this.phase = s.phase;
        this.lastMode = s.mode;
        this.lastDialogue = "";
        this.beat = 0;
        this.transition(s.phase);
      }
      this.updateDialogue(s, o);
    } else if (s.mode === "explore") {
      if (this.lastMode !== "explore") this.cancelSpeech();
      this.lastMode = s.mode;
      this.phase = s.phase;
      this.lastDialogue = "";
      if (!quiet) this.updateDemoSound(s);
    } else if (
      quiet &&
      s.phase === 11 &&
      s.elapsed >= 25 &&
      !this.endingSilence
    ) {
      this.endingSilence = true;
    }
    if (!collapsed) this.endingSilence = false;
    this.wasPaused = paused;
  }

  click(): void {
    if (
      !this.ctx ||
      this.ctx.state !== "running" ||
      !this.opts ||
      this.paused ||
      this.s?.phase === 12
    )
      return;
    const c = this.ctx,
      t = c.currentTime + 0.01;
    this.tone(620, 0.035, 0.05, "square", t, this.effectsBus, 1550, 0.08);
    this.tone(
      940,
      0.045,
      0.025,
      "sine",
      t + 0.024,
      this.effectsBus,
      720,
      -0.08,
    );
  }

  private updateDialogue(s: State, o: Options): void {
    const stage = Math.max(
      0,
      Math.min(dialogue.length - 1, Math.floor(s.phase)),
    );
    const cueIndex = [...dialogue[stage]]
      .map((line) => line.at)
      .reduce((found, at, index) => (s.elapsed >= at ? index : found), -1);
    if (cueIndex < 0) return;
    const cue = dialogue[stage][cueIndex],
      key = `${stage}:${cueIndex}`;
    if (key === this.lastDialogue) return;
    this.lastDialogue = key;
    if (s.mode === "explore" || o.dialogue <= 0 || o.master <= 0) return;
    this.speak(cue, o);
  }

  private updateDemoSound(s: State): void {
    const marks = s.sections
      .map((section, i) => `${i}:${section.effect}:${section.since}`)
      .join("|");
    if (!this.lastEffectKey) {
      this.lastEffectKey = marks;
      return;
    }
    if (marks === this.lastEffectKey) return;
    const old = this.lastEffectKey.split("|");
    this.lastEffectKey = marks;
    for (let i = 0; i < s.sections.length; i++) {
      const mark = `${i}:${s.sections[i].effect}:${s.sections[i].since}`;
      if (!old.includes(mark) && s.sections[i].effect !== "normal") {
        this.effectCue(s.sections[i].effect, i);
        break;
      }
    }
  }

  private sequence(): void {
    const s = this.s,
      o = this.opts,
      c = this.ctx;
    if (
      !s ||
      !o ||
      !c ||
      this.paused ||
      c.state !== "running" ||
      o.music <= 0.001 ||
      s.phase === 12 ||
      (s.phase === 11 && s.elapsed >= 25)
    )
      return;
    const phase = Math.max(0, Math.min(11, Math.floor(s.phase)));
    const bpm = Math.min(170, Math.max(0, speeds[phase]));
    const playback = this.playbackSpeed;
    const stepSeconds = 60 / Math.max(40, bpm * playback) / 4;
    const now = c.currentTime;
    if (this.nextStepAt === 0) this.nextStepAt = now + 0.04;
    if (now + 0.004 < this.nextStepAt) return;
    // Catch up by at most one step so a suspended tab never floods the audio queue.
    const t = now + 0.012;
    const step = this.beat++ % 16;
    const bar = Math.floor(this.beat / 16);
    const root = roots[phase];
    const offset =
      semitones[(step + (bar % 3 === 0 ? 0 : 2)) % semitones.length];
    if (step % 4 === 0) {
      const f = root * Math.pow(2, offset / 12);
      this.tone(
        f,
        phase < 2 ? 0.48 : 0.31,
        0.033 + phase * 0.002,
        phase < 2 ? "sine" : "sawtooth",
        t,
        this.musicBus,
        f * 0.997,
        -0.14,
      );
      this.tone(
        f * 2.005,
        0.52,
        0.011,
        "triangle",
        t + 0.026,
        this.musicBus,
        f * 2,
        0.14,
      );
    }
    if (phase >= 2 && (step === 4 || step === 12)) this.snare(t, phase);
    const kickPattern = phase >= 8 ? [0, 6, 8, 14] : phase >= 3 ? [0, 8] : [0];
    if (kickPattern.includes(step)) this.kick(t, phase);
    if (
      phase >= 1 &&
      step % 2 === 0 &&
      (step + bar) % (phase >= 8 ? 3 : 4) === 0
    )
      this.tick(t, phase);
    if (phase === 11 && step === 0) this.alarm(t, s.health);
    this.nextStepAt = now + stepSeconds;
  }

  private startRoomTone(): void {
    const c = this.ctx!;
    const low = c.createOscillator(),
      lowGain = c.createGain();
    low.type = "sine";
    low.frequency.value = 46.8;
    lowGain.gain.value = 0.028;
    low.connect(lowGain);
    lowGain.connect(this.musicBus!);
    low.start();
    const hum = c.createOscillator(),
      humGain = c.createGain();
    hum.type = "triangle";
    hum.frequency.value = 59.2;
    humGain.gain.value = 0.007;
    hum.connect(humGain);
    humGain.connect(this.musicBus!);
    hum.start();
    const length = c.sampleRate * 3,
      buffer = c.createBuffer(1, length, c.sampleRate),
      data = buffer.getChannelData(0);
    let v = 0;
    for (let i = 0; i < length; i++) {
      v = v * 0.985 + (Math.random() * 2 - 1) * 0.015;
      data[i] = v;
    }
    const source = c.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = (this.fanFilter = c.createBiquadFilter());
    filter.type = "lowpass";
    filter.frequency.value = 260;
    const gain = (this.fanGain = c.createGain());
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus!);
    source.start();
  }

  private tone(
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType,
    when: number,
    bus?: AudioNode,
    endFreq?: number,
    pan = 0,
  ): void {
    if (
      !this.ctx ||
      !bus ||
      this.paused ||
      (this.opts?.effects === 0 && bus === this.effectsBus)
    )
      return;
    const c = this.ctx,
      osc = c.createOscillator(),
      gain = c.createGain(),
      filter = c.createBiquadFilter(),
      panner = c.createStereoPanner();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(18, freq), when);
    if (endFreq)
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(18, endFreq),
        when + duration,
      );
    filter.type = "lowpass";
    filter.frequency.value = type === "sawtooth" ? 1250 : 3000;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, volume),
      when + 0.012,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(bus);
    osc.start(when);
    osc.stop(when + duration + 0.03);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
  }

  private kick(t: number, phase: number): void {
    if (!this.ctx || !this.effectsBus || this.opts?.effects === 0) return;
    const c = this.ctx,
      osc = c.createOscillator(),
      gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(92 + phase * 2, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.18);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(phase > 7 ? 0.12 : 0.055, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain);
    gain.connect(this.effectsBus);
    osc.start(t);
    osc.stop(t + 0.22);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  private snare(t: number, phase: number): void {
    if (!this.ctx || !this.effectsBus || this.opts?.effects === 0) return;
    const c = this.ctx,
      n = Math.floor(c.sampleRate * 0.12),
      buffer = c.createBuffer(1, n, c.sampleRate),
      samples = buffer.getChannelData(0);
    for (let i = 0; i < n; i++)
      samples[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      gain = c.createGain(),
      pan = c.createStereoPanner();
    src.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = 1500 + phase * 48;
    filter.Q.value = 0.7;
    gain.gain.value = phase >= 8 ? 0.1 : 0.05;
    pan.pan.value = stepSwing(this.beat);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(this.effectsBus);
    src.start(t);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
      pan.disconnect();
    };
  }
  private tick(t: number, phase: number): void {
    if (!this.ctx || !this.effectsBus || this.opts?.effects === 0) return;
    const c = this.ctx,
      osc = c.createOscillator(),
      gain = c.createGain();
    osc.type = "square";
    osc.frequency.value = 2100 + ((this.beat * 113) % 900);
    gain.gain.value = phase > 8 ? 0.012 : 0.005;
    gain.gain.setTargetAtTime(0.0001, t + 0.009, 0.004);
    osc.connect(gain);
    gain.connect(this.effectsBus);
    osc.start(t);
    osc.stop(t + 0.04);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  private alarm(t: number, health: number): void {
    if (!this.ctx || !this.effectsBus || this.opts?.effects === 0) return;
    const f = health < 20 ? 590 : 440;
    this.tone(f, 0.18, 0.026, "sine", t, this.effectsBus, f * 0.94, 0.65);
  }

  private transition(phase: number): void {
    if (!this.ctx || !this.effectsBus || phase === 12) return;
    const t = this.ctx.currentTime + 0.04,
      f =
        phase === 0
          ? 220
          : phase === 6
            ? 196
            : phase === 11
              ? 330
              : phase >= 8
                ? 270
                : 210;
    this.tone(
      f,
      phase === 0 ? 0.8 : 0.36,
      0.035,
      phase >= 4 ? "sawtooth" : "sine",
      t,
      this.effectsBus,
      phase === 0 ? 110 : f * 0.55,
      -0.35,
    );
    this.tone(
      f * 1.49,
      0.42,
      0.021,
      "triangle",
      t + 0.055,
      this.effectsBus,
      f * 0.75,
      0.35,
    );
    if ([3, 5, 8, 10].includes(phase))
      this.effectCue(
        phase === 3
          ? "cookie"
          : phase === 5
            ? "rabbit"
            : phase === 8
              ? "gpi"
              : "kernel",
        7,
      );
    if (phase === 11) this.effectCue("shutdown", 7);
  }

  private effectCue(effect: Effect, section: number): void {
    if (
      !this.ctx ||
      !this.effectsBus ||
      this.paused ||
      this.s?.phase === 12 ||
      this.opts?.effects === 0 ||
      !validEffects.includes(effect)
    )
      return;
    const t = this.ctx.currentTime + 0.025,
      pan = Math.max(-0.8, Math.min(0.8, ((section % 5) - 2) * 0.22));
    const tone = (
      f: number,
      dur: number,
      vol: number,
      shape: OscillatorType,
      delay = 0,
      end?: number,
      side = pan,
    ) => this.tone(f, dur, vol, shape, t + delay, this.effectsBus, end, side);
    switch (effect) {
      case "cookie":
        tone(660, 0.24, 0.04, "triangle", 0, 540);
        tone(880, 0.2, 0.026, "sine", 0.24, 440, -pan);
        tone(740, 0.3, 0.02, "triangle", 0.5, 330);
        break;
      case "rabbit":
        for (let i = 0; i < 5; i++)
          tone(
            260 + i * 93,
            0.1,
            0.019,
            "square",
            i * 0.095,
            420 + i * 110,
            pan * (i % 2 ? -1 : 1),
          );
        break;
      case "zero":
        tone(730, 0.3, 0.038, "sawtooth", 0, 115);
        tone(410, 0.22, 0.025, "square", 0.13, 88, -pan);
        break;
      case "flu":
        tone(180, 0.42, 0.04, "sine", 0, 360, -pan);
        tone(270, 0.5, 0.03, "triangle", 0.14, 540);
        break;
      case "trace":
        for (let i = 0; i < 3; i++)
          tone(1900 + i * 250, 0.035, 0.02, "square", i * 0.085, 1300, pan);
        break;
      case "gpi":
      case "fsi":
        tone(effect === "gpi" ? 520 : 410, 0.2, 0.038, "sawtooth", 0, 125, pan);
        tone(960, 0.15, 0.025, "square", 0.18, 310, -pan);
        break;
      case "kernel":
        tone(66, 0.85, 0.055, "sine", 0, 32);
        tone(132, 0.55, 0.025, "triangle", 0.12, 66, -pan);
        break;
      case "shutdown":
        tone(440, 0.38, 0.035, "square", 0, 110, pan);
        tone(293, 0.6, 0.028, "sine", 0.28, 55, -pan);
        break;
      case "antivirus":
      case "recover":
        tone(310, 0.22, 0.026, "triangle", 0, 510, -pan);
        tone(510, 0.3, 0.02, "sine", 0.18, 700, pan);
        break;
      case "isolate":
        tone(880, 0.06, 0.034, "square", 0, 170);
        tone(440, 0.28, 0.024, "sine", 0.08, 110, pan);
        break;
      case "congestion":
      case "saturation":
        tone(300, 0.5, 0.04, "sawtooth", 0, 160);
        tone(520, 0.34, 0.025, "square", 0.1, 240, -pan);
        break;
      case "corrupt":
        tone(1130, 0.18, 0.028, "square", 0, 280);
        tone(680, 0.12, 0.018, "sawtooth", 0.19, 320, -pan);
        break;
      case "incoming":
        tone(400, 0.12, 0.03, "sine", 0, 720);
        tone(720, 0.19, 0.028, "triangle", 0.14, 610, -pan);
        break;
      case "pirate":
        tone(520, 0.18, 0.022, "square", 0, 390);
        tone(730, 0.14, 0.018, "square", 0.22, 550, -pan);
        break;
    }
  }

  private speak(cue: Cue, o: Options): void {
    if (
      !("speechSynthesis" in window) ||
      !this.ctx ||
      this.paused ||
      o.dialogue <= 0 ||
      o.master <= 0
    )
      return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const voices = synth
      .getVoices()
      .filter((v) => v.localService && /^en(-|_)/i.test(v.lang));
    if (!voices.length) return;
    const actorIndex = [
      "Nia",
      "Echo",
      "Fathom",
      "Finch",
      "Static",
      "Switch",
    ].indexOf(cue.speaker);
    const voice = voices[Math.max(0, actorIndex) % voices.length];
    const utterance = new SpeechSynthesisUtterance(cue.text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = cue.speaker === "Switch" ? 1.02 : 0.93;
    utterance.pitch = speakerPitch[cue.speaker] ?? 1;
    utterance.volume = Math.min(1, Math.max(0, o.dialogue * o.master));
    synth.speak(utterance);
  }
  private cancelSpeech(): void {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }
  private disposeAudioNode(): void {
    this.cancelSpeech();
    if (this.musicTimer !== undefined) window.clearInterval(this.musicTimer);
    this.fanFilter?.disconnect();
    this.fanGain?.disconnect();
  }
  dispose(): void {
    this.disposed = true;
    this.disposeAudioNode();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = undefined;
    }
  }
}
function stepSwing(step: number): number {
  return step % 2 === 0 ? -0.16 : 0.16;
}
