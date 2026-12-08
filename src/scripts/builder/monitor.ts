type MonitorKind = 'system' | 'security';

const processes = [
  {pid: 3112, user: 'www-data', command: 'php-fpm: pool site', cpu: 38, mem: '4.2'},
  {pid: 1842, user: 'postgres', command: 'postgres: writer', cpu: 28, mem: '7.6'},
  {pid: 904, user: 'root', command: 'systemd-journald', cpu: 18, mem: '2.1'},
  {pid: 2571, user: 'runner', command: 'build-worker', cpu: 34, mem: '5.4'},
  {pid: 2330, user: 'caddy', command: 'caddy run', cpu: 15, mem: '2.8'},
  {pid: 755, user: 'root', command: 'systemd-resolved', cpu: 5, mem: '0.8'},
];
const checks = [
  ['Inventory', 'Loaded the sample Ubuntu package inventory.'],
  ['Package advisories', 'Matched installed versions against sample advisories.'],
  ['File integrity', 'Compared sample checksums with the approved baseline.'],
  ['Access review', 'Checked sample administrator group membership.'],
  ['Log review', 'Summarized sample authentication events.'],
  ['Report', 'Queued two sample findings for human review.'],
] as const;

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string) {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function createSystem(content: HTMLElement) {
  const metrics = node('dl', undefined, 'monitor-metrics');
  const meters = ['CPU 0', 'CPU 1', 'Memory', 'Swap'].map(label => {
    const row = node('div');
    const bar = node('meter');
    bar.min = 0;
    bar.max = 100;
    bar.optimum = 0;
    bar.high = 85;
    bar.low = 65;
    bar.setAttribute('aria-label', label);
    const amount = node('span', undefined, 'monitor-value');
    const value = node('dd');
    value.append(bar, amount);
    row.append(node('dt', label), value);
    metrics.append(row);
    return {bar, amount};
  });
  const summary = node('p', undefined, 'monitor-summary');
  const table = node('table', undefined, 'monitor-processes');
  table.setAttribute('aria-label', 'Simulated process list');
  const head = table.createTHead().insertRow();
  for (const column of ['PID', 'USER', 'CPU%', 'MEM%', 'COMMAND']) {
    const th = node('th', column);
    th.scope = 'col';
    head.append(th);
  }
  const body = table.createTBody();
  const rows = processes.map(process => {
    const row = body.insertRow();
    for (const text of [String(process.pid), process.user, '', process.mem, process.command]) {
      row.insertCell().textContent = text;
    }
    return {process, row};
  });
  content.append(metrics, summary, table);
  return (step: number) => {
    const values = [73 + Math.round(17 * Math.sin(step * .79)), 80 + Math.round(13 * Math.cos(step * .63)),
      67 + Math.round(5 * Math.sin(step * .29)), 8 + Math.round(3 * Math.sin(step * .17))];
    meters.forEach(({bar, amount}, index) => {
      const value = values[index]!;
      bar.value = value;
      amount.textContent = `${value}%`;
    });
    summary.textContent = `Tasks ${128 + step % 7} · ${4 + step % 3} running · Load ${(1.58 + values[0]! / 120).toFixed(2)}`;
    rows.forEach(({process, row}, index) => {
      row.cells[2]!.textContent = String(Math.max(1, process.cpu + Math.round(9 * Math.sin((step + index) * .66))));
    });
  };
}

function createSecurity(content: HTMLElement) {
  const summary = node('p', undefined, 'monitor-summary');
  const log = node('ol', undefined, 'monitor-agent-log');
  const rows = checks.map(([title, message]) => {
    const row = node('li');
    const badge = node('span', undefined, 'monitor-task-status');
    const copy = node('div');
    copy.append(node('strong', title), node('p', message));
    row.append(badge, copy);
    log.append(row);
    return {row, badge};
  });
  content.append(summary, log);
  return (step: number) => {
    const current = step % (checks.length + 2);
    summary.textContent = current < checks.length
      ? `Defensive review · check ${current + 1} of ${checks.length}`
      : 'Review complete · 2 sample findings queued';
    rows.forEach(({row, badge}, index) => {
      const state = index < current ? 'done' : index === current ? 'active' : 'pending';
      row.dataset.state = state;
      badge.textContent = state === 'done' ? 'Done' : state === 'active' ? 'Review' : 'Queued';
      row.hidden = index > current + 1;
    });
  };
}

export function createMonitor(kind: MonitorKind, signal: AbortSignal) {
  const element = node('section', undefined, 'pane monitor-pane');
  element.tabIndex = -1;
  const label = kind === 'system' ? 'htop' : 'Security agent';
  element.setAttribute('aria-label', `${label} (simulated)`);
  element.dataset.monitor = kind;
  const header = node('header', undefined, 'monitor-header');
  header.append(node('h2', label), node('span', kind === 'system' ? 'Simulated Ubuntu' : 'Simulated', 'monitor-simulation'));
  const toggle = node('button', 'Pause', 'monitor-toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-label', `Pause ${label} updates`);
  header.append(toggle);
  const content = node('div', undefined, 'monitor-content');
  content.tabIndex = 0;
  content.setAttribute('role', 'region');
  content.setAttribute('aria-label', `${label} details`);
  element.append(header, content);

  const paint = kind === 'system' ? createSystem(content) : createSecurity(content);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let step = kind === 'system' ? 0 : 2;
  let paused = reduced.matches;
  let overridden = false;
  function updateToggle() {
    toggle.textContent = paused ? 'Play' : 'Pause';
    toggle.setAttribute('aria-label', `${paused ? 'Resume' : 'Pause'} ${label} updates`);
  }
  function onToggle() {
    overridden = true;
    paused = !paused;
    updateToggle();
  }
  function onMotionChange(event: MediaQueryListEvent) {
    if (overridden) return;
    paused = event.matches;
    updateToggle();
  }
  toggle.addEventListener('click', onToggle, {signal});
  reduced.addEventListener('change', onMotionChange);
  updateToggle();
  paint(step);
  const timer = window.setInterval(() => {
    if (!paused && !document.hidden && element.getClientRects().length) paint(++step);
  }, kind === 'system' ? 2400 : 3300);
  return {
    element,
    dispose() {
      window.clearInterval(timer);
      reduced.removeEventListener('change', onMotionChange);
      toggle.removeEventListener('click', onToggle);
    },
  };
}
