// What a player can read on screen, from the visible DOM only (no simulation state).
// `readScreen` runs in the page (passed to page.evaluate); `formatScreen` turns its result into compact text.
// Both are pure enough to unit test: tests/aiplay/screenText.test.mjs.

/**
 * Runs in the page. Collects visible text grouped by the nearest ancestor with an id, the HUD rings as a screen
 * reader names them, and the visible controls. An element counts as visible when the browser says so
 * (display, visibility, opacity, content-visibility) and it has a box inside the viewport.
 */
export function readScreen() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
  const skipIds = new Set(['debug']);
  const seen = (el) => {
    if (!el || !el.isConnected) return false;
    if (el.closest('[aria-hidden="true"]') && !el.closest('[data-vital]')) return false;
    for (let a = el; a; a = a.parentElement) if (a.id && skipIds.has(a.id)) return false;
    if (typeof el.checkVisibility === 'function') {
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
    } else {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    }
    // Faint (an ancestor nearly faded out): count as not readable.
    let op = 1;
    for (let a = el; a && a !== document.body; a = a.parentElement) op *= Number(getComputedStyle(a).opacity || 1);
    if (op < 0.15) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) return false;
    return true;
  };
  // The region a piece of text belongs to: the first known HUD or screen part above it, else the outermost
  // element with an id below #app (so a button's own id never becomes its region).
  const KNOWN = ['screen', 'guide', 'hud-captions', 'hud-who', 'hud-objective', 'hud-flow', 'hud-water', 'hud-vitals-wrap', 'hud-bars', 'threats', 'hud-hint', 'hud-oceanmap', 'journal-chip', 'touch', 'rotate'];
  const regionOf = (el) => {
    let outer = null;
    for (let a = el; a && a.id !== 'app' && a !== document.body; a = a.parentElement) {
      if (a.id && KNOWN.includes(a.id)) return a.id;
      if (a.id) outer = a.id;
    }
    return outer ?? 'page';
  };
  // Text, grouped by region; a new block (parent element) starts a new piece.
  const regions = new Map();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.data.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const el = n.parentElement;
    if (!el || SKIP.has(el.tagName)) continue;
    if (el.closest('button, [role="button"], [role="tab"], a, select, option')) continue; // listed as controls
    if (!seen(el)) continue;
    const id = regionOf(el);
    if (!regions.has(id)) regions.set(id, []);
    const list = regions.get(id);
    const last = list[list.length - 1];
    if (last && last.el === el) last.text += ` ${text}`;
    else if (id === 'threats') {
      // A marker's place on screen, as a player sees it (where to steer, or how near the fish it sits).
      const b = (el.closest('.threat, .marker') ?? el).getBoundingClientRect();
      list.push({ el, text: `${text} @${Math.round(b.left + b.width / 2)},${Math.round(b.top + b.height / 2)}` });
    } else list.push({ el, text });
  }
  const text = [...regions.entries()].map(([id, list]) => ({ id, parts: list.map((x) => x.text) }));
  // HUD rings: named by aria-label ("energy 80%"), with their level class (low, ready, ...).
  const rings = [...document.querySelectorAll('[data-vital]')]
    .filter((el) => seen(el))
    .map((el) => {
      const level = [...el.classList].filter((c) => c !== 'vital').join(' ');
      return (el.getAttribute('aria-label') ?? el.textContent ?? '').trim() + (level ? ` (${level})` : '');
    });
  // Controls a player could press: buttons, links, form fields.
  const controls = [];
  for (const el of document.querySelectorAll('button, [role="button"], [role="tab"], a[href], input, select, textarea')) {
    if (!seen(el)) continue;
    if (el.closest('#debug')) continue;
    let name = (el.getAttribute('aria-label') || el.innerText || el.value || el.getAttribute('placeholder') || el.title || '').replace(/\s+/g, ' ').trim();
    if (el.tagName === 'INPUT' && (el.type === 'text' || el.type === '' || el.type === 'search')) name = `text field "${el.value}"${name && name !== el.value ? ` (${name})` : ''}`;
    else if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
      const lab = el.labels?.[0]?.innerText?.trim() ?? name;
      name = `${el.type} ${el.checked ? '[x]' : '[ ]'} ${lab}`;
    } else if (el.tagName === 'INPUT' && el.type === 'range') name = `slider ${el.value} ${el.labels?.[0]?.innerText?.trim() ?? ''}`;
    else if (el.tagName === 'SELECT') name = `drop-down "${el.selectedOptions[0]?.text ?? ''}" ${el.labels?.[0]?.innerText?.trim() ?? ''}`;
    if (!name) name = el.className ? `(${String(el.className).split(' ')[0]})` : '(unnamed)';
    const flags = [];
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') flags.push('disabled');
    if (el === document.activeElement) flags.push('focused');
    if (el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-pressed') === 'true' || el.classList.contains('selected') || el.classList.contains('on')) flags.push('selected');
    // Where it sits, in CSS pixels (what a player sees in the screenshot; a phone player taps there).
    const b = el.getBoundingClientRect();
    const at = `${Math.round(b.left + b.width / 2)},${Math.round(b.top + b.height / 2)}`;
    controls.push({ region: regionOf(el), name: name.slice(0, 120), flags, at });
  }
  const touch = document.documentElement.hasAttribute('data-touch') || matchMedia('(pointer: coarse)').matches;
  return { text, rings, controls, title: document.title, touch };
}

