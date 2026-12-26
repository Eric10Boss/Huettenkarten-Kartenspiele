import { deck, dealAll, byRank, rank, val, RANK_NAME, countName, cardName, need, take, nextOf, log, finish, range, rnd } from '../cards.js';

const active = s => range(s.n).filter(p => !s.fin.includes(p));
export const role = (n, i) => i === 0 ? 'Präsident' : i === n - 1 ? 'Arschloch' : n >= 4 && i === 1 ? 'Vize-Präsident' : n >= 4 && i === n - 2 ? 'Vize-Arschloch' : 'Neutral';
const groups = h => { const g = {}; for (const c of h) (g[rank(c)] ||= []).push(c); return Object.values(g).sort((a, b) => val(a[0]) - val(b[0])); };

function closeTrick(s) { s.closing = true; s.auto = { ms: 1600 }; }
function step(s, p) {
  if (active(s).length <= 1) {
    const order = s.order = [...s.fin, ...active(s)];
    finish(s, `${s.names[order[0]]} ist Präsident`, order.map((q, i) => ({ p: q, text: role(s.n, i) })), [order[0]]);
    return;
  }
  const q = nextOf(s, p, i => !s.fin.includes(i) && !s.passed[i] && i !== s.trick.by);
  if (s.trick.rank === 'A' || s.fin.includes(q) || s.passed[q] || q === s.trick.by) closeTrick(s);
  else s.turn = q;
}

