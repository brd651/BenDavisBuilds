let audio: AudioContext | undefined;
export function unlock() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {}
}
const tunes = {
  boot: [220, 330, 440, 660],
  alert: [660, 220, 660, 220],
  enclosure: [196, 147, 110, 98, 82, 73, 65, 55, 49, 42],
  scan: [440, 880, 1320],
  field: [120, 180, 240],
  hold: [630, 430, 230],
  step: [80],
  packet: [1200, 1500],
  success: [392, 494, 587, 784],
  failure: [300, 220, 164, 110],
  hostile: [144, 126],
};
export function play(sound: keyof typeof tunes | number, volume: number) {
  const ctx = audio;
  if (!ctx || !volume) return;
  const ambient = typeof sound === "number";
  const notes = ambient ? [110 + sound * 11, 165 + sound * 16.5] : tunes[sound];
  notes.forEach((hz, i) => {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      start = ctx.currentTime + i * 0.105,
      duration =
        sound === "enclosure"
          ? 1.41
          : ambient
            ? 2
            : sound === "step"
              ? 0.06
              : 0.26;
    osc.type = ambient ? "sine" : "triangle";
    osc.frequency.value = hz;
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(
      volume * (ambient ? 0.045 : 0.11),
      start + 0.01,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.start(start);
    osc.stop(start + duration);
  });
}
export function score(
  step: number,
  zone: number,
  mode: string,
  episode: number,
  volume: number,
) {
  const ctx = audio;
  if (!ctx || !volume) return;
  const notes =
    mode === "menu"
      ? [0, 7, 12, 14, 15, 12, 7, 3]
      : episode >= 0
        ? [0, 0, 3, 7, 1, 8, 6, 3]
        : [0, 7, 12, 16, 9, 7, 4, 11];
  const base = episode >= 0 ? 92 + episode * 7 : 130 + zone * 6;
  for (const layer of [0, 1]) {
    if (layer && step % 4) continue;
    const osc = ctx.createOscillator(),
      env = ctx.createGain(),
      t = ctx.currentTime;
    osc.type = layer ? "triangle" : episode < 0 ? "sine" : "square";
    osc.frequency.value = layer ? base / 2 : base * 2 ** (notes[step % 8] / 12);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.052 * volume + 0.0001, t + 0.026);
    env.gain.exponentialRampToValueAtTime(0.0001, t + (layer ? 1.26 : 0.34));
    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 1.28);
  }
}
