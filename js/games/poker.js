import { deck, rank, val, RANKS, RANK_NAME, need, log, finish, range, rnd, sum } from '../cards.js';

// Handwert als vergleichbare Zahl; die ersten Stellen sind die Kategorie
function five(cs) {
  const v = cs.map(val).sort((a, b) => b - a);
  const cnt = {};
  v.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; });
  const g = Object.entries(cnt).map(([x, n]) => [n, +x]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const flush = cs.length === 5 && cs.every(c => c[0] === cs[0][0]);
  let hi = g.length === 5 && v[0] - v[4] === 4 ? v[0] : -1;
  if (g.length === 5 && v[0] === 12 && v[1] === 3) hi = 3; // A-2-3-4-5
  const cat = flush && hi >= 0 ? 8 : g[0][0] === 4 ? 7 : g[0][0] === 3 && g[1]?.[0] === 2 ? 6 : flush ? 5 : hi >= 0 ? 4 : g[0][0] === 3 ? 3 : g[0][0] === 2 && g[1]?.[0] === 2 ? 2 : g[0][0] === 2 ? 1 : 0;
  const kick = hi >= 0 ? [hi, 0, 0, 0, 0] : g.flatMap(([n, x]) => Array(n).fill(x));
  while (kick.length < 5) kick.push(0);
  return kick.reduce((a, x) => a * 13 + x, cat);
}
export function best(cs) {
  if (cs.length <= 5) return five(cs);
  let m = 0;
  cs.forEach((_, i) => { m = Math.max(m, best(cs.filter((_, j) => j !== i))); });
  return m;
}
const CAT = ['Höchste Karte', 'Ein Paar', 'Zwei Paare', 'Drilling', 'Straße', 'Flush', 'Full House', 'Vierling', 'Straight Flush'];
const catOf = v => CAT[Math.floor(v / 13 ** 5)];
// Handwert in Worten, z. B. „Paar Könige“
function describe(v) {
  const k = []; for (let i = 0, x = v; i < 5; i++) { k.unshift(x % 13); x = Math.floor(x / 13); }
  const one = i => RANK_NAME[RANKS[k[i]]], many = i => ({ Bube: 'Buben', Dame: 'Damen', 'König': 'Könige', Ass: 'Asse' })[one(i)] || `${one(i)}er`;
  return [`Höchste Karte ${one(0)}`, `Paar ${many(0)}`, `Zwei Paare: ${many(0)} und ${many(2)}`, `Drilling ${many(0)}`, `Straße bis ${one(0)}`, `Flush bis ${one(0)}`, `Full House: ${many(0)} und ${many(3)}`, `Vierling ${many(0)}`, `Straight Flush bis ${one(0)}`][Math.floor(v / 13 ** 5)];
}
const live = s => range(s.n).filter(p => s.hands[p].length && !s.folded[p]);
const can = s => live(s).filter(p => s.chips[p] > 0);
const nxt = (s, p, ok) => { for (let k = 1; k <= s.n; k++) { const q = (p + k) % s.n; if (ok(q)) return q; } return null; };
const put = (s, p, x) => { x = Math.min(x, s.chips[p]); s.chips[p] -= x; s.bet[p] += x; s.total[p] += x; };