export default {
  id: 'arschloch', name: 'Arschloch', min: 3, max: 8, piste: 'blau', time: '10 Min. je Runde',
  tagline: 'Vom Arschloch zum Präsidenten. Oder umgekehrt.',
  options: [],
  rules: [
    ['Ziel', 'Werde deine Karten so früh wie möglich los. Der Erste wird Präsident, der Letzte das Arschloch.'],
    ['So geht’s', 'Wer dran ist, legt eine oder mehrere gleiche Karten offen hin, zum Beispiel zwei Achten. Der Nächste muss genauso viele gleiche Karten mit höherem Wert legen oder passen.'],
    ['Passen', 'Wer passt, ist für diesen Stich raus. Haben alle gepasst, beginnt der Letzte, der gelegt hat, einen neuen Stich.'],
    ['Reihenfolge', 'Die Farbe ist egal. Das Ass ist die höchste Karte und beendet den Stich sofort.'],
    ['Nächste Runde', 'Drückt danach auf „Nochmal“: Das Arschloch gibt dem Präsidenten seine 2 besten Karten und bekommt 2 beliebige zurück. Ab 4 Spielern tauschen die beiden Vizes je 1 Karte. Das Arschloch kommt raus.'],
    ['Karten', '32 Karten bei 3 und 4 Spielern, 52 Karten ab 5 Spielern.'],
  ],
  init(n, opts, prev) {
    const s = { n, opts, hands: dealAll(deck(n <= 4 ? '7' : '2'), n), trick: null, passed: Array(n).fill(false), fin: [], turn: rnd(n), give: {}, prev: prev || null, swap: {} };
    if (prev) {
      s.turn = prev[n - 1];
      s.give[prev[0]] = { n: 2, to: prev[n - 1] };
      if (n >= 4) s.give[prev[1]] = { n: 1, to: prev[n - 2] };
      for (const [top, g] of Object.entries(s.give)) {
        const best = byRank(s.hands[g.to]).slice(-g.n);
        s.hands[g.to] = take(s.hands[g.to], best);
        s.hands[top].push(...best);
        g.got = best;
        s.swap[g.to] = { from: +top, lost: best, back: [] };
      }
    }
    return s;
  },
  turns: s => Object.keys(s.give).length ? Object.keys(s.give).map(Number) : [s.turn],
  act(s, p, a) {
    const g = s.give[p];
    if (a.a === 'give') {
      need(g, 'Du musst nichts abgeben.');
      need(a.cards?.length === g.n, `Such genau ${g.n} Karten aus.`);
      s.hands[p] = take(s.hands[p], a.cards);
      s.hands[g.to].push(...a.cards);
      delete s.give[p];
      if (s.swap?.[g.to]) s.swap[g.to].back = a.cards;
      log(s, `${s.names[p]} gibt ${s.names[g.to]} ${g.n === 1 ? 'eine Karte' : g.n + ' Karten'} zurück.`);
      return;
    }
    need(!Object.keys(s.give).length, 'Erst wird getauscht.');
    need(s.turn === p, 'Du bist nicht dran.');
    if (a.a === 'pass') {
      need(s.trick, 'Du kommst raus und musst etwas legen.');
      s.passed[p] = true;
      log(s, `${s.names[p]} passt.`);
      return step(s, p);
    }
    const cs = a.cards || [];
    need(a.a === 'play' && cs.length, 'Such Karten aus.');
    const rest = take(s.hands[p], cs);
    need(cs.every(c => rank(c) === rank(cs[0])), 'Nur gleiche Werte zusammen legen.');
    if (s.trick) {
      need(cs.length === s.trick.cards.length, `Du musst genau ${s.trick.cards.length} legen.`);
      need(val(cs[0]) > val(s.trick.cards[0]), `Du musst höher als ${RANK_NAME[s.trick.rank]} legen.`);
    }
    s.hands[p] = rest;
    delete s.swap?.[p];
    s.trick = { cards: cs, rank: rank(cs[0]), by: p };
    log(s, `${s.names[p]} legt ${countName(cs.length, rank(cs[0]))}.`);
    if (!rest.length) { s.fin.push(p); log(s, `${s.names[p]} ist fertig: ${role(s.n, s.fin.length - 1)}!`); }
    step(s, p);
  },
  auto(s) {
    const by = s.trick.by;
    s.trick = null; s.closing = false; s.passed = s.passed.map(() => false);
    s.turn = s.fin.includes(by) ? nextOf(s, by) : by;
  },
  view(s, p) {
    const g = s.give[p];
    const giving = Object.keys(s.give).length > 0;
    const my = p != null && !giving && !s.closing && s.turn === p;
    const hand = p == null ? [] : byRank(s.hands[p]);
    const t = s.trick;
    let playable = null;
    const w = p != null && s.swap?.[p];
    const lost = w && `${s.names[w.from]} hat dir ${w.lost.map(cardName).join(' und ')} abgenommen.`;
    if (my) playable = t ? groups(hand).filter(x => x.length >= t.cards.length && val(x[0]) > val(t.cards[0])).flat() : hand;
    const actions = [];
    if (g) actions.push({ id: 'give', label: `${g.n} ${g.n > 1 ? 'Karten' : 'Karte'} abgeben`, pick: [g.n, g.n], style: 'primary' });
    if (my) {
      if (t) actions.push({ id: 'pass', label: 'Passen' });
      actions.push({ id: 'play', label: 'Legen', pick: t ? [t.cards.length, t.cards.length] : [1, 4], same: true, style: 'primary' });
    }
    return {
      seats: s.hands.map((h, i) => ({ n: h.length, out: s.fin.includes(i), tag: s.fin.includes(i) ? role(s.n, s.fin.indexOf(i)) : s.passed[i] ? 'passt' : s.prev ? role(s.n, s.prev.indexOf(i)).replace('Neutral', '') : '' })),
      center: giving ? [{ k: 'text', big: 'Kartentausch', small: 'Die Oberen geben Karten zurück' }]
        : t ? [{ k: 'cards', cards: t.cards, label: `von ${s.names[t.by]}` }]
          : [{ k: 'text', big: 'Neuer Stich', small: `${s.names[s.turn]} kommt raus` }],
      hand, playable, actions, fresh: g ? g.got : w ? w.back : [],
      why: t ? `Du brauchst ${t.cards.length > 1 ? `${t.cards.length} gleiche Karten` : 'eine Karte'} über ${RANK_NAME[t.rank]}.` : '',
      hint: g ? `Du hast die besten Karten von ${s.names[g.to]} bekommen. Gib ${g.n} zurück.` : lost && (giving || !t) ? lost + (my ? ' Du kommst raus.' : '') : my ? (t ? (playable.length ? '' : 'Du kannst nicht höher legen.') : 'Leg eine oder mehrere gleiche Karten.') : '',
    };
  },
  bot(s, p) {
    const h = byRank(s.hands[p]);
    if (s.give[p]) return { a: 'give', cards: h.slice(0, s.give[p].n) };
    const g = groups(h);
    if (!s.trick) return { a: 'play', cards: g[0] };
    const ok = g.filter(x => x.length >= s.trick.cards.length && val(x[0]) > val(s.trick.cards[0]));
    ok.sort((a, b) => (a.length !== s.trick.cards.length) - (b.length !== s.trick.cards.length));
    return ok.length ? { a: 'play', cards: ok[0].slice(0, s.trick.cards.length) } : { a: 'pass' };
  },
};
