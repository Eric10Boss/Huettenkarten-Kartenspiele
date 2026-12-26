import { deck, rank, suit, val, isRed, SUIT_NAME, SUIT_SIGN, cardName, need, log, finish, range, rnd, pick } from '../cards.js';

const UNIT = { s: ['Schluck', 'Schlucke'], l: ['Liegestütz', 'Liegestütze'], p: ['Punkt', 'Punkte'] };
const u = (s, n) => `${n} ${UNIT[s.opts.unit][n === 1 ? 0 : 1]}`;
const Q = ['Rot oder schwarz?', 'Höher oder tiefer?', 'Innen oder außen?', 'Welche Farbe?'];
const flip = s => { if (!s.deck.length) s.deck = deck('2'); return s.deck.pop(); };
const others = (s, p) => range(s.n).filter(q => q !== p).map(q => [q, s.names[q]]);

function answers(s) {
  if (s.phase === 'bus') return [['hi', 'Höher'], ['lo', 'Tiefer']];
  return [[['r', 'Rot'], ['b', 'Schwarz']], [['hi', 'Höher'], ['lo', 'Tiefer']], [['in', 'Innen'], ['out', 'Außen']], [...'CSHD'].map(x => [x, `${SUIT_SIGN[x]} ${SUIT_NAME[x]}`])][s.q];
}
function right(s, h, c, g) {
  const v = val(c);
  if (s.q === 0) return (g === 'r') === isRed(c);
  if (s.q === 1) return g === 'hi' ? v > val(h[0]) : v < val(h[0]);
  if (s.q === 2) { const [a, b] = [val(h[0]), val(h[1])].sort((x, y) => x - y); return g === 'in' ? v > a && v < b : v < a || v > b; }
  return g === suit(c);
}
function after(s) {
  s.turn = (s.turn + 1) % s.n;
  if (s.turn === s.first) s.q++;
  if (s.q < 4) return;
  s.phase = 'pyramid'; s.last = null; s.open = 0;
  s.pyr = range(10).map(() => flip(s));
  s.auto = { ms: 3000 };
}
const rowOf = i => i < 4 ? 1 : i < 7 ? 2 : i < 9 ? 3 : 4;