function start(s) {
  s.no++;
  const blind = 10 * 2 ** (s.opts.up ? Math.floor((s.no - 1) / s.opts.up) : 0);
  const inn = p => s.chips[p] > 0;
  const d = deck('2');
  s.hands = range(s.n).map(p => inn(p) ? d.splice(-2) : []);
  s.deck = d; s.board = []; s.folded = Array(s.n).fill(false); s.bet = Array(s.n).fill(0); s.total = Array(s.n).fill(0); s.acted = Array(s.n).fill(false);
  s.res = null; s.did = Array(s.n).fill('');
  s.btn = nxt(s, s.btn, inn);
  const two = live(s).length === 2;
  const sb = two ? s.btn : nxt(s, s.btn, inn), bb = nxt(s, sb, inn);
  put(s, sb, blind); put(s, bb, blind * 2);
  s.did[sb] = `Blind ${blind}`; s.did[bb] = `Blind ${blind * 2}`;
  s.big = blind * 2; s.cur = s.big; s.inc = s.big;
  s.turn = bb;
  progress(s);
}
function progress(s) {
  if (live(s).length === 1) return showdown(s);
  const q = nxt(s, s.turn, p => can(s).includes(p) && (!s.acted[p] || s.bet[p] < s.cur));
  // Wer allein noch Chips hat und schon mitgegangen ist, muss nichts mehr entscheiden
  const rival = q === null ? 0 : Math.max(...live(s).filter(p => p !== q).map(p => s.bet[p]));
  if (q !== null && !(can(s).length === 1 && s.bet[q] >= rival)) { s.turn = q; return; }
  s.turn = null;
  s.auto = { ms: 1300 };
}
function showdown(s) {
  const L = live(s), show = L.length > 1;
  const score = {};
  if (show) for (const p of L) score[p] = best([...s.hands[p], ...s.board]);
  const won = Array(s.n).fill(0);
  const levels = [...new Set(L.map(p => s.total[p]))].sort((a, b) => a - b);
  let prev = 0;
  for (const [i, lv] of levels.entries()) {
    const top = i === levels.length - 1 ? Infinity : lv; // gefoldete Mehreinsätze gehen in den letzten Topf
    const pot = sum(s.total.map(t => Math.max(0, Math.min(t, top) - prev)));
    const el = L.filter(p => s.total[p] >= lv);
    const m = show ? Math.max(...el.map(p => score[p])) : 0;
    const w = show ? el.filter(p => score[p] === m) : el;
    w.forEach((p, j) => { won[p] += Math.floor(pot / w.length) + (j < pot % w.length ? 1 : 0); });
    prev = lv;
  }
  won.forEach((x, p) => { s.chips[p] += x; });
  const w = L.filter(p => won[p] - s.total[p] > 0 || (L.length === 1));
  const W = w.length ? w : L;
  const tight = p => L.some(q => !W.includes(q) && describe(score[q]) === describe(score[p]));
  const how = p => show ? `${describe(score[p])}${tight(p) ? ' und die bessere Beikarte' : ''}` : 'Alle anderen haben gepasst';
  const split = W.length > 1 && W.every(p => won[p] === won[W[0]] && score[p] === score[W[0]]);
  const text = split ? ['Geteilter Topf', `${W.map(p => s.names[p]).join(' und ')} bekommen je ${won[W[0]]}: ${how(W[0])}`]
    : [`${s.names[W[0]]} gewinnt ${won[W[0]]}`, how(W[0]), ...W.slice(1).map(p => `${s.names[p]} gewinnt ${won[p]}: ${how(p)}`)];
  s.res = { won, show, text, hand: show ? Object.fromEntries(L.map(p => [p, catOf(score[p])])) : {} };
  log(s, split ? `${text[1]}.` : `${text[0]}: ${text[1]}.`);
  if (!split) text.slice(2).forEach(t => log(s, `${t}.`));
  const bust = range(s.n).filter(p => s.hands[p].length && !s.chips[p]).sort((a, b) => s.total[a] - s.total[b]);
  s.outs.push(...bust);
  s.turn = null;
  s.auto = { ms: show ? 8000 : 3500 };
}

