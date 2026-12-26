import { deck, bySuit, suit, val, SUIT_NAME, SUIT_SIGN, cardName, need, take, log, finish, range, rnd, sum, follow, trickWinner } from '../cards.js';

function deal(s) {
  const d = deck('2');
  s.round++;
  s.hands = range(s.n).map(() => d.splice(-s.round));
  s.trumpCard = d.pop(); s.trump = suit(s.trumpCard);
  s.bids = Array(s.n).fill(null); s.won = Array(s.n).fill(0);
  s.trick = []; s.summary = null; s.trickEnd = null;
  s.turn = (s.dealer + 1) % s.n;
  s.phase = 'bid';
}
const forbidden = s => s.bids.filter(b => b === null).length === 1 ? s.round - sum(s.bids.map(b => b || 0)) : -1;

export default {
  id: 'stiche', name: 'Stiche ansagen', min: 3, max: 7, piste: 'rot', time: '25 Min.',
  tagline: 'Sag genau voraus, wie viele Stiche du machst.',
  options: [{ id: 'rounds', label: 'Runden', values: [[5, '5 (kurz)'], [7, '7'], [10, '10 (lang)']], def: 7 }],
  rules: [
    ['Ziel', 'Sag vor jeder Runde an, wie viele Stiche du machst, und triff die Zahl genau.'],
    ['So geht’s', 'In Runde 1 bekommt jeder eine Karte, in Runde 2 zwei, und so weiter. Eine aufgedeckte Karte bestimmt die Trumpffarbe.'],
    ['Ansagen', 'Reihum sagt jeder seine Stiche an. Der Letzte darf keine Zahl wählen, mit der die Ansagen genau aufgehen. Einer liegt also immer daneben.'],
    ['Stiche', 'Du musst die ausgespielte Farbe bedienen. Kannst du nicht, darfst du Trumpf oder irgendetwas legen. Der höchste Trumpf gewinnt, sonst die höchste Karte der ausgespielten Farbe. Das Ass ist am höchsten.'],
    ['Punkte', 'Genau getroffen: 20 Punkte plus 10 je Stich. Daneben: 10 Punkte Abzug für jeden Stich Abweichung.'],
    ['Karten', '52 Karten. Bei vielen Spielern gibt es höchstens so viele Runden, wie Karten reichen.'],
  ],
  init(n, opts) {
    const s = { n, opts, fin: [], round: 0, max: Math.min(opts.rounds, Math.floor(51 / n)), dealer: rnd(n), scores: Array(n).fill(0) };
    deal(s);
    return s;
  },
  turns: s => [s.turn],
  act(s, p, a) {
    need(s.turn === p, 'Du bist nicht dran.');
    if (s.phase === 'bid') {
      const b = a.v?.[0];
      need(a.a === 'bid' && Number.isInteger(b) && b >= 0 && b <= s.round, 'Sag eine Zahl an.');
      need(b !== forbidden(s), `${b} geht nicht, sonst gehen die Ansagen genau auf.`);
      s.bids[p] = b;
      log(s, `${s.names[p]} sagt ${b} an.`);
      s.turn = (p + 1) % s.n;
      if (s.bids.every(x => x !== null)) s.phase = 'play';
      return;
    }
    const c = a.cards?.[0];
    const rest = take(s.hands[p], a.cards);
    need(a.a === 'play' && a.cards.length === 1, 'Such eine Karte aus.');
    need(follow(s.hands[p], s.trick).includes(c), `Du musst ${SUIT_NAME[suit(s.trick[0]?.c || c)]} bedienen.`);
    s.hands[p] = rest;
    s.trick.push({ p, c });
    log(s, `${s.names[p]} spielt ${cardName(c)}.`);
    if (s.trick.length < s.n) { s.turn = (p + 1) % s.n; return; }
    s.trickEnd = trickWinner(s.trick, s.trump);
    s.won[s.trickEnd]++;
    log(s, `Der Stich geht an ${s.names[s.trickEnd]}.`);
    s.auto = { ms: 2200 };
  },
  auto(s) {
    if (s.summary) {
      if (s.round >= s.max) {
        const order = s.order = range(s.n).sort((a, b) => s.scores[b] - s.scores[a]);
        const win = order.filter(p => s.scores[p] === s.scores[order[0]]);
        finish(s, `${win.map(p => s.names[p]).join(' und ')} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}`, order.map(p => ({ p, text: `${s.scores[p]} Punkte` })), win);
        return;
      }
      s.dealer = (s.dealer + 1) % s.n;
      deal(s);
      return;
    }
    s.turn = s.trickEnd; s.trick = []; s.trickEnd = null;
    if (s.hands.some(h => h.length)) return;
    s.summary = range(s.n).map(p => s.bids[p] === s.won[p] ? 20 + 10 * s.won[p] : -10 * Math.abs(s.bids[p] - s.won[p]));
    s.summary.forEach((d, p) => { s.scores[p] += d; });
    s.auto = { ms: 6000 };
  },
  view(s, p) {
    const my = p === s.turn && !s.summary && s.trickEnd === null;
    const hand = p == null ? [] : bySuit(s.hands[p], s.trump);
    const actions = [];
    if (my && s.phase === 'bid') actions.push({ id: 'bid', label: 'Stiche ansagen', style: 'primary', choose: [{ title: 'Wie viele Stiche machst du?', grid: 1, opts: range(s.round + 1).filter(b => b !== forbidden(s)).map(b => [b, String(b)]) }] });
    if (my && s.phase === 'play') actions.push({ id: 'play', label: 'Ausspielen', pick: [1, 1], style: 'primary' });
    return {
      seats: range(s.n).map(i => ({ tag: s.bids[i] === null ? '' : `${s.won[i]} von ${s.bids[i]}`, pts: s.scores[i], good: s.bids[i] !== null && s.bids[i] === s.won[i] })),
      center: s.summary ? [{ k: 'table', title: `Runde ${s.round} von ${s.max}`, rows: range(s.n).map(i => [s.names[i], `${s.won[i]} von ${s.bids[i]}`, `${s.summary[i] > 0 ? '+' : ''}${s.summary[i]}`, s.scores[i]]) }]
        : [{ k: 'cards', cards: [s.trumpCard], small: 1, label: `Trumpf ${SUIT_NAME[s.trump]}` },
          s.phase === 'bid' ? { k: 'text', big: `Runde ${s.round} von ${s.max}`, small: `${s.names[s.turn]} sagt an. Bisher angesagt: ${sum(s.bids.map(b => b || 0))}` }
            : { k: 'trick', plays: s.trick, win: s.trickEnd, n: s.n }],
      hand, actions, playable: my && s.phase === 'play' ? follow(hand, s.trick) : null,
      hint: my ? (s.phase === 'bid' ? 'Schau dir deine Karten an und sag deine Stiche an.' : '') : '',
      foot: s.phase === 'play' && !s.summary ? `Trumpf ${SUIT_SIGN[s.trump]}` : '',
      why: s.trick.length ? `Du musst ${SUIT_NAME[suit(s.trick[0].c)]} bedienen.` : '',
    };
  },
  bot(s, p) {
    const h = s.hands[p];
    if (s.phase === 'bid') {
      let b = Math.round(sum(h.map(c => suit(c) === s.trump ? 0.4 + val(c) / 25 : val(c) >= 11 ? 0.55 : 0.05)));
      b = Math.min(b, s.round);
      if (b === forbidden(s)) b += b < s.round ? 1 : -1;
      return { a: 'bid', v: [b] };
    }
    const ok = follow(h, s.trick);
    const pow = c => val(c) + (suit(c) === s.trump ? 20 : 0);
    const up = [...ok].sort((a, b) => pow(a) - pow(b));
    const wins = up.filter(c => trickWinner([...s.trick, { p, c }], s.trump) === p);
    const loses = up.filter(c => !wins.includes(c));
    const want = s.won[p] < s.bids[p];
    return { a: 'play', cards: [want ? wins.at(-1) || up[0] : loses.at(-1) || up[0]] };
  },
};
