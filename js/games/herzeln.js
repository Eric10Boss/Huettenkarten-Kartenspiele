import { deck, dealAll, bySuit, suit, rank, val, SUIT_NAME, cardName, need, take, log, finish, range, sum, follow, trickWinner } from '../cards.js';

const pt = c => suit(c) === 'H' ? 1 : c.startsWith('SQ') ? 13 : 0;
const DROP = { 3: ['D20'], 5: ['D20', 'C20'], 6: ['D20', 'C20', 'D30', 'C30'] };

function deal(s) {
  s.round++;
  s.hands = dealAll(deck('2').filter(c => !(DROP[s.n] || []).includes(c)), s.n);
  s.taken = Array(s.n).fill(0); s.trick = []; s.first = true; s.broken = false; s.summary = null; s.trickEnd = null; s.got = null;
  const dirs = s.n === 4 ? [1, 3, 2, 0] : [1, s.n - 1, 0];
  s.dir = dirs[(s.round - 1) % dirs.length];
  s.pass = s.dir ? Array(s.n).fill(null) : null;
  if (!s.pass) start(s);
}
function start(s) {
  s.pass = null;
  const clubs = s.hands.flat().filter(c => suit(c) === 'C').sort((a, b) => val(a) - val(b));
  s.low = clubs[0];
  s.turn = s.hands.findIndex(h => h.includes(s.low));
}
function legal(s, p) {
  const h = s.hands[p];
  if (s.first && !s.trick.length) return [s.low];
  let ok = follow(h, s.trick);
  if (!s.trick.length && !s.broken) { const x = h.filter(c => suit(c) !== 'H'); if (x.length) ok = x; }
  if (s.first && s.trick.length) { const x = ok.filter(c => !pt(c)); if (x.length) ok = x; }
  return ok;
}
const dirName = s => s.dir === 1 ? 'nach links' : s.dir === s.n - 1 ? 'nach rechts' : 'nach gegenüber';

