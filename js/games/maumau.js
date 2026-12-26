import { deck, bySuit, rank, suit, SUIT_NAME, SUIT_SIGN, cardName, need, take, nextOf, log, finish, range, shuffle, sum, rnd, val } from '../cards.js';

const top = s => s.pile[s.pile.length - 1];
function legal(s, c) {
  if (s.penalty) return rank(c) === '7';
  if (s.drew && c !== s.drew) return false;
  if (rank(c) === 'J') return rank(top(s)) !== 'J' || !!s.opts.jj;
  return suit(c) === s.suit || rank(c) === rank(top(s));
}
function draw(s, p, n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    if (!s.deck.length) { const t = s.pile.pop(); s.deck = shuffle(s.pile); s.pile = [t]; }
    if (!s.deck.length) break;
    got.push(s.deck.pop());
  }
  s.hands[p].push(...got);
  (s.got ||= [])[p] = got; // bis zum nächsten eigenen Zug hervorheben
  return got;
}
const step = (s, k = 1) => { s.drew = null; for (; k; k--) s.turn = (s.turn + 1) % s.n; };
const points = h => sum(h.map(c => ({ A: 11, K: 4, Q: 3, J: 20, T: 10 })[rank(c)] ?? +rank(c)));

export default {
  id: 'maumau', name: 'Mau-Mau', min: 2, max: 8, piste: 'blau', time: '10 Min.',
  tagline: 'Farbe oder Wert bedienen. Und „Mau“ nicht vergessen.',
  options: [
    { id: 'jj', label: 'Bube auf Bube', values: [[0, 'Stinkt (verboten)'], [1, 'Erlaubt']], def: 0 },
    { id: 'mau', label: '„Mau“ vergessen', values: [[2, '2 Strafkarten'], [0, 'Egal']], def: 2 },
  ],
  rules: [
    ['Ziel', 'Werde als Erster alle Karten los.'],
    ['So geht’s', 'Jeder bekommt 5 Karten. Lege eine Karte ab, die in Farbe oder Wert zur obersten Karte passt. Kannst oder willst du nicht, ziehst du eine Karte. Passt die gezogene Karte, darfst du sie gleich legen.'],
    ['Die 7', 'Der Nächste zieht 2 Karten. Legt er selbst eine 7, muss der Übernächste 4 ziehen, und so weiter.'],
    ['Die 8', 'Der Nächste setzt aus.'],
    ['Der Bube', 'Passt auf alles und du wünschst dir eine Farbe. Bube auf Bube ist normalerweise verboten.'],
    ['Mau!', 'Hast du zwei Karten und legst eine davon, musst du mit „Legen + Mau!“ ablegen. Vergisst du es, ziehst du 2 Strafkarten.'],
    ['Karten', '32 Karten bei 2 bis 4 Spielern, 52 Karten ab 5 Spielern.'],
  ],
  init(n, opts) {
    const d = deck(n <= 4 ? '7' : '2');
    const hands = range(n).map(() => d.splice(-5));
    const s = { n, opts, hands, deck: d, pile: [d.pop()], penalty: 0, drew: null, got: range(n).map(() => []), turn: rnd(n), fin: [] };
    s.suit = suit(s.pile[0]);
    return s;
  },
  turns: s => [s.turn],
  act(s, p, a) {
    need(s.turn === p, 'Du bist nicht dran.');
    if (a.a === 'draw') {
      need(!s.drew, 'Du hast schon gezogen.');
      if (s.penalty) { const g = draw(s, p, s.penalty); log(s, `${s.names[p]} zieht ${g.length} Strafkarten.`); s.penalty = 0; step(s); return; }
      const [c] = draw(s, p, 1);
      log(s, `${s.names[p]} zieht eine Karte.`);
      s.drew = c || null;
      if (!c || !legal(s, c)) step(s);
      return;
    }
    if (a.a === 'pass') { need(s.drew, 'Zieh zuerst eine Karte.'); step(s); return; }
    need(a.a === 'play' || a.a === 'mau', 'Das geht nicht.');
    if (s.got) s.got[p] = [];
    const c = a.cards?.[0];
    const rest = take(s.hands[p], a.cards);
    need(a.cards.length === 1 && legal(s, c), 'Die Karte passt nicht.');
    const wish = a.v?.[0];
    if (rank(c) === 'J') need(SUIT_NAME[wish], 'Wünsch dir eine Farbe.');
    s.hands[p] = rest;
    s.pile.push(c);
    s.suit = rank(c) === 'J' ? wish : suit(c);
    log(s, `${s.names[p]} legt ${cardName(c)}${rank(c) === 'J' ? ` und wünscht sich ${SUIT_NAME[wish]}` : ''}${rank(c) === '8' && rest.length ? `, ${s.names[(p + 1) % s.n]} setzt aus` : ''}.`);
    if (!rest.length) {
      const order = range(s.n).sort((x, y) => (s.hands[x].length > 0) - (s.hands[y].length > 0) || points(s.hands[x]) - points(s.hands[y]));
      s.order = order;
      finish(s, `Mau-Mau! ${s.names[p]} gewinnt`, order.map(q => ({ p: q, text: q === p ? 'Alle Karten weg' : `${points(s.hands[q])} Punkte auf der Hand` })), [p]);
      return;
    }
    if (rest.length === 1) {
      if (a.a === 'mau') log(s, `${s.names[p]}: „Mau!“`);
      else if (s.opts.mau) { const g = draw(s, p, s.opts.mau); log(s, `${s.names[p]} hat „Mau“ vergessen und zieht ${g.length} Karten.`); }
    }
    if (rank(c) === '7') s.penalty += 2;
    step(s, rank(c) === '8' ? 2 : 1);
  },
  view(s, p) {
    const my = p != null && s.turn === p;
    const hand = p == null ? [] : bySuit(s.hands[p]);
    const choose = [{ title: 'Welche Farbe wünschst du dir?', ifRank: 'J', grid: 1, opts: [...'CSHD'].map(x => [x, `${SUIT_SIGN[x]} ${SUIT_NAME[x]}`]) }];
    const actions = [];
    if (my) {
      if (s.penalty) actions.push({ id: 'draw', label: `${s.penalty} Karten ziehen` });
      else if (s.drew) actions.push({ id: 'pass', label: 'Behalten' });
      else actions.push({ id: 'draw', label: 'Karte ziehen' });
      actions.push({ id: 'play', label: 'Legen', pick: [1, 1], choose, style: 'primary' });
      if (hand.length === 2 && s.opts.mau) actions.push({ id: 'mau', label: 'Legen + Mau!', pick: [1, 1], choose, style: 'primary' });
    }
    const wished = rank(top(s)) === 'J' && s.pile.length > 1;
    return {
      seats: s.hands.map(h => ({ n: h.length, tag: h.length === 1 ? 'Mau!' : '' })),
      center: [
        { k: 'pile', n: s.deck.length, label: `${s.deck.length} zum Ziehen` },
        { k: 'cards', cards: [top(s)], label: 'Ablage' },
        ...(wished ? [{ k: 'text', big: `${SUIT_SIGN[s.suit]} ${SUIT_NAME[s.suit]}`, small: 'ist gewünscht', tone: 'claim' }] : []),
        ...(s.penalty ? [{ k: 'text', big: `+${s.penalty}`, small: 'Strafkarten offen', tone: 'bad' }] : []),
      ],
      hand, playable: my ? hand.filter(c => legal(s, c)) : null, actions, fresh: s.got?.[p] || [],
      why: s.penalty ? 'Jetzt hilft nur eine Sieben.' : s.drew ? 'Du darfst nur die gezogene Karte legen.' : rank(top(s)) === 'J' && !s.opts.jj ? `Leg ${SUIT_NAME[s.suit]}. Bube auf Bube ist verboten.` : `Leg ${SUIT_NAME[s.suit]}, den gleichen Wert oder einen Buben.`,
      hint: my ? (s.penalty ? 'Leg eine 7 oder zieh die Strafkarten.' : s.drew ? 'Gezogene Karte legen oder behalten?' : '') : '',
    };
  },
  bot(s, p) {
    const ok = s.hands[p].filter(c => legal(s, c)).sort((a, b) => (rank(a) === 'J') - (rank(b) === 'J') || val(b) - val(a));
    if (!ok.length) return { a: s.drew ? 'pass' : 'draw' };
    const cnt = x => s.hands[p].filter(c => suit(c) === x && rank(c) !== 'J').length;
    return { a: s.hands[p].length === 2 ? 'mau' : 'play', cards: [ok[0]], v: [[...'CSHD'].sort((a, b) => cnt(b) - cnt(a))[0]] };
  },
};