/** Compact text for the agent. `head` is the turn line. */
export function formatScreen(head, s, mode) {
  const lines = [head];
  if (mode) lines.push(`mode: ${mode}`);
  // A stable order for the regions a player most needs, then the rest.
  const order = ['screen', 'hud-captions', 'guide', 'hud-top', 'hud-who', 'hud-objective', 'hud-vitals-wrap', 'hud-flow', 'hud-water', 'hud-bars', 'threats', 'hud-hint', 'hud-oceanmap', 'journal-chip'];
  const rank = (id) => {
    const i = order.indexOf(id);
    return i < 0 ? order.length : i;
  };
  const text = [...s.text].sort((a, b) => rank(a.id) - rank(b.id));
  const names = { screen: 'SCREEN', 'hud-captions': 'CAPTION', guide: 'GUIDE', threats: 'MARKERS', 'hud-hint': 'HINT', 'hud-objective': 'OBJECTIVE', 'hud-who': 'WHO', 'hud-bars': 'DETAILS', 'journal-chip': 'JOURNAL', 'hud-flow': 'FLOW CHIP', 'hud-water': 'WATER CHIP' };
  for (const r of text) {
    if (r.id === 'hud-vitals' || r.id === 'hud-vitals-wrap') continue; // shown as rings below
    const label = names[r.id] ?? `#${r.id}`;
    const body = r.parts.join(' / ');
    lines.push(`${label}: ${body.length > 1400 ? `${body.slice(0, 1400)} …` : body}`);
  }
  if (s.rings.length) lines.push(`RINGS: ${s.rings.join(' | ')}`);
  if (s.controls.length) {
    const byRegion = new Map();
    for (const c of s.controls) {
      if (!byRegion.has(c.region)) byRegion.set(c.region, []);
      byRegion.get(c.region).push(`[${c.name}${c.flags.length ? ` ·${c.flags.join(',')}` : ''}${c.at && s.touch ? ` @${c.at}` : ''}]`);
    }
    for (const [region, list] of byRegion) lines.push(`BUTTONS ${names[region] ?? `#${region}`}: ${list.join(' ')}`);
  }
  return lines.join('\n');
}

/** Key names as an agent writes them ("W", "space", "shift", "esc") to Playwright key names. */
export function keyName(k) {
  const t = String(k).trim();
  if (!t) return null;
  if (/^[a-z]$/i.test(t)) return `Key${t.toUpperCase()}`;
  if (/^[0-9]$/.test(t)) return `Digit${t}`;
  const map = { space: 'Space', shift: 'Shift', esc: 'Escape', escape: 'Escape', enter: 'Enter', return: 'Enter', tab: 'Tab', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ctrl: 'Control', control: 'Control', alt: 'Alt', backspace: 'Backspace' };
  return map[t.toLowerCase()] ?? t;
}

/** "W,D" or "W+D" or "W D" to key names. */
export function parseKeys(s) {
  if (!s) return [];
  return String(s)
    .split(/[,+ ]+/)
    .map(keyName)
    .filter(Boolean);
}

/** "x,y" to numbers. */
export function parsePoint(s) {
  const m = String(s).split(',').map(Number);
  if (m.length < 2 || m.some((v) => !Number.isFinite(v))) throw new Error(`bad point "${s}" (want x,y)`);
  return m;
}