export default {
  id: 'poker', name: 'Poker', min: 2, max: 9, piste: 'schwarz', time: '30+ Min.',
  tagline: 'Texas Hold’em um Spielchips. Bluffen erwünscht.',
  options: [{ id: 'up', label: 'Blinds verdoppeln', values: [[5, 'alle 5 Hände'], [10, 'alle 10 Hände'], [0, 'nie']], def: 5 }],
  rules: [
    ['Ziel', 'Gewinne alle Chips. Jeder startet mit 1000. Es geht nur um Spielchips.'],
    ['So geht’s', 'Jeder bekommt 2 verdeckte Karten. In die Mitte kommen nach und nach 5 offene Karten: erst 3, dann 1, dann 1. Vor jedem Schritt wird gesetzt. Deine beste Hand aus 5 von 7 Karten zählt.'],
    ['Setzen', 'Mitgehen heißt den aktuellen Einsatz zahlen, Erhöhen heißt mehr setzen, Passen heißt aussteigen. Zwei Spieler müssen vorab die Blinds setzen.'],
    ['Rangfolge', 'Von schwach nach stark: Höchste Karte, Ein Paar, Zwei Paare, Drilling, Straße (5 in Folge), Flush (5 einer Farbe), Full House (Drilling + Paar), Vierling, Straight Flush.'],
    ['All-in', 'Du kannst immer mit allem gehen, was du hast. Dann gewinnst du von jedem höchstens so viel, wie du selbst gesetzt hast.'],
    ['Ende', 'Wer keine Chips mehr hat, ist raus. Der Letzte gewinnt.'],
  ],
  init(n, opts) { return { n, opts, fin: [], chips: Array(n).fill(1000), no: 0, btn: rnd(n), outs: [], hands: [] }; },
  begin(s) { start(s); },
  turns: s => s.turn === null ? [] : [s.turn],
  act(s, p, a) {
    need(s.turn === p, 'Du bist nicht dran.');
    const call = s.cur - s.bet[p];
    if (a.a === 'fold') { s.folded[p] = true; s.did[p] = 'passt'; log(s, `${s.names[p]} passt.`); }
    else if (a.a === 'call') {
      put(s, p, call);
      s.did[p] = !call ? 'schiebt' : s.chips[p] ? 'geht mit' : 'All-in';
      log(s, `${s.names[p]} ${s.did[p] === 'All-in' ? 'ist All-in' : s.did[p]}.`);
    } else if (a.a === 'raise') {
      need(can(s).some(q => q !== p), 'Alle anderen sind schon All-in.');
      const to = a.v?.[0], max = s.bet[p] + s.chips[p];
      need(Number.isInteger(to) && to <= max && to > s.cur && (to >= s.cur + s.inc || to === max), 'Dieser Einsatz geht nicht.');
      put(s, p, to - s.bet[p]);
      s.inc = Math.max(s.inc, to - s.cur); s.cur = to;
      s.acted = s.acted.map(() => false);
      s.did[p] = s.chips[p] ? `erhöht auf ${to}` : `All-in ${to}`;
      log(s, `${s.names[p]} ${s.chips[p] ? s.did[p] : `geht All-in mit ${to}`}.`);
    } else need(false, 'Das geht nicht.');
    s.acted[p] = true;
    progress(s);
  },
  auto(s) {
    if (s.res) {
      const a = range(s.n).filter(p => s.chips[p] > 0);
      if (a.length > 1) return start(s);
      s.order = [a[0], ...[...s.outs].reverse()];
      finish(s, `${s.names[a[0]]} gewinnt`, s.order.map((p, i) => ({ p, text: `Platz ${i + 1}` })), [a[0]]);
      return;
    }
    if (s.board.length === 5) return showdown(s);
    s.board.push(...s.deck.splice(s.board.length ? -1 : -3));
    s.bet = s.bet.map(() => 0); s.cur = 0; s.inc = s.big;
    s.acted = s.acted.map(() => false);
    s.did = s.did.map((d, p) => s.folded[p] ? 'passt' : d.startsWith('All-in') ? 'All-in' : '');
    s.turn = s.btn;
    if (can(s).length <= 1) { s.turn = null; s.auto = { ms: 1500 }; } else progress(s);
  },
  view(s, p) {
    const actions = [], pot = sum(s.total);
    if (p != null && s.turn === p) {
      const call = Math.min(s.cur - s.bet[p], s.chips[p]), max = s.bet[p] + s.chips[p];
      actions.push({ id: 'fold', label: 'Passen' }, { id: 'call', label: call ? `Mitgehen (${call})` : 'Schieben', style: 'primary' });
      const lo = s.cur + s.inc, after = pot + call;
      const opts = [];
      const add = (x, l) => { x = Math.round(x / 10) * 10; if (x >= lo && x < max && !opts.some(o => o[0] === x)) opts.push([x, `${l}: ${x}`]); };
      add(lo, 'Minimum'); add(s.cur + after / 2, 'Halber Topf'); add(s.cur + after, 'Ganzer Topf'); add(s.cur + after * 2, 'Doppelter Topf');
      if (max > s.cur && can(s).some(q => q !== p)) { opts.push([max, `All-in: ${max}`]); actions.push({ id: 'raise', label: 'Erhöhen', choose: [{ title: 'Auf wie viel erhöhst du?', opts }] }); }
    }
    return {
      seats: range(s.n).map(i => ({
        out: !s.hands[i]?.length, dim: s.folded[i], pts: s.chips[i], tag: s.res?.hand[i] || s.did[i], dealer: i === s.btn,
        cards: s.res?.show && !s.folded[i] && s.hands[i].length && i !== p ? s.hands[i] : null,
      })),
      center: [
        { k: 'cards', cards: [...s.board, ...Array(5 - s.board.length).fill('')] },
        { k: 'text', big: s.res ? s.res.text[0] : `${pot} im Topf`, small: s.res ? s.res.text.slice(1).join('. ') : `Hand ${s.no}, Blinds ${s.big / 2}/${s.big}`, tone: s.res ? 'good' : '' },
      ],
      hand: p == null ? [] : s.hands[p], actions,
      foot: p == null ? '' : `${s.chips[p]} Chips${s.board.length >= 3 && s.hands[p].length ? `, du hast: ${catOf(best([...s.hands[p], ...s.board]))}` : ''}`,
    };
  },
  bot(s, p) {
    const h = s.hands[p], call = s.cur - s.bet[p];
    const pair = rank(h[0]) === rank(h[1]);
    let str;
    if (!s.board.length) str = (val(h[0]) + val(h[1])) / 24 + (pair ? 0.5 : 0) + (h[0][0] === h[1][0] ? 0.08 : 0);
    else { const c = Math.floor(best([...h, ...s.board]) / 13 ** 5); const b = s.board.length ? Math.floor(best(s.board) / 13 ** 5) : 0; str = c > b ? 0.45 + c * 0.17 : 0.2 + Math.max(val(h[0]), val(h[1])) / 60; }
    str += (rnd(20) - 8) / 100;
    const price = call / (s.chips[p] + 1);
    const lo = s.cur + s.inc;
    if (str > 0.9 && rnd(2) && can(s).some(q => q !== p) && s.bet[p] + s.chips[p] > lo) return { a: 'raise', v: [str > 1.2 && rnd(3) === 0 ? s.bet[p] + s.chips[p] : lo] };
    if (!call || str > 0.35 + price * 0.8) return { a: 'call' };
    return { a: 'fold' };
  },
};
