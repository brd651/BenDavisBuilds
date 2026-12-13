import { bankNames, type State, type Effect } from "./model.ts";
import { roles, entries, phases } from "./simulation.ts";
import { notes } from "./audio.ts";

export const effects: Record<Effect, string> = {
  incoming: "Incoming lines",
  pirate: "Pirate interruption",
  cookie: "Cookie demand",
  zero: "Zero Bug",
  rabbit: "Rabbit",
  flu: "Flu Shot",
  trace: "Session trace",
  gpi: "GPI",
  fsi: "FSI",
  saturation: "Memory saturation",
  congestion: "Lane congestion",
  corrupt: "File corruption",
  antivirus: "Antivirus",
  isolate: "Isolation",
  recover: "Recovery",
  kernel: "Kernel instability",
  shutdown: "Shutdown",
  normal: "Normal operation",
};
export const button = (a: string, t: string) =>
  `<button data-action="${a}">${t}</button>`;
export const time = (n: number) =>
  [Math.floor(n / 60), Math.floor(n % 60)]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
const portraits = [
  "M5 12L17 7V3H28V10H20L11 14L20 19H27V27H17V23L5 18Z",
  "M4 15H8V9H12V23H8V19H4ZM15 5H19V27H15ZM22 9H26V14H29V18H26V23H22Z",
  "M2 13L16 5L30 13V19L16 27L2 19ZM8 15V17L16 22L24 17V15L16 10Z M13 14H19V18H13Z",
  "M2 3L13 8L18 16L20 10L30 9L24 14L21 21L9 29L13 20L6 17Z",
  "M3 3H27V7H3ZM9 10H30V14H9ZM2 17H23V21H2ZM7 24H29V28H7Z",
];
export const crew = () =>
  roles
    .map(
      (r, i) =>
        `<button class="role" data-role="${i}"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" fill="#060d19"/><path fill="${["#81ebcf", "#a8c6ff", "#f9c78a", "#d7b1fa", "#dfeb84"][i]}" fill-rule="evenodd" d="${portraits[i]}"/></svg><strong>${r.name.toUpperCase()}</strong><small>${r.skill}</small></button>`,
    )
    .join("");
export const sections = (d: number, s: State) =>
  `<select aria-label="Machine bank" id="bankId">${bankNames.map((name, i) => `<option value="${i}" ${i === d ? "selected" : ""}>${name} / ${effects[s.sections[i].effect]}</option>`).join("")}</select>`;
export const chapters = () =>
  phases
    .map(
      (p, i) =>
        `<button data-phase="${i}">${time(i * 30)} &nbsp; ${p}</button>`,
    )
    .join("");
export const demos = () =>
  Object.entries(effects)
    .map(([e, n]) => `<button data-demo="${e}">${n}</button>`)
    .join("");
export const files = (d: number, query: string, path: string) => {
  const q = query.toLowerCase().trim();
  const folder = entries.find((e) => e.path === path && e.folder);
  return (
    entries
      .map((e, i) => {
        if (
          q
            ? !e.path.toLowerCase().includes(q)
            : e.bankId !== d || (folder && !e.path.startsWith(path + "/"))
        )
          return "";
        return `<button data-entry="${i}" class="${path === e.path ? "chosen" : ""}">${e.folder ? "▸" : "·"} ${e.path}</button>`;
      })
      .join("") || "<small>No matching paths in this view.</small>"
  );
};
export function filePane(s: State, d: number, path: string) {
  const e = entries.find((e) => e.path === path);
  return `${sections(d, s)}
    <div class="row"><input id="query" maxlength="96" type="search" placeholder="Find a path across banks" aria-label="Search directories">${button("find", "Find")}</div>
    <div class="list" id="files"></div>
    ${e ? `<output>${e.path}</output><p>${e.detail}</p><canvas id="preview" width="440" height="66" aria-label="Simulated file waveform"></canvas>` : ""}
    <div class="row">${button("browse", "All in bank")}${button("travel", "View column")}</div>
    ${
      s.mode === "hack"
        ? `<h3>Evidence relay</h3><progress id="progress" max="100" value="${s.evidence}" aria-label="Evidence transfer"></progress>
    <div class="row">${button("act-decoy", "Send decoy")}${button("act-download", "Download")}${button("act-relay", "Relay to Finch")}</div>`
        : ""
    }
    <output id="feedback" role="status"></output>`;
}
export function consolePane(s: State, d: number) {
  return `${sections(d, s)}<pre id="status"></pre><div class="row">${button("travel", "Inspect")}${button("directory", "Files")}${button("monitor", "View wall")}</div>
    ${
      s.mode === "defend" || s.mode === "explore"
        ? `
    <div class="row"><input id="command" maxlength="16" autocomplete="off" aria-label="Terminal command" placeholder="Type COOKIE">${button("send", "Enter")}</div>
    <div class="row">${Object.entries({
      antivirus: "Antivirus",
      flu: "Flu Shot",
      isolate: "Isolate",
      restore: "Restore",
      terminate: "End sessions",
    })
      .map(([k, v]) => button("act-" + k, v))
      .join("")}</div>`
        : ""
    }
    ${s.mode === "defend" ? "<small>COOKIE costs 1 point, Flu Shot costs 3, and the other controls cost 2 each.</small>" : ""}
    <div id="dilemma"></div><output id="feedback" role="status"></output>
    <h3>Operator log</h3><pre id="events"></pre>`;
}
export const after = (
  s: State,
) => `<strong>${s.outcome}</strong><pre>Evidence      ${Math.round(s.evidence)}%
Service       ${Math.round(s.health)}% integrity
Tanker        ${s.tanker.toUpperCase()}
Free memory   ${Math.round(s.memory)}%
Decisions     ${s.decisions}
Interventions ${s.defenses}
Affected      ${s.sections.filter((x) => x.effect !== "normal").length} / 15 banks</pre>
<div class="row">${button("restart", "Replay")}${button("explore", "Inspect events")}${button("hack", "Hack")}${button("defend", "Defend")}</div>
<h3>Shift record / latest first</h3><pre>${s.history.join("\n\n")}</pre>`;
export const guide =
  () => `<p>Drag the scene to look. Select a tower to read its directory or a monitor to operate the shell. You can also use the controls below the scene.</p>
<p>WASD moves, Shift accelerates. Arrow keys look around. A gamepad’s left and right sticks move and look. On touchscreens, swipe on the left third to move and drag elsewhere to look. Use Files to approach a column.</p>
<p>Space pauses. V returns to the aisle, F opens files and C opens the command shell. Escape closes a panel or releases the director. Change key assignments in Settings.</p>
${button("settings", "Settings and keys")}
<h3>Field notes</h3><p>Everything here, including the tanker, is simulated locally. The room and consoles share a single event record. Each section represents a different part of the same machine.</p>
${notes.map((n, i) => `<h3>${phases[i]}</h3><p>${n}</p>`).join("")}
<small>Original software and sound design created with AI assistance. Unofficial fan project inspired by Hackers (1995). No affiliation with the film or its rights holders. <a href="./license.txt">Three.js license</a></small>`;
