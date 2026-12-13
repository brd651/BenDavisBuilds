export const bankNames = [
  "Authentication",
  "Administration",
  "Accounting",
  "Databases",
  "User directories",
  "Overlay files",
  "Memory allocation",
  "Scheduling",
  "Communications",
  "Remote links",
  "File storage",
  "Garbage",
  "Command processor",
  "Kernel",
  "Tanker control",
];
export type Mode = "incident" | "hack" | "defend" | "explore";
export type Effect =
  | "normal"
  | "incoming"
  | "pirate"
  | "cookie"
  | "zero"
  | "rabbit"
  | "flu"
  | "trace"
  | "gpi"
  | "fsi"
  | "corrupt"
  | "kernel"
  | "shutdown"
  | "antivirus"
  | "isolate"
  | "recover"
  | "congestion"
  | "saturation";
export interface Section {
  effect: Effect;
  level: number;
  offline: boolean;
  since: number;
}
export interface Entry {
  bankId: number;
  path: string;
  detail: string;
  folder: boolean;
}
export interface State {
  mode: Mode;
  time: number;
  phase: number;
  elapsed: number;
  sections: Section[];
  memory: number;
  cpu: number;
  health: number;
  sessions: number;
  tanker: "safe" | "danger" | "lost";
  evidence: number;
  history: string[];
  role: number;
  points: number;
  objective: string;
  outcome: string;
  relay: boolean;
  decisions: number;
  defenses: number;
  transfer: number;
  transferTicks: number;
  choice: string;
  echoUsed: boolean;
  selected: string;
  decoyDone: boolean;
  cookieSuppressedUntil: number;
}
export interface Options {
  quality: number;
  reduced: boolean;
  steady: boolean;
  fov: number;
  sensitivity: number;
  invert: boolean;
  master: number;
  music: number;
  effects: number;
  dialogue: number;
  subtitles: boolean;
  notes: boolean;
  wide: boolean;
}
export interface World {
  scene: import("three").Scene;
  update: (
    s: State,
    t: number,
    options: Options,
    cam: import("three").PerspectiveCamera,
    focus: number,
  ) => void;
  centers: [number, number, number][];
}
