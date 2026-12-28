/* global qrcode */
import { GAMES, byId } from './games/index.js';
import { Host, Guest, savedHost, forgetHost } from './room.js';
import { randomId } from './net.js';
import { defaults } from './engine.js';
import { rank, suit, isRed, RANK_SHORT, SUIT_SIGN, cardName } from './cards.js';

const $ = q => document.querySelector(q);
const app = $('#app'), layer = $('#layer');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const AV = ['🦌', '🐻', '🦊', '🦅', '🐺', '🐮', '🦉', '🐐', '🐗', '🦫', '🐿️', '🦡', '🤖'];
const PISTE = { blau: 'leicht', rot: 'mittel', schwarz: 'knifflig' };
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privater Modus */ } },
};

let conn = null, view = null, online = false, ended = null;
let sel = [], tsel = [];          // ausgewählte Hand- und Tischkarten
let sheet = null;                 // offenes Blatt von unten
let known = new Set(), wasTurn = false, turnKey = '';
let lastMe = null;                // wessen Karten zuletzt zu sehen waren (ein Handy für mehrere)
let me = store.get('hk_me') || { id: randomId(9), name: '', av: Math.floor(Math.random() * 12) };

// ---------- Karten ----------
function card(c, { cls = '', act = '', style = '', small } = {}) {
  const tag = act ? 'button' : 'div';
  if (!c) return `<${tag} class="card back ${small ? 'small' : ''} ${cls}" ${act} style="${style}" aria-label="Verdeckte Karte"></${tag}>`;
  const r = rank(c), face = 'JQK'.includes(r);
  return `<${tag} class="card ${isRed(c) ? 'red' : 'black'} ${face ? 'face' : ''} ${small ? 'small' : ''} ${cls}" ${act} style="${style}" aria-label="${cardName(c)}">
    <span class="ix"><b>${RANK_SHORT[r]}</b><i>${SUIT_SIGN[suit(c)]}</i></span>
    <span class="mid">${face ? RANK_SHORT[r] : SUIT_SIGN[suit(c)]}</span></${tag}>`;
}
const isNew = c => c && !known.has(c) ? 'neu' : '';

