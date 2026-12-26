import { deck, dealAll, byRank, rank, suit, RANKS, SUIT_SIGN, SUIT_NAME, RANK_NAME, need, nextOf, log, finish, range, rnd, pick } from '../cards.js';

const has = s => p => s.hands[p].length > 0;
function sets(s, p) {
  for (const r of RANKS) if (s.hands[p].filter(c => rank(c) === r).length === 4) {
    s.hands[p] = s.hands[p].filter(c => rank(c) !== r);
    s.sets[p].push(r);
    log(s, `${s.names[p]} legt ein Quartett ab: ${RANK_NAME[r]}!`);
  }
}
const askable = (s, p) => {
  const own = s.hands[p], out = [];
  for (const r of RANKS) if (own.some(c => rank(c) === r))
    for (const x of 'CSHD') if (!own.some(c => rank(c) === r && suit(c) === x)) out.push([`${x}|${r}`, `${SUIT_SIGN[x]} ${RANK_NAME[r]}`]);
  return out;
};
function done(s) {
  if (s.hands.some(h => h.length)) return false;
  const order = s.order = range(s.n).sort((a, b) => s.sets[b].length - s.sets[a].length);
  const win = order.filter(p => s.sets[p].length === s.sets[order[0]].length);
  finish(s, `${win.map(p => s.names[p]).join(' und ')} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}`, order.map(p => ({ p, text: `${s.sets[p].length} ${s.sets[p].length === 1 ? 'Quartett' : 'Quartette'}` })), win);
  return true;
}

export default {
  id: 'quartett', name: 'Quartett', min: 3, max: 8, piste: 'blau', time: '15 Min.',
  tagline: 'Merk dir, wer was hat, und frag nach der richtigen Karte.',
  options: [],
  rules: [
    ['Ziel', 'Sammle die meisten Quartette. Ein Quartett sind alle vier Karten eines Werts.'],
    ['So geht’s', 'Alle Karten werden verteilt. Bist du dran, fragst du einen Mitspieler nach einer bestimmten Karte. Du musst selbst mindestens eine Karte mit diesem Wert haben.'],
    ['Getroffen', 'Hat er die Karte, gehört sie dir und du fragst weiter.'],
    ['Daneben', 'Hat er sie nicht, ist er dran.'],
    ['Quartett', 'Vier Gleiche werden automatisch abgelegt und zählen für dich.'],
    ['Karten', '32 Karten bei 3 bis 5 Spielern, 52 Karten ab 6 Spielern.'],
  ],
  init(n, opts) { return { n, opts, fin: [], hands: dealAll(deck(n <= 5 ? '7' : '2'), n), sets: range(n).map(() => []), turn: rnd(n), last: null }; },
  begin(s) { range(s.n).forEach(p => sets(s, p)); if (!done(s) && !s.hands[s.turn].length) s.turn = nextOf(s, s.turn, has(s)); },
  turns: s => [s.turn],
  act(s, p, a) {
    need(s.turn === p && a.a === 'ask', 'Du bist nicht dran.');
    const [k, q] = a.v || [];
    need(askable(s, p).some(o => o[0] === k), 'Nach dieser Karte kannst du nicht fragen.');
    need(Number.isInteger(q) && q !== p && s.hands[q]?.length, 'Such einen Mitspieler mit Karten aus.');
    const [x, r] = k.split('|');
    const c = s.hands[q].find(y => suit(y) === x && rank(y) === r);
    s.last = { p, q, what: `${SUIT_NAME[x]} ${RANK_NAME[r]}`, hit: !!c };
    log(s, `${s.names[p]} fragt ${s.names[q]} nach ${s.last.what}: ${c ? 'Treffer!' : 'leider nein.'}`);
    s.fresh = null;
    // Was alle am Tisch gehört haben, merken sich die Computergegner
    s.known ||= {}; s.miss ||= {};
    if (c) { s.known[k] = p; s.miss[k] = []; } else (s.miss[k] ||= []).push(q);
    if (c) {
      s.hands[q] = s.hands[q].filter(y => y !== c);
      s.hands[p].push(c);
      s.fresh = { p, c };
      sets(s, p);
      if (done(s)) return;
      if (!s.hands[p].length) s.turn = nextOf(s, p, has(s));
    } else s.turn = q;
  },
  view(s, p) {
    const my = p === s.turn;
    const l = s.last;
    return {
      seats: s.hands.map((h, i) => ({ n: h.length, out: !h.length, tag: s.sets[i].length ? `${s.sets[i].length} Quart.` : '' })),
      center: [
        l ? { k: 'text', big: l.what, small: `${s.names[l.p]} fragt ${s.names[l.q]}: ${l.hit ? 'Treffer!' : 'leider nein'}`, tone: l.hit ? 'good' : 'bad' } : { k: 'text', big: 'Los geht’s', small: `${s.names[s.turn]} fragt zuerst` },
        ...(s.sets.flat().length ? [{ k: 'text', big: '', small: `Abgelegt: ${s.sets.flat().map(r => RANK_NAME[r]).join(', ')}` }] : []),
      ],
      hand: p == null ? [] : byRank(s.hands[p]), fresh: s.fresh && s.fresh.p === p ? [s.fresh.c] : [],
      actions: my ? [{ id: 'ask', label: 'Nach Karte fragen', style: 'primary', choose: [
        { title: 'Welche Karte suchst du?', grid: 1, opts: askable(s, p) },
        { title: 'Wen fragst du?', opts: range(s.n).filter(q => q !== p && s.hands[q].length).map(q => [q, s.names[q]]) }] }] : [],
      hint: my ? 'Frag nach einer Karte, die dir zum Quartett fehlt.' : '',
    };
  },
  bot(s, p) {
    const keys = askable(s, p).map(o => o[0]), rest = range(s.n).filter(q => q !== p && s.hands[q].length);
    const sure = keys.filter(k => rest.includes(s.known?.[k]));
    if (sure.length && rnd(10) < 6) return { a: 'ask', v: [sure[0], s.known[sure[0]]] };
    const open = keys.flatMap(k => rest.filter(q => !s.miss?.[k]?.includes(q)).map(q => [k, q]));
    return { a: 'ask', v: open.length ? pick(open) : [pick(keys), pick(rest)] };
  },
};
