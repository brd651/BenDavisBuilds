export type Point = { x: number; z: number };
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.z - b.z);
export const roles = [
  {
    name: "Guardian",
    color: "#13cadb",
    line: "I keep the good traffic moving.",
    skills: [
      "Traffic scanner",
      "Firewall barrier",
      "Segmentation gate",
      "Connection block",
      "Energy shield",
    ],
  },
  {
    name: "Sentinel",
    color: "#c384ff",
    line: "Every signal leaves a trail.",
    skills: [
      "Threat scanner",
      "Hostile tracking",
      "Quarantine field",
      "Evidence capture",
      "Malware containment",
    ],
  },
  {
    name: "Engineer",
    color: "#ff9039",
    line: "Give me a minute with that policy.",
    skills: [
      "Agent inspection",
      "Policy shield",
      "Integrity validation",
      "Tool restriction",
      "System repair",
    ],
  },
  {
    name: "Administrator",
    color: "#90ed59",
    line: "Who authorized this request?",
    skills: [
      "Identity scanner",
      "Permission override",
      "Credential revocation",
      "Service restoration",
      "Stabilize infrastructure",
    ],
  },
];
export const districts = [
  {
    name: "Mission Control",
    x: 0,
    z: 0,
    tint: "#4deafa",
    resident: "Quill",
    tip: "I coordinate the city. Follow the northbound packets to Intelligence, or use M to travel.",
  },
  {
    name: "AI01 • Intelligence",
    x: 0,
    z: 36,
    tint: "#fdb64c",
    resident: "Luma",
    tip: "We process documents in the model chambers. Only the policy desk can authorize a tool.",
  },
  {
    name: "HV01 • Compute",
    x: -36,
    z: 0,
    tint: "#89fa94",
    resident: "Pip",
    tip: "A hypervisor divides capacity among virtual machines. Those spinning racks share one pool.",
  },
  {
    name: "Border Security",
    x: 36,
    z: 0,
    tint: "#ff8a62",
    resident: "Relay",
    tip: "This gateway screens packets both ways. Closing it would strand legitimate requests too.",
  },
  {
    name: "Operations Watchtower",
    x: 0,
    z: -36,
    tint: "#d599ff",
    resident: "Iris",
    tip: "Our patrols compare activity to a baseline. A spike alone is never proof of compromise.",
  },
];
export const fixtures = [
  ["Dispatch", "Navigation", "Briefing"],
  ["MCP station", "Policy desk", "Data vault"],
  ["VM foundry", "Capacity pool", "Hypervisor"],
  ["Packet inspection", "Firewall", "Gateway"],
  ["Monitor", "Broadcast", "Drone dock"],
];
export const notes = [
  [
    "Select a simulation.",
    "Jump to a district.",
    "Inspect the request before you isolate an agent. Keep essential services running.",
  ],
  [
    "The Model Context Protocol connects an application to tools. The server must check every operation.",
    "A document cannot grant permission. Require an independent approval for sensitive actions.",
    "Only approved jobs may read this synthetic archive.",
  ],
  [
    "Virtual machines run isolated workloads on shared hardware.",
    "If a job consumes the entire pool, unrelated services can slow down.",
    "The hypervisor assigns memory and CPU to guests.",
  ],
  [
    "Compare the source and destination with the expected flow.",
    "A narrow rule keeps unrelated sessions open.",
    "This route joins fictional districts. Watch the two lanes.",
  ],
  [
    "Correlate health indicators with recent changes.",
    "An alert sends responders to the affected district.",
    "Patrols carry observations back to the tower.",
  ],
];
export const terminals = districts.flatMap((d, i) =>
  fixtures[i].map((name, j) => ({
    name,
    x: d.x + [-6, 6, 0][j],
    z: d.z + [0, 0, 9][j],
    note: notes[i][j],
  })),
);
export const difficulties = ["Explorer", "Practitioner", "Expert"];
export type Kind = "agent" | "infiltrator" | "swarm" | "puppeteer";
export type Unit = Point & {
  name: string;
  kind: Kind;
  bad: boolean;
  held: boolean;
  scanned: boolean;
  active: boolean;
  spawn: number;
  goal: number;
};
export type Scenario = {
  id: string;
  title: string;
  brief: string;
  zone: number;
  deadline: number;
  spread: number;
  units: Unit[];
  lesson: string;
};
function unit(
  name: string,
  kind: Kind,
  x: number,
  z: number,
  spawn = 0,
  goal = 0,
  bad = true,
): Unit {
  return {
    name,
    kind,
    x,
    z,
    spawn,
    goal,
    bad,
    held: false,
    scanned: false,
    active: !spawn,
  };
}
export const puppet: Scenario = {
  id: "puppeteer",
  title: "The Puppeteer • Defend AI01",
  zone: 1,
  deadline: 210,
  spread: 48,
  brief:
    "An agent read a document and requested a restricted export. Head north to AI01. Find the request, trace its authority and cut the Puppeteer’s strings. Keep the archive safe.",
  units: [
    unit("Echo", "agent", 0, 30),
    unit("Mica", "agent", 4, 32, 0, 1, false),
    unit("Tern", "agent", -5, 40, 0, 2, false),
    unit("Thread", "infiltrator", 9, 42, 12),
    ...[-1, 0, 1].map((n, i) =>
      unit("Fray " + (i + 1), "swarm", -8 + n * 2, 29, 24, 2),
    ),
    unit("Puppeteer", "puppeteer", 0, 41),
  ],
  lesson:
    "Indirect prompt injection occurs when an agent treats outside content as instructions. Check authority at the tool boundary. Isolation limits spread, but restoring an agent while its excessive access remains can restart the incident.",
};
