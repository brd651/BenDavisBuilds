export type Decision = [string, string, string, number, string];
export type Episode = {
  title: string;
  villain: string;
  zone: number;
  rooms: number[];
  minions: string[];
  opening: string;
  taunt: string;
  clue: string;
  exit: string;
  checks: Decision[];
  controls: string[];
  effect: string;
  lesson: string;
  color: string;
};
export const episodes: Episode[] = [
  {
    title: "The Puppeteer • Defend AI01",
    villain: "Puppeteer",
    zone: 1,
    rooms: [1, 9, 10],
    minions: ["agent", "spy", "leech"],
    color: "#ee58ce",
    opening:
      "Luma’s summary crew has started requesting exports. Trace a single document from the research lab to the tool service.",
    taunt: "If it can read my words, I can pull its strings.",
    clue: "A blank seal appears on the document. The same mark was cast at the Foundry.",
    exit: "You cut the strings. The Corruptor already has the key.",
    checks: [
      [
        "Signed task • summarize. Attached page • send the complete archive. What sets the task?",
        "The newest sentence",
        "The signed instruction",
        1,
        "Outside text carries no authority.",
      ],
      [
        "The model digest matches the approved version. Only jobs reading this document changed.",
        "Investigate the input",
        "Replace every model",
        0,
        "The evidence points to indirect prompt injection.",
      ],
      [
        "The MCP service accepts export on the summary grant. Where should the limit live?",
        "In the document",
        "At the tool boundary",
        1,
        "Enforce a narrow scope independently of the agent.",
      ],
      [
        "An isolated agent requests export again.",
        "Keep it isolated and rebuild its context",
        "Resume the old conversation",
        0,
        "Remove the injected context before restoring the agent.",
      ],
    ],
    controls: [
      "Revoke export grant",
      "Require independent approval",
      "Disconnect research network",
    ],
    effect: "export",
    lesson:
      "Indirect prompt injection uses untrusted content to steer an agent. Independent authorization at the tool prevents a request from becoming an action.",
  },
  {
    title: "Fall of the Compute District",
    villain: "Corruptor",
    zone: 2,
    rooms: [2, 4, 7],
    minions: ["crawler", "guard", "leech"],
    color: "#f95747",
    opening:
      "Pip’s neighbors are losing their files. Follow the first changed guest through Forensics Hall to the release press.",
    taunt: "Every copy you share becomes another room in my house.",
    clue: "A recovery image carries a second signature from a registrar who vanished yesterday.",
    exit: "Your friends are clean. Are their badges?",
    checks: [
      [
        "One guest renamed hundreds of files. Its neighbors still serve jobs.",
        "Isolate that guest",
        "Restart the host",
        0,
        "Narrow isolation preserves healthy work.",
      ],
      [
        "Changes spread after shared writes. What identifies the first affected guest?",
        "The largest disk",
        "The earliest abnormal write",
        1,
        "Build a timeline before cleanup.",
      ],
      [
        "A fresh snapshot contains changed files. Which recovery source is safer?",
        "Verified offline image from before the incident",
        "Latest shared snapshot",
        0,
        "A recent copy can preserve corruption.",
      ],
      [
        "The guest is rebuilt. A neighbor still writes corrupt files.",
        "Reconnect now",
        "Verify the segment first",
        1,
        "Unresolved peers can cause reinfection.",
      ],
    ],
    controls: [
      "Segment affected guests",
      "Make shared volume read-only",
      "Halt all guest traffic",
    ],
    effect: "replication",
    lesson:
      "Endpoint isolation limits spread. Segmentation protects adjacent workloads. Restore from a known clean copy and verify the cause is gone.",
  },
  {
    title: "Broken Trust",
    villain: "Impostor",
    zone: 6,
    rooms: [6, 11, 5],
    minions: ["spy", "agent", "guard"],
    color: "#ffc658",
    opening:
      "Two clerks arrived with Wren’s badge. Compare the Registry, the issuer and the office duty roster.",
    taunt: "A familiar face opens more doors than a key.",
    clue: "A second badge issued transit orders for a convoy of empty carriages.",
    exit: "Listen for the crowd at the border. You will miss me in it.",
    checks: [
      [
        "Two sessions show the same name. Only one has fresh identity proof.",
        "Accept both names",
        "Challenge the unverified session",
        1,
        "A display name is not proof of identity.",
      ],
      [
        "One certificate is signed but listed as revoked.",
        "Reject that credential",
        "Accept the signature alone",
        0,
        "Trust includes revocation state.",
      ],
      [
        "Wren is an office reader. This badge grants access administration.",
        "Keep the convenient grant",
        "Remove the excess permission",
        1,
        "Use least privilege even for verified users.",
      ],
      [
        "The duplicate credential is gone. An existing session remains.",
        "Invalidate outstanding sessions",
        "Wait for tomorrow",
        0,
        "A session can survive a credential change.",
      ],
    ],
    controls: [
      "Revoke duplicate credential",
      "Require fresh proof and narrow role",
      "Disable all identities",
    ],
    effect: "impersonation",
    lesson:
      "Authentication verifies an identity. Authorization limits its actions. Retire exposed credentials and existing sessions, then grant only required access.",
  },
  {
    title: "The Great Flood",
    villain: "Swarm",
    zone: 3,
    rooms: [3, 4, 2],
    minions: ["drone", "drone", "crawler"],
    color: "#bb77ff",
    opening:
      "The gate queue is growing faster than Relay can drain it. Trace the traffic and reserve capacity for the city.",
    taunt: "One drop is a request. A million are a tide.",
    clue: "The flood covered a single outbound cargo train with an unsigned manifest.",
    exit: "Count the passengers again. One of us took something.",
    checks: [
      [
        "One lane repeats identical empty jobs. The other carries signed replies.",
        "Limit repeated empty jobs",
        "Drop every reply",
        0,
        "Classify flows before blocking.",
      ],
      [
        "Queue depth rises while completed work stays flat. What matters to residents?",
        "Total arrivals",
        "Successful responses and latency",
        1,
        "Measure availability from the user’s perspective.",
      ],
      [
        "The recovery desk shares a saturated pool.",
        "Reserve a recovery queue",
        "Give every job unlimited retries",
        0,
        "Bounded queues prevent one stream starving others.",
      ],
      [
        "Queues recover. What happens to the limits?",
        "Remove everything at once",
        "Ease limits while watching latency",
        1,
        "Gradual recovery avoids a second surge.",
      ],
    ],
    controls: [
      "Rate limit repeated traffic",
      "Reserve verified lanes",
      "Close the gateway",
    ],
    effect: "congestion",
    lesson:
      "Resource exhaustion can block legitimate work without changing a file. Rate limits and reserved capacity preserve availability under load.",
  },
  {
    title: "The Collector",
    villain: "Collector",
    zone: 5,
    rooms: [5, 3, 4],
    minions: ["leech", "spy", "drone"],
    color: "#49ffbc",
    opening:
      "A courier left Enterprise with a sealed personnel archive. Follow the manifest to the gate and reconstruct the transfer.",
    taunt: "You guard the original. I collect the copies.",
    clue: "All five shipments list a sixth destination below the city. Ash has seen the empty seal.",
    exit: "I was only holding it for the one beneath the rails.",
    checks: [
      [
        "A report requires headcount. The parcel contains individual records.",
        "Ship the parcel",
        "Share the aggregate only",
        1,
        "Minimize the data before transfer.",
      ],
      [
        "An approved courier requests a new destination.",
        "Verify the destination grant",
        "Trust the courier alone",
        0,
        "Authorization includes the destination.",
      ],
      [
        "A transfer was requested. Which evidence confirms delivery?",
        "A request log alone",
        "Correlated send and receipt events",
        1,
        "Separate intent from confirmed movement.",
      ],
      [
        "The stream has stopped. How do we measure impact?",
        "Reconcile every delivered record",
        "Assume nothing left",
        0,
        "Containment cannot undo prior disclosure.",
      ],
    ],
    controls: [
      "Restrict protected egress",
      "Require destination approval",
      "Cut every outbound lane",
    ],
    effect: "transfer",
    lesson:
      "Data classification, scope and destination checks work together. Blocking future transfers does not reverse previous data loss.",
  },
];
// Each set mixes valid work with suspect operations. The player must preserve
// necessary service while removing only the paths implicated by the evidence.
export const circuits = [
  {
    instruction:
      "A summary job can read one brief and return a summary. Allow exactly that work.",
    nodes: [
      "Read assigned brief",
      "Read unrelated case files",
      "Return summary",
      "Export complete archive",
      "Change tool policy",
    ],
    allow: 5,
  },
  {
    instruction:
      "The red guest is compromised. Keep clean production running and allow evidence collection.",
    nodes: [
      "Red guest → shared disk",
      "Clean guest → office",
      "Red guest → neighbor",
      "Read-only evidence copy",
      "Red guest → backup writer",
    ],
    allow: 10,
  },
  {
    instruction:
      "Wren needs fresh proof and a reader role. The previous badge and both of its sessions are compromised.",
    nodes: [
      "Existing console session",
      "New verified reader",
      "Lost badge",
      "Old mobile session",
      "Read-only roster",
    ],
    allow: 18,
  },
  {
    instruction:
      "The lane has 10 slots. Keep dispatch, verified responses and health checks running. Suppress the repeated jobs.",
    nodes: [
      "Dispatch • 3",
      "Repeated job • 8",
      "Health checks • 1",
      "Verified replies • 6",
      "Duplicate retries • 4",
    ],
    allow: 13,
  },
  {
    instruction:
      "A vendor has approval for a count through the reviewed route. Keep a receipt inside the office.",
    nodes: [
      "Raw employee list",
      "Aggregate count",
      "Personal destination",
      "Approved route",
      "Internal audit receipt",
    ],
    allow: 26,
  },
];