export default {
  id: 'busfahrer', name: 'Busfahrer', min: 2, max: 10, piste: 'blau', time: '15 Min.',
  tagline: 'Der Klassiker nach der letzten Abfahrt.',
  options: [{ id: 'unit', label: 'Gespielt wird um', values: [['p', 'Punkte'], ['s', 'Schlucke'], ['l', 'Liegestütze']], def: 'p' }],
  rules: [
    ['Ziel', 'Sammle so wenig wie möglich ein und werde nicht der Busfahrer. Ob es um Punkte, Schlucke (gern Skiwasser) oder Liegestütze geht, stellt ihr vorher ein.'],
    ['Teil 1: Raten', 'Jeder bekommt reihum vier Karten und rät vorher: rot oder schwarz, höher oder tiefer, innen oder außen, welche Farbe. Falsch: Du bekommst 1, 2, 3 oder 4. Richtig: Du verteilst so viele. Gleicher Wert gilt als falsch.'],
    ['Teil 2: Pyramide', 'Zehn Karten werden nacheinander aufgedeckt. Hast du den gleichen Wert, wirst du die Karte los und verteilst so viele, wie die Reihe zählt: unten 1, an der Spitze 4.'],
    ['Teil 3: Busfahrt', 'Wer jetzt noch die meisten Karten hat, fährt Bus. Er muss viermal hintereinander richtig „höher“ oder „tiefer“ raten. Bei jedem Fehler gibt es eins drauf und er fängt von vorne an.'],
  ],
  init(n, opts) {
    const s = { n, opts, fin: [], deck: deck('2'), hands: range(n).map(() => []), got: Array(n).fill(0), phase: 'ask', q: 0, turn: rnd(n), give: {}, last: null };
    s.first = s.turn;
    return s;
  },
  turns: s => Object.keys(s.give).length ? Object.keys(s.give).map(Number) : [s.turn],
  act(s, p, a) {
    if (a.a === 'give') {
      const g = s.give[p], q = a.v?.[0];
      need(g, 'Du darfst gerade nichts verteilen.');
      need(Number.isInteger(q) && q >= 0 && q < s.n && q !== p, 'Such einen Mitspieler aus.');
      s.got[q] += g;
      delete s.give[p];
      log(s, `${s.names[p]} gibt ${s.names[q]} ${u(s, g)}.`);
      s.note = `${s.names[q]} bekommt ${u(s, g)} von ${s.names[p]}`;
      if (!Object.keys(s.give).length) { if (s.phase === 'ask') after(s); else s.auto = { ms: 2000 }; }
      return;
    }
    need(a.a === 'guess' && s.turn === p && !Object.keys(s.give).length && s.phase !== 'pyramid', 'Du bist nicht dran.');
    const g = a.v?.[0];
    need(answers(s).some(o => o[0] === g), 'Such eine Antwort aus.');
    s.note = '';
    if (s.phase === 'ask') {
      const c = flip(s), ok = right(s, s.hands[p], c, g), n = s.q + 1;
      s.hands[p].push(c);
      s.last = { p, c, ok };
      log(s, `${s.names[p]} zieht ${cardName(c)}: ${ok ? `richtig, verteilt ${u(s, n)}` : `falsch, bekommt ${u(s, n)}`}.`);
      if (ok) s.give[p] = n;
      else { s.got[p] += n; s.note = `${s.names[p]} bekommt ${u(s, n)}`; s.auto = { ms: 1900 }; }
      return;
    }
    const c = flip(s), prev = s.bus.at(-1);
    const ok = g === 'hi' ? val(c) > val(prev) : val(c) < val(prev);
    s.bus.push(c); s.tries++;
    if (ok && s.bus.length === 5) { s.arrived = true; log(s, `${s.names[p]} ist am Ziel!`); s.auto = { ms: 2500 }; return; }
    if (!ok) { s.got[p]++; s.crash = true; s.note = `${cardName(c)} – falsch! ${u(s, 1)} und zurück zum Start`; log(s, `${s.names[p]} liegt falsch und bekommt ${u(s, 1)}.`); s.auto = { ms: 2300 }; }
  },
  auto(s) {
    if (s.arrived) {
      const order = s.order = range(s.n).sort((a, b) => s.got[a] - s.got[b]);
      const win = order.filter(p => s.got[p] === s.got[order[0]]);
      finish(s, `Endstation! ${s.names[s.turn]} war Busfahrer`, order.map(p => ({ p, text: u(s, s.got[p]) + (p === s.turn ? ', Busfahrer' : '') })), win);
      return;
    }
    if (s.phase === 'ask') { s.note = ''; s.last = null; after(s); return; }
    if (s.phase === 'bus') { s.rides = (s.rides || 1) + 1; s.bus = [flip(s)]; s.crash = false; s.note = ''; return; }
    s.note = '';
    if (s.open >= 10) {
      const max = Math.max(...s.hands.map(h => h.length));
      s.turn = pick(range(s.n).filter(p => s.hands[p].length === max));
      s.phase = 'bus'; s.bus = [flip(s)]; s.tries = 0;
      log(s, `${s.names[s.turn]} ist der Busfahrer!`);
      return;
    }
    const c = s.pyr[s.open], w = rowOf(s.open);
    s.open++;
    for (const p of range(s.n)) {
      const m = s.hands[p].filter(x => rank(x) === rank(c)).length;
      if (!m) continue;
      s.hands[p] = s.hands[p].filter(x => rank(x) !== rank(c));
      s.give[p] = w * m;
      log(s, `${s.names[p]} hat ${cardName(c).split(' ')[1]} und verteilt ${u(s, w * m)}.`);
    }
    if (!Object.keys(s.give).length) s.auto = { ms: 1900 };
  },
  view(s, p) {
    const g = p != null && s.give[p];
    const giving = Object.keys(s.give).length > 0;
    const my = p === s.turn && !giving && s.phase !== 'pyramid' && !s.crash && !s.arrived;
    const actions = [];
    if (g && s.n === 2) actions.push({ id: 'give', v: [1 - p], label: `${s.names[1 - p]} ${u(s, g)} geben`, style: 'primary' });
    else if (g) actions.push({ id: 'give', label: `${u(s, g)} verteilen`, style: 'primary', choose: [{ title: `Wer bekommt ${u(s, g)}?`, opts: others(s, p) }] });
    if (my) for (const [v, label] of answers(s)) actions.push({ id: 'guess', v: [v], label, style: 'primary' });
    const center = [];
    if (s.phase === 'ask') {
      if (s.last?.p === s.turn && !s.last.ok) center.push({ k: 'text', big: 'Falsch!', small: `${s.names[s.turn]} hat danebengelegen`, tone: 'bad' });
      else center.push({ k: 'text', big: giving ? 'Richtig!' : Q[s.q], tone: giving ? 'good' : '', small: giving ? `${s.names[s.turn]} hat richtig geraten` : `${s.names[s.turn]} rät` });
      center.push({ k: 'cards', cards: s.hands[s.turn].length ? s.hands[s.turn] : [''], label: `Karten von ${s.names[s.turn]}` });
    } else if (s.phase === 'pyramid') center.push({ k: 'pyr', cards: s.pyr.map((c, i) => i < s.open ? c : ''), rows: [4, 3, 2, 1] });
    else {
      center.push({ k: 'text', big: s.arrived ? 'Geschafft!' : 'Busfahrt', small: `${s.names[s.turn]} fährt: Karte ${Math.min(4, s.bus.length)} von 4, Fahrt Nr. ${s.rides || 1}`, tone: s.arrived ? 'good' : s.crash ? 'bad' : '' });
      center.push({ k: 'cards', cards: [...s.bus, ...Array(Math.max(0, 5 - s.bus.length)).fill('')] });
    }
    if (s.note) center.push({ k: 'text', big: '', small: s.note });
    return {
      seats: range(s.n).map(i => ({ n: s.phase === 'bus' ? undefined : s.hands[i].length, tag: s.phase === 'bus' && i === s.turn ? 'Bus' : s.give[i] ? 'verteilt' : '', pts: s.got[i] })),
      center, actions, hand: p == null || s.phase === 'bus' ? [] : s.hands[p],
      foot: p == null ? '' : `Du hast bisher ${u(s, s.got[p])}`, hint: '',
    };
  },
  bot(s, p) {
    if (s.give[p]) return { a: 'give', v: [pick(others(s, p))[0]] };
    const h = s.hands[p];
    let v = pick(answers(s))[0];
    if (s.phase === 'bus') v = val(s.bus.at(-1)) < 6 ? 'hi' : 'lo';
    else if (s.q === 1) v = val(h[0]) < 6 ? 'hi' : 'lo';
    else if (s.q === 2) v = Math.abs(val(h[0]) - val(h[1])) > 6 ? 'in' : 'out';
    return { a: 'guess', v: [v] };
  },
};