// ---------- Startseite ----------
const target = () => { const m = location.hash.match(/^#([\w-]{6,20})\.([\w-]{16,30})$/); return m && { room: m[1], key: m[2] }; };

function home() {
  const join = target(), old = !join && savedHost();
  const hero = ['SA0', 'HK0', 'DQ0', 'CJ0', 'HT0'].map((c, i) => card(c, { style: `--i:${i - 2}` })).join('');
  app.className = 'home';
  app.innerHTML = `
    <header class="hero"><div class="fan">${hero}</div>
      <h1>Hütten&shy;karten</h1>
      <p>${join ? 'Du bist am Tisch eingeladen. Sag noch, wie du heißt.' : 'Kein Kartenspiel dabei? Mach einen Tisch auf, die anderen scannen deinen QR-Code und spielen mit.'}</p>
    </header>
    <form class="panel" id="who">
      <label for="name">Dein Name</label>
      <input id="name" maxlength="14" autocomplete="nickname" autocapitalize="words" enterkeyhint="go" value="${esc(me.name)}">
      <fieldset><legend>Dein Tier</legend><div class="avs">${AV.slice(0, 12).map((a, i) => `<button type="button" class="av ${i === me.av ? 'on' : ''}" data-av="${i}" aria-pressed="${i === me.av}" aria-label="Tier ${i + 1}">${a}</button>`).join('')}</div></fieldset>
      <button class="btn primary big">${join ? 'Mitspielen' : 'Tisch aufmachen'}</button>
      ${old ? `<button type="button" class="btn big" data-do="resume">Zurück zu deinem Tisch</button>` : ''}
    </form>
    <p class="saved-note">Auf diesem Handy gespeichert. Startet auch ohne Internet.</p>
    <section class="games"><h2>Dreizehn Spiele mit Regeln</h2>${legend()}${gameList('rules')}</section>`;
}
const legend = () => `<p class="legend"><span><i class="disc blau"></i>leicht</span><span><i class="disc rot"></i>mittel</span><span><i class="disc schwarz"></i>knifflig</span><span>Zahl = Spieler</span></p>`;
const gameList = mode => `<ul class="glist">${GAMES.map(g => {
  const n = view?.players.length, fits = mode !== 'pick' || (n >= g.min && n <= g.max);
  return `<li><button data-do="${mode}" data-game="${g.id}" class="${fits ? '' : 'nofit'}">
    <span class="disc ${g.piste}" title="${PISTE[g.piste]}">${g.min}–${g.max}</span>
    <span><strong>${g.name}</strong><small>${g.tagline}</small></span></button></li>`;
}).join('')}</ul>`;

function saveMe() {
  me.name = $('#name').value.trim();
  if (!me.name) { $('#name').focus(); toast('Sag uns noch deinen Namen.'); return false; }
  store.set('hk_me', me);
  return true;
}
const onStatus = ok => { if (ok !== online) { online = ok; banner(); } };

function openTable(saved) {
  view = null; ended = null;
  conn = new Host({ me, saved, onView: show, onStatus });
  conn.changed();
  keepAwake();
}
function joinTable() {
  const t = target();
  ended = null;
  store.set('hk_joined', t.room);
  conn = new Guest({ ...t, me, onView: show, onStatus, onEnd: why => { conn = null; view = null; ended = why; store.set('hk_joined', null); waiting(); } });
  waiting();
  keepAwake();
}
function waiting() {
  app.className = 'wait';
  layer.innerHTML = ''; sheet = null;
  app.innerHTML = ended
    ? `<div class="panel">${{ full: '<h2>Der Tisch ist voll</h2><p>Mehr als 14 Leute passen nicht.</p>', end: '<h2>Der Tisch ist aufgelöst</h2><p>Der Gastgeber hat die Runde beendet. Für eine neue scannst du einfach den neuen Code.</p>', kick: '<h2>Du sitzt nicht mehr am Tisch</h2><p>Der Gastgeber hat dich vom Tisch genommen.</p>' }[ended]}<a class="btn big" href="./">Zur Startseite</a></div>`
    : `<div class="panel"><div class="deal">${card('')}${card('')}${card('')}</div><h2>Setz dich, gleich geht’s los</h2><p>Der Tisch wird gesucht. Dauert es länger, prüf dein Internet und ob die Seite beim Gastgeber noch offen ist.</p><button class="btn" data-do="leave">Abbrechen</button></div>`;
}

// ---------- Anzeige ----------
function show(v) {
  view = v;
  const g = v.game;
  if (v.err) { toast(v.err.msg); }
  if (!g) { sel = []; tsel = []; known = new Set(); lobby(); }
  else {
    sel = sel.filter(c => g.hand.includes(c));
    tsel = tsel.filter(c => tableCards(g).includes(c));
    const key = JSON.stringify([g.id, g.actions, g.hand]); // fremde Züge lassen das offene Blatt in Ruhe
    if (sheet?.kind === 'choose' && key !== turnKey) closeSheet();
    turnKey = key;
    table();
    const now = g.me != null && g.turns.includes(g.me);
    if (now && !wasTurn) navigator.vibrate?.(80);
    wasTurn = now;
    document.title = now ? 'Du bist dran! Hüttenkarten' : 'Hüttenkarten';
    if (g.over && sheet?.kind !== 'rules') openSheet({ kind: 'over' });
  }
  if (!g?.over && sheet?.kind === 'over') closeSheet();
  if (sheet && ['menu', 'pick'].includes(sheet.kind)) drawSheet();
  banner();
}
const tableCards = g => g.center.flatMap(x => x.k === 'pairs' ? x.pairs.filter(p => !p.d).map(p => p.a) : x.cards || []);

function lobby() {
  const h = conn.isHost;
  app.className = 'lobby';
  app.innerHTML = `
    <header class="bar"><h1>${h ? 'Dein Tisch' : `Tisch von ${esc(view.host)}`}</h1><button class="btn slim" data-do="leave">${h ? 'Tisch auflösen' : 'Aufstehen'}</button></header>
    ${h ? `<section class="invite">${qr()}<div><h2>Scannen und mitspielen</h2><p>Kamera auf den Code halten, Namen eintippen, fertig. Jeder braucht Internet, aber keine App.</p><button class="btn" data-do="share">Link verschicken</button></div></section>
    <section class="panel"><h2>Kein Internet?</h2><p>Dann spielt ihr zusammen an diesem Handy und gebt es herum. Jeder sieht nur seine eigenen Karten.</p><button class="btn" data-do="local">Mitspieler an diesem Handy</button></section>` : ''}
    <section class="panel"><h2>Am Tisch</h2><ul class="people">${view.players.map((p, i) => `
      <li class="${p.on ? '' : 'off'}"><span class="avatar">${AV[p.av]}</span><span class="who">${esc(p.name)}${i === view.me ? ' (du)' : ''}<small>${p.bot ? 'Computer' : p.local ? 'an diesem Handy' : !p.on ? 'nicht verbunden' : p.host ? 'Gastgeber' : ''}</small></span>
      ${p.wins ? `<span class="wins">${p.wins} ${p.wins === 1 ? 'Sieg' : 'Siege'}</span>` : ''}
      ${h && !p.host ? `<button class="x" data-do="kick" data-id="${esc(p.id)}" aria-label="${esc(p.name)} vom Tisch nehmen">✕</button>` : ''}</li>`).join('')}</ul>
      ${h ? '<button class="btn" data-do="bot">Computergegner dazusetzen</button>' : `<p>${esc(view.host)} sucht gleich ein Spiel aus.</p>`}</section>
    <section class="games"><h2>${h ? 'Was spielen wir?' : 'Regeln schon mal lesen'}</h2>${legend()}${gameList(h ? 'pick' : 'rules')}</section>`;
}
function qr() {
  const q = qrcode(0, 'M');
  q.addData(conn.link); q.make();
  return `<div class="qr" role="img" aria-label="QR-Code zum Mitspielen">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>`;
}

// ---------- Spieltisch ----------
const unit = g => g.id === 'busfahrer' ? { p: 'Pkt.', s: 'Schl.', l: 'Liegest.' }[g.opts.unit] : ['poker', 'siebzehnvier'].includes(g.id) ? 'Chips' : 'Pkt.';
function seat(g, i) {
  const s = g.seats[i], p = g.people[i], on = g.turns.includes(i);
  const lives = s.lives !== undefined && !s.out ? `<span class="lives">${s.swim ? '🏊 schwimmt' : '●'.repeat(s.lives)}</span>` : '';
  return `<li class="seat ${on ? 'turn' : ''} ${s.out || s.dim ? 'out' : ''} ${i === g.me ? 'me' : ''}">
    <span class="avatar">${AV[p.av]}${s.dealer ? '<em title="Geber">G</em>' : ''}</span>
    <span class="who">${esc(g.names[i])}<small>${!p.on ? 'offline ' : ''}${[s.n !== undefined && !s.out ? `${s.n} ${s.n === 1 ? 'Karte' : 'Karten'}` : '', s.pts !== undefined ? `${s.pts} ${unit(g)}` : ''].filter(x => x !== '').join(', ')}</small>${lives}</span>
    ${s.tag ? `<span class="tag ${s.good ? 'good' : ''}">${esc(s.tag)}</span>` : ''}
    ${s.cards ? `<span class="mini">${s.cards.map(c => card(c, { small: 1 })).join('')}</span>` : ''}</li>`;
}
function centerItem(x, g) {
  const lab = x.label ? `<p class="lab">${esc(x.label)}</p>` : '';
  switch (x.k) {
    case 'text': return `<div class="say ${x.tone || ''}">${x.big ? `<strong>${esc(x.big)}</strong>` : ''}${x.small ? `<span>${esc(x.small)}</span>` : ''}</div>`;
    case 'pile': return `<div class="pile">${x.under ? card(x.under, { cls: 'under' }) : ''}<div class="stack">${x.n ? Array.from({ length: Math.min(6, Math.ceil(x.n / 3)) }, (_, i) => card('', { style: `--i:${i}` })).join('') : '<div class="card none"></div>'}</div>${lab}</div>`;
    case 'cards': return `<div class="row ${x.cards.length > 5 ? 'many' : ''}"><div class="cs">${x.cards.map(c => card(c, { small: x.small || x.cards.length > 4, cls: `${isNew(c)} ${tsel.includes(c) ? 'sel' : ''}`, act: x.sel && c ? `data-table="${c}"` : '' })).join('')}</div>${lab}</div>`;
    case 'pairs': return `<div class="pairs">${x.pairs.map(p => `<div class="pair">${card(p.a, { cls: `${isNew(p.a)} ${tsel.includes(p.a) ? 'sel' : ''}`, act: x.sel && !p.d ? `data-table="${p.a}"` : '' })}${p.d ? card(p.d, { cls: `def ${isNew(p.d)}` }) : ''}</div>`).join('')}</div>`;
    case 'trick': return x.plays.length ? `<div class="trick">${x.plays.map(t => `<figure class="${x.win === t.p ? 'win' : ''}">${card(t.c, { cls: isNew(t.c), small: x.n > 4 })}<figcaption>${esc(g.names[t.p])}</figcaption></figure>`).join('')}</div>` : `<div class="say"><span>${esc(g.names[g.turns[0]] ?? '')} kommt raus</span></div>`;
    case 'fan': return `<div class="blind">${lab}<div class="cs">${Array.from({ length: x.n }, (_, i) => card('', { act: `data-draw="${x.act}" data-i="${i}"`, style: `--n:${x.n}` })).join('')}</div></div>`;
    case 'pyr': { let i = 0; return `<div class="pyr">${x.rows.map((n, r) => `<div><b>${r + 1}</b>${Array.from({ length: n }, () => { const c = x.cards[i++]; return card(c, { small: 1, cls: isNew(c) }); }).join('')}</div>`).reverse().join('')}</div>`; }
    case 'table': return `<div class="score"><h3>${esc(x.title)}</h3><table>${x.rows.map(r => `<tr>${r.map((c, i) => `<${i ? 'td' : 'th'}>${esc(c)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table></div>`;
    default: return '';
  }
}
function handHtml(g) {
  const h = g.hand, W = Math.min(app.clientWidth || innerWidth, 720) - 24 - (innerHeight < 430 ? 190 : 0), flat = innerHeight < 600;
  if (!h.length) return '';
  const cw = flat ? 54 : h.length <= 5 ? 74 : 62, gap = 25;
  const per = Math.max(1, Math.floor((W - cw) / gap) + 1), rows = Math.ceil(h.length / per), each = Math.ceil(h.length / rows);
  let out = '';
  for (let r = 0; r < rows; r++) {
    const part = h.slice(r * each, (r + 1) * each);
    const step = part.length > 1 ? Math.min(cw + 5, (W - cw) / (part.length - 1)) : 0;
    const left = (W - cw - step * (part.length - 1)) / 2;
    out += part.map((c, i) => {
      const dead = g.playable && !g.playable.includes(c);
      return card(c, { act: `data-hand="${c}" aria-pressed="${sel.includes(c)}"`, cls: `${sel.includes(c) ? 'sel' : ''} ${dead ? 'dead' : ''} ${g.trump?.includes(c) ? 'trumpf' : ''} ${g.fresh?.includes(c) ? 'fresh' : ''} ${isNew(c)}`, style: `left:${(left + i * step).toFixed(1)}px;top:${r * 46}px;width:${cw}px` });
    }).join('');
  }
  return `<div class="hand" style="height:${cw * 1.45 + (rows - 1) * 46}px;width:${W}px">${out}</div>`;
}
const sameRank = a => a.every(c => rank(c) === rank(a[0]));
const ready = a => {
  const [lo, hi] = a.pick || [0, 99], [tl, th] = a.tpick || [0, 99];
  if (a.pick && (sel.length < lo || sel.length > hi || (a.same && sel.length && !sameRank(sel)))) return false;
  if (a.tpick && (tsel.length < tl || tsel.length > th)) return false;
  return !(a.pick && view.game.playable && sel.some(c => !view.game.playable.includes(c)));
};
function table() {
  const g = view.game, G = byId(g.id), busy = !!conn.pending;
  const mine = g.me != null && g.turns.includes(g.me);
  const auto = g.me != null && g.people[g.me].auto && !g.over;
  if (view.shared && g.me !== lastMe) { sel = []; tsel = []; known = new Set(g.hand); lastMe = g.me; }
  const others = g.names.map((_, i) => i).filter(i => i !== g.me);
  // Reihenfolge am Tisch: ab dem Spieler nach mir
  if (g.me != null) others.sort((a, b) => (a - g.me + g.names.length) % g.names.length - (b - g.me + g.names.length) % g.names.length);
  const pass = view.pass;
  const status = pass ? `Gib das Handy an ${pass}.` : view.shared && g.me == null && !g.over ? (g.turns.length ? `${g.turns.map(i => g.names[i]).slice(0, 3).join(', ')} ${g.turns.length > 1 ? 'sind' : 'ist'} dran` : '') : auto ? 'Der Computer spielt gerade für dich.' : g.me == null ? 'Du schaust zu und bist ab dem nächsten Spiel dabei.' : g.hint || (mine ? 'Du bist dran.' : g.turns.length ? `${g.turns.map(i => g.names[i]).slice(0, 3).join(', ')}${g.turns.length > 3 ? ' und andere sind' : g.turns.length > 1 ? ' sind' : ' ist'} dran` : '');
  app.className = 'play';
  app.innerHTML = `
    <header class="bar"><h1>${G.name}</h1><button class="btn slim" data-do="rules" data-game="${g.id}">Regeln</button><button class="btn slim" data-do="menu">Menü</button></header>
    <ul class="seats ${others.length > 4 ? 'dense' : ''}">${others.map(i => seat(g, i)).join('')}</ul>
    <main class="table">${g.center.map(x => centerItem(x, g)).join('')}</main>
    <p class="last">${esc(g.log.at(-1) || '')}</p>
    <section class="mine ${mine || pass ? 'turn' : ''}">
      ${g.me != null ? `<div class="mybar">${view.shared ? `<span><b>${esc(g.names[g.me])}</b></span>` : ''}${myLine(g)}</div>` : ''}
      <p class="status">${esc(status)}</p>
      ${handHtml(g)}
      ${pass ? `<button class="btn primary big" data-do="take">Ich bin ${esc(pass)}, Karten zeigen</button>` : ''}
      ${auto ? '<div class="acts"><button class="btn primary" data-do="self">Selbst weiterspielen</button></div>' : g.actions.length ? `<div class="acts">${g.actions.map((a, i) => `<button class="btn ${a.style || ''}" data-act="${i}" ${busy || !ready(a) ? 'disabled' : ''}>${esc(a.label)}</button>`).join('')}</div>` : ''}
    </section>`;
  known = new Set([...g.hand, ...tableCards(g), ...g.center.flatMap(x => x.k === 'pairs' ? x.pairs.flatMap(p => [p.a, p.d]) : x.k === 'trick' ? x.plays.map(p => p.c) : [])].filter(Boolean));
}
function myLine(g) {
  const s = g.seats[g.me];
  const bits = [s.lives !== undefined ? (s.out ? 'Du bist untergegangen' : s.swim ? '🏊 Du schwimmst' : `Leben ${'●'.repeat(s.lives)}`) : '', s.tag, g.foot].filter(Boolean);
  return bits.map(b => `<span>${esc(b)}</span>`).join('') + (s.pts !== undefined && !g.foot?.includes('Chips') && !g.foot?.includes('bisher') ? `<span>${s.pts} Punkte</span>` : '');
}

// ---------- Blätter ----------
function openSheet(s) { sheet = s; drawSheet(); layer.querySelector('h2')?.focus({ preventScroll: true }); }
function closeSheet() { sheet = null; layer.innerHTML = ''; }
// Einstellungen: ohne Gruppe direkt sichtbar, mit Gruppe zum Aufklappen
function optHtml(o) {
  const cur = sheet.opts[o.id], note = o.note ? `<small>${o.note}</small>` : '';
  if (o.sw) return `<button class="sw" role="switch" aria-checked="${!!cur}" data-opt="${o.id}" data-vi="${cur ? 0 : 1}"><span><b>${o.label}</b>${note}</span><i></i></button>`;
  return `<fieldset class="opt"><legend>${o.label}${note}</legend><div>${o.values.map(([v, l], i) => `<button data-opt="${o.id}" data-vi="${i}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div></fieldset>`;
}
function optionsHtml(G) {
  const groups = [...new Set(G.options.map(o => o.group).filter(Boolean))], keep = G.options.filter(o => o.id === 'laps').map(o => o.id);
  const same = p => G.options.every(o => keep.includes(o.id) || p.opts[o.id] === sheet.opts[o.id]);
  return `${G.presets ? `<h3>Welche Regeln?</h3><div class="presets">${G.presets.map((p, i) => `<button data-preset="${i}" class="${same(p) ? 'on' : ''}" aria-pressed="${same(p)}"><b>${p.name}</b><small>${p.note}</small></button>`).join('')}</div>` : ''}
    ${G.options.filter(o => !o.group).map(optHtml).join('')}
    ${groups.length ? `<h3>Sonderregeln einzeln</h3><div class="groups">${groups.map(n => { const os = G.options.filter(o => o.group === n), sws = os.filter(o => o.sw || o.values[0][1] === 'Aus'), on = sws.filter(o => sheet.opts[o.id]).length; return `<details data-k="${n}"><summary>${n}${sws.length ? `<small>${on} von ${sws.length} an</small>` : ''}</summary><div>${os.map(optHtml).join('')}</div></details>`; }).join('')}</div>` : ''}`;
}
// Im laufenden Spiel: was der Gastgeber eingestellt hat
function activeRules(G, opts) {
  const val = o => o.values.find(v => v[0] === (opts[o.id] ?? o.def));
  const on = G.options.filter(o => val(o) && val(o)[1] !== 'Aus');
  if (!on.length) return '';
  const groups = [...new Set(on.map(o => o.group || ''))];
  return `<section class="active"><h3>So spielt ihr gerade</h3>${groups.map(n => `<p>${n ? `<b>${n}:</b> ` : ''}${on.filter(o => (o.group || '') === n).map(o => o.sw ? o.label : `${o.label.replace(/\?$/, '')}: ${val(o)[1]}`).join(', ')}</p>`).join('')}</section>`;
}
function drawSheet() {
  const g = view?.game, h = conn?.isHost;
  let body = '', closable = true;
  if (sheet.kind === 'rules' || sheet.kind === 'pick') {
    const G = byId(sheet.game);
    const n = view?.players.length || 0, d = G.min - n;
    const rules = `<div class="rules">${G.rules.map(([t, x]) => `<h3>${t}</h3><p>${x}</p>`).join('')}</div>`;
    const facts = `<p class="facts"><span class="disc ${G.piste}">${G.min}–${G.max}</span>${PISTE[G.piste]}, ${G.min} bis ${G.max} Spieler, etwa ${G.time.replace('Min.', 'Minuten')}</p>`;
    if (sheet.kind === 'rules') body = `<h2 tabindex="-1">${G.name}</h2>${facts}${view?.game?.id === G.id ? activeRules(G, view.game.opts) : ''}${rules}`;
    else body = `<h2 tabindex="-1">${G.name}</h2><p>${G.tagline}</p>${facts}
      ${optionsHtml(G)}
      ${d > 0 ? `<p class="note">Es ${d === 1 ? 'fehlt noch einer' : `fehlen noch ${d}`}. Lass jemanden scannen oder setz einen Computergegner dazu.</p><button class="btn big" data-do="bot">Computergegner dazusetzen</button>` : n > G.max ? `<p class="note">Ihr seid ${n}, hier passen höchstens ${G.max} an den Tisch.</p>` : '<button class="btn primary big" data-do="start">Karten geben</button>'}
      <details data-k="rules"><summary>Regeln lesen</summary>${rules}</details>`;
  } else if (sheet.kind === 'choose') {
    const st = sheet.steps[sheet.v.length];
    const peek = ['bid', 'raise'].includes(sheet.out.a) ? `<div class="cs">${g.hand.map(c => card(c, { small: 1 })).join('')}</div>` : '';
    body = `<h2 tabindex="-1">${esc(st.title)}</h2>${peek}<div class="choices ${st.grid ? 'grid' : ''}">${st.opts.map(([, l], i) => `<button class="btn ${/[♥♦]/.test(l) ? 'redtxt' : ''}" data-choice="${i}">${esc(l)}</button>`).join('')}</div>`;
  } else if (sheet.kind === 'over') {
    closable = false;
    const o = g.over;
    body = `<h2 tabindex="-1">${esc(o.title)}</h2><ol class="result">${o.rows.map(r => `<li class="${o.winners.includes(r.p) ? 'win' : ''}"><span class="avatar">${AV[g.people[r.p].av]}</span><span class="who">${esc(g.names[r.p])}</span><span>${esc(r.text)}</span></li>`).join('')}</ol>
      ${h ? '<button class="btn primary big" data-do="again">Nochmal</button><button class="btn big" data-do="lobby">Anderes Spiel</button>' : `<p>${esc(view.host)} entscheidet, wie es weitergeht.</p><button class="btn big" data-do="leave">Vom Tisch aufstehen</button>`}`;
  } else if (sheet.kind === 'menu') {
    body = `<h2 tabindex="-1">Menü</h2>
      ${h ? `<h3>Noch jemand will mitspielen?</h3><div class="invite small">${qr()}<p>Wer jetzt scannt, schaut zu und ist ab dem nächsten Spiel dabei.</p></div>
        <h3>Jemand ist weg?</h3><p>Lass den Computer übernehmen, bis er wieder da ist.</p><ul class="people">${view.players.filter(p => !p.bot).map(p => `<li class="${p.on ? '' : 'off'}"><span class="avatar">${AV[p.av]}</span><span class="who">${esc(p.name)}<small>${p.local ? 'an diesem Handy' : p.on ? 'verbunden' : 'nicht verbunden'}</small></span><button class="btn slim" data-do="auto" data-id="${esc(p.id)}">${p.auto ? 'Wieder selbst spielen' : 'Computer übernimmt'}</button></li>`).join('')}</ul>` : ''}
      ${g.last ? `<h3>Letzter Stich</h3>${centerItem(g.last, g)}` : ''}
      <h3>Zuletzt passiert</h3><ul class="log">${g.log.slice(-10).reverse().map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${h ? '<button class="btn danger big" data-do="abort">Spiel abbrechen</button>' : '<button class="btn danger big" data-do="leave">Vom Tisch aufstehen</button>'}`;
  } else if (sheet.kind === 'local') {
    body = `<h2 tabindex="-1">Mitspieler an diesem Handy</h2><p>Ihr gebt das Handy nach jedem Zug weiter. Erst nach einem Tipp erscheinen die Karten.</p><form id="localform" class="localform"><label for="lname">Name</label><input id="lname" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="done"><button class="btn primary big">Dazusetzen</button></form>`;
  } else if (sheet.kind === 'ask') {
    body = `<h2 tabindex="-1">${esc(sheet.title)}</h2><p>${esc(sheet.text)}</p><button class="btn danger big" data-do="yes">${esc(sheet.yes)}</button>`;
  }
  const top = layer.querySelector('.sheet')?.scrollTop || 0, open = [...layer.querySelectorAll('details[open]')].map(d => d.dataset.k);
  layer.innerHTML = `<div class="shade" ${closable ? 'data-do="close"' : ''}></div><div class="sheet" role="dialog" aria-modal="true">${closable ? '<button class="x" data-do="close" aria-label="Schließen">✕</button>' : ''}${body}</div>`;
  layer.querySelector('.sheet').scrollTop = top;
  layer.querySelectorAll('details').forEach(d => { d.open = open.includes(d.dataset.k); });
}
const ask = (title, text, yes, fn) => openSheet({ kind: 'ask', title, text, yes, fn });

let toastTimer;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 3200); }
function banner() {
  if (conn?.pending && Date.now() - conn.sentAt > 2000) { const e = $('.status'); if (e) e.textContent = 'Zug wird gesendet …'; }
  // Ohne Mitspieler übers Netz ist eine fehlende Verbindung egal
  const alone = conn?.isHost && view && !view.players.some(p => !p.host && !p.bot && !p.local);
  const msg = !conn || !view || alone ? '' : !online || !navigator.onLine ? 'Keine Verbindung. Ich versuche es weiter …' : conn.hostAway ? `${view.host} ist gerade nicht erreichbar. Ist die Seite dort noch offen?` : '';
  document.body.classList.toggle('offline', !!msg);
  document.body.dataset.banner = msg;
}
setInterval(banner, 1000);
addEventListener('offline', banner);
addEventListener('online', banner);

// Bildschirm anlassen: schläft das Handy des Gastgebers ein, steht das Spiel
let lock = null;
async function keepAwake() {
  if (!conn || document.hidden || (lock && !lock.released)) return;
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* nicht unterstützt */ }
}
document.addEventListener('visibilitychange', keepAwake);

// ---------- Eingaben ----------
function send(a) {
  sel = []; tsel = [];
  closeSheet();
  conn.act(a);
  if (conn.pending) table();
}
function trigger(i) {
  const a = view.game.actions[i];
  if (!a || !ready(a) || conn.pending) return;
  const out = { a: a.id, cards: [...sel], table: [...tsel] };
  if (a.v) out.v = a.v;
  const steps = (a.choose || []).filter(s => !s.ifRank || sel.some(c => rank(c) === s.ifRank));
  if (steps.length) openSheet({ kind: 'choose', steps, v: [], out }); else send(out);
}
function tapHand(c) {
  const g = view.game, acts = g.actions.filter(a => a.pick);
  if (!acts.length || g.people[g.me].auto) return;
  if (g.playable && !g.playable.includes(c)) { toast(g.why || 'Die Karte passt gerade nicht.'); return; }
  const max = Math.max(...acts.map(a => a.pick[1]));
  if (sel.includes(c)) {
    // Zweiter Tipp spielt die Karte, wenn es nur eine Möglichkeit gibt
    if (max === 1 && acts.length === 1 && !acts[0].tpick && ready(acts[0])) { trigger(g.actions.indexOf(acts[0])); return; }
    sel = sel.filter(x => x !== c);
  } else {
    if (acts.every(a => a.same) && sel.length && rank(sel[0]) !== rank(c)) sel = [];
    sel.push(c);
    if (sel.length > max) sel.shift();
  }
  table();
}
// Nach dem Schließen von Regeln oder Menü das Ergebnis wieder zeigen, sonst fehlt der Weg weiter
function dismiss() { closeSheet(); if (view?.game?.over) openSheet({ kind: 'over' }); }
const DO = {
  close: dismiss,
  rules: e => openSheet({ kind: 'rules', game: e.dataset.game }),
  pick: e => openSheet({ kind: 'pick', game: e.dataset.game, opts: { ...defaults(byId(e.dataset.game)), ...(store.get('hk_opts') || {})[e.dataset.game] } }),
  menu: () => openSheet({ kind: 'menu' }),
  bot: () => conn.addBot(),
  local: () => { openSheet({ kind: 'local' }); $('#lname').focus(); },
  take: () => conn.take(),
  kick: e => { const p = view.players.find(x => x.id === e.dataset.id); if (p.bot || p.local) conn.remove(p.id); else ask(`${p.name} vom Tisch nehmen?`, 'Die Person kann mit demselben Handy nicht wieder an diesen Tisch.', 'Vom Tisch nehmen', () => conn.remove(p.id)); },
  auto: e => conn.toggleAuto(e.dataset.id),
  self: () => conn.self(),
  start: () => {
    const { game, opts } = sheet;
    store.set('hk_opts', { ...store.get('hk_opts'), [game]: opts });
    try { closeSheet(); conn.start(game, opts); } catch (e) { toast(e.message); }
  },
  again: () => { try { closeSheet(); conn.again(); } catch (e) { conn.toLobby(); toast(e.message); } },
  lobby: () => { closeSheet(); conn.toLobby(); },
  abort: () => ask('Spiel abbrechen?', 'Die laufende Runde ist dann weg, alle bleiben am Tisch.', 'Spiel abbrechen', () => conn.toLobby()),
  yes: () => { const f = sheet.fn; closeSheet(); f(); },
  leave: () => {
    if (conn?.isHost) ask('Tisch auflösen?', 'Alle Mitspieler fliegen raus und der QR-Code gilt nicht mehr.', 'Tisch auflösen', () => { conn.close(); conn = null; view = null; home(); banner(); });
    else {
      const go = () => { conn?.leave(); conn = null; view = null; store.set('hk_joined', null); closeSheet(); history.replaceState(null, '', location.pathname); home(); banner(); };
      if (view) ask('Vom Tisch aufstehen?', 'Zum Zurückkommen musst du den QR-Code noch einmal scannen.', 'Aufstehen', go); else go();
    }
  },
  resume: () => openTable(savedHost()),
  share: async () => {
    const d = { title: 'Hüttenkarten', text: 'Setz dich an den Tisch:', url: conn.link };
    try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(conn.link); toast('Link kopiert.'); } } catch (e) { if (e.name !== 'AbortError') toast('Der Link konnte nicht kopiert werden.'); }
  },
};
document.addEventListener('click', ev => {
  const e = ev.target.closest('[data-do],[data-act],[data-hand],[data-table],[data-draw],[data-choice],[data-opt],[data-preset],[data-av]');
  if (!e || e.disabled) return;
  const d = e.dataset;
  if (d.do) DO[d.do]?.(e);
  else if (d.act) trigger(+d.act);
  else if (d.hand) tapHand(d.hand);
  else if (d.table) { tsel = tsel.includes(d.table) ? [] : [d.table]; table(); }
  else if (d.draw) { if (!conn.pending && view.game.turns.includes(view.game.me)) send({ a: d.draw, i: +d.i }); }
  else if (d.choice) {
    sheet.v.push(sheet.steps[sheet.v.length].opts[+d.choice][0]);
    if (sheet.v.length === sheet.steps.length) send({ ...sheet.out, v: sheet.v }); else drawSheet();
  } else if (d.opt) { const o = byId(sheet.game).options.find(x => x.id === d.opt); sheet.opts[d.opt] = o.values[+d.vi][0]; drawSheet(); }
  else if (d.preset) { const G = byId(sheet.game), laps = sheet.opts.laps; sheet.opts = { ...G.presets[+d.preset].opts, laps }; drawSheet(); }
  else if (d.av) { me.av = +d.av; document.querySelectorAll('.av').forEach((b, i) => { b.classList.toggle('on', i === me.av); b.setAttribute('aria-pressed', i === me.av); }); }
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  if (ev.target.id === 'localform') {
    const name = $('#lname').value.trim();
    if (!name) { toast('Wie heißt der Mitspieler?'); return; }
    const free = AV.slice(0, 12).map((_, i) => i).filter(i => !view.players.some(p => p.av === i));
    try { closeSheet(); conn.addLocal(name, free[0] ?? 0); } catch (e) { toast(e.message); }
    return;
  }
  if (saveMe()) { if (target()) joinTable(); else { forgetHost(); openTable(); } }
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && sheet && sheet.kind !== 'over') dismiss(); });
addEventListener('resize', () => { if (view?.game) table(); });
addEventListener('hashchange', () => location.reload());

// Die Seite bleibt auf dem Handy gespeichert und startet dann auch ohne Internet
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.ready.then(() => { document.body.classList.add('saved'); navigator.storage?.persist?.().catch(() => {}); });
  // Neue Version: sofort übernehmen, aber nie mitten im Spiel oder beim Tippen
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !conn && !sheet && document.activeElement?.tagName !== 'INPUT') location.reload(); });
}

// Nach dem Neuladen direkt zurück an den Tisch (Module laufen erst nach dem Parsen, die Bibliotheken sind dann da)
{
  const t = target();
  if (t && me.name && store.get('hk_joined') === t.room) joinTable();
  else if (!t && Date.now() - savedHost()?.v < 24 * 3600e3) openTable(savedHost());
  else home();
}