export default {
  id: 'herzeln', name: 'Herzeln', min: 3, max: 6, piste: 'rot', time: '25 Min.',
  tagline: 'Bloß keine Herzen nehmen. Und schon gar nicht die Pik-Dame.',
  options: [{ id: 'limit', label: 'Spiel endet bei', values: [[30, '30 Punkten'], [50, '50 Punkten'], [100, '100 Punkten']], def: 50 }],
  rules: [
    ['Ziel', 'Sammle möglichst wenige Punkte. Jedes Herz zählt 1, die Pik-Dame 13.'],
    ['Weitergeben', 'Vor der Runde gibst du 3 Karten weiter: erst nach links, dann nach rechts, dann (zu viert) nach gegenüber, dann gar nicht.'],
    ['So geht’s', 'Die niedrigste Kreuz-Karte kommt raus. Du musst die ausgespielte Farbe bedienen. Die höchste Karte dieser Farbe nimmt den Stich. Trumpf gibt es nicht.'],
    ['Herz', 'Mit Herz darfst du erst rauskommen, wenn schon ein Herz abgeworfen wurde. Im ersten Stich sind Punktekarten verboten.'],
    ['Alles oder nichts', 'Holst du alle 26 Punkte, bekommst du 0 und alle anderen 26.'],
    ['Ende', 'Erreicht jemand das Limit, gewinnt der Spieler mit den wenigsten Punkten.'],
  ],
  init(n, opts) {
    const s = { n, opts, fin: [], round: 0, scores: Array(n).fill(0) };
    deal(s);
    return s;
  },
  turns: s => s.pass ? range(s.n).filter(p => !s.pass[p]) : [s.turn],
  act(s, p, a) {
    if (s.pass) {
      need(a.a === 'pass3' && !s.pass[p], 'Du hast schon weitergegeben.');
      need(a.cards?.length === 3, 'Such genau 3 Karten aus.');
      s.hands[p] = take(s.hands[p], a.cards);
      s.pass[p] = a.cards;
      if (s.pass.every(Boolean)) {
        s.got = range(s.n).map(q => s.pass[(q - s.dir + s.n) % s.n]);
        s.got.forEach((cs, q) => s.hands[q].push(...cs));
        start(s);
        log(s, `Karten sind getauscht. ${s.names[s.turn]} kommt raus.`);
      }
      return;
    }
    need(s.turn === p && a.a === 'play', 'Du bist nicht dran.');
    const c = a.cards?.[0];
    const rest = take(s.hands[p], a.cards);
    need(a.cards.length === 1, 'Such eine Karte aus.');
    need(legal(s, p).includes(c), s.first && !s.trick.length ? `Du musst mit ${cardName(s.low)} beginnen.` : s.trick.length && suit(c) !== suit(s.trick[0].c) && s.hands[p].some(x => suit(x) === suit(s.trick[0].c)) ? `Du musst ${SUIT_NAME[suit(s.trick[0].c)]} bedienen.` : 'Diese Karte ist jetzt nicht erlaubt.');
    s.hands[p] = rest;
    s.trick.push({ p, c });
    if (suit(c) === 'H') s.broken = true;
    log(s, `${s.names[p]} spielt ${cardName(c)}.`);
    if (s.trick.length < s.n) { s.turn = (p + 1) % s.n; return; }
    s.trickEnd = trickWinner(s.trick);
    const x = sum(s.trick.map(t => pt(t.c)));
    s.taken[s.trickEnd] += x;
    log(s, `${s.names[s.trickEnd]} nimmt den Stich${x ? ` mit ${x} ${x === 1 ? 'Punkt' : 'Punkten'}` : ''}.`);
    s.auto = { ms: 2200 };
  },
  auto(s) {
    if (s.summary) {
      if (Math.max(...s.scores) >= s.opts.limit) {
        const order = s.order = range(s.n).sort((a, b) => s.scores[a] - s.scores[b]);
        const win = order.filter(p => s.scores[p] === s.scores[order[0]]);
        finish(s, `${win.map(p => s.names[p]).join(' und ')} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}`, order.map(p => ({ p, text: `${s.scores[p]} Punkte` })), win);
      } else deal(s);
      return;
    }
    s.turn = s.trickEnd; s.trick = []; s.trickEnd = null; s.first = false; s.got = null;
    if (s.hands.some(h => h.length)) return;
    const moon = s.taken.indexOf(26);
    s.summary = moon >= 0 ? s.taken.map((_, p) => p === moon ? 0 : 26) : [...s.taken];
    if (moon >= 0) log(s, `${s.names[moon]} hat alle Punkte geholt!`);
    s.summary.forEach((d, p) => { s.scores[p] += d; });
    s.auto = { ms: 6000 };
  },
  view(s, p) {
    const passing = p != null && s.pass && !s.pass[p];
    const my = p != null && !s.pass && p === s.turn && !s.summary && s.trickEnd === null;
    const hand = p == null ? [] : bySuit(s.hands[p]);
    const actions = [];
    if (passing) actions.push({ id: 'pass3', label: `3 Karten ${dirName(s)} geben`, pick: [3, 3], style: 'primary' });
    if (my) actions.push({ id: 'play', label: 'Ausspielen', pick: [1, 1], style: 'primary' });
    return {
      seats: range(s.n).map(i => ({ tag: s.pass ? (s.pass[i] ? 'bereit' : 'wählt') : s.taken[i] ? `+${s.taken[i]}` : '', pts: s.scores[i] })),
      center: s.summary ? [{ k: 'table', title: `Runde ${s.round}`, rows: range(s.n).map(i => [s.names[i], `+${s.summary[i]}`, s.scores[i]]) }]
        : s.pass ? [{ k: 'text', big: 'Karten weitergeben', small: `3 Karten ${dirName(s)}` }]
          : [{ k: 'trick', plays: s.trick, win: s.trickEnd, n: s.n }],
      hand, actions, playable: my ? legal(s, p) : null, fresh: s.got && s.first && !s.trick.length && p != null ? s.got[p] : [],
      why: !my ? '' : s.first && !s.trick.length ? `Du musst mit ${cardName(s.low)} beginnen.` : !s.trick.length ? 'Mit Herz darfst du erst rauskommen, wenn schon eins abgeworfen wurde.'
        : hand.some(c => suit(c) === suit(s.trick[0].c)) ? `Du musst ${SUIT_NAME[suit(s.trick[0].c)]} bedienen.` : 'Im ersten Stich sind Punktekarten verboten.',
      hint: passing ? `Gib ${s.names[(p + s.dir) % s.n]} drei Karten, die du loswerden willst.` : '',
    };
  },
  bot(s, p) {
    const danger = c => (rank(c) === 'Q' && suit(c) === 'S' ? 50 : 0) + (suit(c) === 'S' && val(c) > 10 ? 20 : 0) + (suit(c) === 'H' ? 5 : 0) + val(c);
    if (s.pass) return { a: 'pass3', cards: [...s.hands[p]].sort((a, b) => danger(b) - danger(a)).slice(0, 3) };
    const ok = legal(s, p);
    if (!s.trick.length) return { a: 'play', cards: [[...ok].sort((a, b) => val(a) - val(b))[0]] };
    const under = ok.filter(c => trickWinner([...s.trick, { p, c }]) !== p).sort((a, b) => danger(b) - danger(a));
    return { a: 'play', cards: [under[0] || [...ok].sort((a, b) => danger(a) - danger(b))[0]] };
  },
};
