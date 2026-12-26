import { deck, bySuit, rank, suit, val, SUIT_NAME, SUIT_SIGN, cardName, need, take, nextOf, log, finish, range, rnd } from '../cards.js';

const active = s => range(s.n).filter(p => !s.fin.includes(p));
const beats = (s, d, a) => suit(d) === suit(a) ? val(d) > val(a) : suit(d) === s.trump;
const open = s => s.table.filter(t => !t.d);
const ranks = s => new Set(s.table.flatMap(t => [t.a, t.d]).filter(Boolean).map(rank));
const throwable = (s, p) => s.table.length < s.limit ? s.hands[p].filter(c => ranks(s).has(rank(c))) : [];
const throwers = s => active(s).filter(p => p !== s.def && !s.done.includes(p) && throwable(s, p).length);

function bout(s, a) {
  s.att = a; s.def = nextOf(s, a);
  s.table = []; s.taking = false; s.done = []; s.ending = false;
  s.limit = Math.min(6, s.hands[s.def].length);
}
function settle(s) {
  if (!s.table.length || (!s.taking && open(s).length) || throwers(s).length) return;
  s.ending = true;
  s.auto = { ms: 1600 };
}

export default {
  id: 'durak', name: 'Durak', min: 2, max: 6, piste: 'rot', time: '15 Min.',
  tagline: 'Angreifen, abwehren, nachlegen. Der Letzte ist der Dumme.',
  options: [],
  rules: [
    ['Ziel', 'Sei nicht der Letzte, der noch Karten hat. Der ist der Durak, der Dummkopf.'],
    ['So geht’s', 'Jeder bekommt 6 von 36 Karten (6 bis Ass). Eine Karte bestimmt die Trumpffarbe. Der Angreifer legt eine oder mehrere gleiche Karten, sein linker Nachbar verteidigt.'],
    ['Abwehren', 'Schlage jede Angriffskarte mit einer höheren derselben Farbe oder mit Trumpf. Trumpf schlägst du nur mit höherem Trumpf.'],
    ['Nachlegen', 'Ist alles abgewehrt, dürfen alle anderen Karten nachlegen, deren Wert schon auf dem Tisch liegt. Insgesamt höchstens 6 Karten und nie mehr, als der Verteidiger zu Beginn auf der Hand hatte.'],
    ['Aufnehmen', 'Kann oder will der Verteidiger nicht, nimmt er alles auf und setzt aus. Hat er alles abgewehrt, greift er als Nächster an.'],
    ['Nachziehen', 'Danach füllen alle auf 6 Karten auf, der Verteidiger zuletzt. Ist der Stapel leer, geht es ohne Nachziehen weiter.'],
  ],
  init(n, opts) {
    const d = deck('6');
    const s = { n, opts, fin: [], hands: range(n).map(() => d.splice(-6)) };
    // Trumpfkarte liegt unten; bei 6 Spielern ist es die letzte verteilte Karte
    s.trumpCard = d.length ? d[0] : s.hands[n - 1][5];
    s.trump = suit(s.trumpCard);
    s.deck = d;
    const low = p => Math.min(99, ...s.hands[p].filter(c => suit(c) === s.trump).map(val));
    bout(s, range(n).sort((a, b) => low(a) - low(b))[0]);
    return s;
  },
  turns(s) { return !s.table.length ? [s.att] : !s.taking && open(s).length ? [s.def] : throwers(s); },
  act(s, p, a) {
    need(this.turns(s).includes(p), 'Du bist nicht dran.');
    if (a.a === 'attack') {
      const cs = a.cards || [];
      need(cs.length, 'Such eine Karte aus.');
      const rest = take(s.hands[p], cs);
      if (!s.table.length) need(cs.every(c => rank(c) === rank(cs[0])), 'Zum Angriff nur gleiche Werte.');
      else need(cs.every(c => ranks(s).has(rank(c))), 'Dieser Wert liegt noch nicht auf dem Tisch.');
      need(s.table.length + cs.length <= s.limit, `Höchstens ${s.limit} Angriffskarten.`);
      s.hands[p] = rest;
      s.table.push(...cs.map(c => ({ a: c, d: null })));
      if (!s.taking) s.done = [];
      log(s, `${s.names[p]} ${s.table.length === cs.length ? 'greift an mit' : 'legt nach:'} ${cs.map(cardName).join(', ')}.`);
    } else if (a.a === 'done') {
      need(s.table.length && p !== s.def, 'Du musst angreifen.');
      s.done.push(p);
    } else if (a.a === 'take') {
      need(p === s.def, 'Du verteidigst nicht.');
      s.taking = true; s.done = [];
      log(s, `${s.names[p]} nimmt auf.`);
    } else if (a.a === 'beat') {
      need(p === s.def, 'Du verteidigst nicht.');
      const c = a.cards?.[0];
      const rest = take(s.hands[p], a.cards);
      need(a.cards.length === 1, 'Such genau eine Karte aus.');
      let t = a.table?.[0] && open(s).find(x => x.a === a.table[0]);
      if (!t) {
        const can = open(s).filter(x => beats(s, c, x.a));
        need(can.length, 'Damit kannst du nichts schlagen.');
        need(can.length === 1, 'Tippe auch die Karte an, die du schlagen willst.');
        t = can[0];
      }
      need(beats(s, c, t.a), `${cardName(c)} schlägt ${cardName(t.a)} nicht.`);
      t.d = c;
      s.hands[p] = rest;
      s.done = [];
      log(s, `${s.names[p]} schlägt ${cardName(t.a)} mit ${cardName(c)}.`);
    } else need(false, 'Das geht nicht.');
    settle(s);
  },
  auto(s) {
    const { att, def, taking } = s, before = s.fin.length;
    if (taking) s.hands[def].push(...s.table.flatMap(t => t.d ? [t.a, t.d] : [t.a]));
    else log(s, `${s.names[def]} hat alles abgewehrt.`);
    for (let k = 0; k <= s.n; k++) {
      const p = k === s.n ? def : (att + k) % s.n;
      if ((p === def && k < s.n) || s.fin.includes(p)) continue;
      while (s.hands[p].length < 6 && s.deck.length) s.hands[p].push(s.deck.pop());
    }
    if (!s.deck.length) for (let k = 0; k < s.n; k++) {
      const p = (att + k) % s.n;
      if (!s.fin.includes(p) && !s.hands[p].length) { s.fin.push(p); log(s, `${s.names[p]} ist raus und in Sicherheit.`); }
    }
    const a = active(s);
    if (a.length <= 1) {
      s.order = [...s.fin, ...a];
      s.table = [];
      finish(s, a.length ? `${s.names[a[0]]} ist der Durak!` : 'Unentschieden, kein Durak', s.order.map(p => ({ p, text: a[0] === p ? 'Durak' : 'In Sicherheit' })), a.length || before ? s.fin.slice(0, 1) : []);
      return;
    }
    bout(s, taking || s.fin.includes(def) ? nextOf(s, def) : def);
  },
  view(s, p) {
    const my = p != null && !s.ending && this.turns(s).includes(p);
    const hand = p == null ? [] : bySuit(s.hands[p], s.trump);
    const actions = [];
    let playable = null, hint = '';
    if (my && p === s.def) {
      playable = hand.filter(c => open(s).some(t => beats(s, c, t.a)));
      actions.push({ id: 'take', label: 'Aufnehmen', style: 'danger' }, { id: 'beat', label: 'Schlagen', pick: [1, 1], tpick: [0, 1], style: 'primary' });
      hint = playable.length ? 'Schlag die Karten oder nimm auf.' : 'Du kannst nichts schlagen.';
    } else if (my && !s.table.length) {
      actions.push({ id: 'attack', label: 'Angreifen', pick: [1, Math.min(4, s.limit)], same: true, style: 'primary' });
      hint = `Greif ${s.names[s.def]} an.`;
    } else if (my) {
      playable = throwable(s, p);
      actions.push({ id: 'done', label: 'Nichts nachlegen' }, { id: 'attack', label: 'Nachlegen', pick: [1, s.limit - s.table.length], style: 'primary' });
      hint = s.taking ? `${s.names[s.def]} nimmt auf. Noch was dazulegen?` : 'Möchtest du nachlegen?';
    }
    return {
      seats: s.hands.map((h, i) => ({ n: h.length, out: s.fin.includes(i), tag: s.fin.includes(i) ? 'raus' : i === s.def ? (s.taking ? 'nimmt auf' : 'verteidigt') : i === s.att ? 'greift an' : '' })),
      center: [
        s.deck.length ? { k: 'pile', n: s.deck.length, under: s.trumpCard, label: `${s.deck.length} im Stapel` } : { k: 'text', big: `${SUIT_SIGN[s.trump]} ${SUIT_NAME[s.trump]}`, small: 'ist Trumpf' },
        s.table.length ? { k: 'pairs', pairs: s.table, sel: my && p === s.def && open(s).length > 1 } : { k: 'text', big: `${s.names[s.att]} greift an`, small: `${s.names[s.def]} verteidigt` },
      ],
      hand, playable, actions, hint, why: p === s.def ? 'Damit kannst du nichts schlagen.' : 'Dieser Wert liegt noch nicht auf dem Tisch.', foot: `Trumpf: ${SUIT_SIGN[s.trump]} ${SUIT_NAME[s.trump]}`,
    };
  },
  bot(s, p) {
    const cost = c => val(c) + (suit(c) === s.trump ? 20 : 0);
    const h = [...s.hands[p]].sort((a, b) => cost(a) - cost(b));
    if (!s.table.length) return { a: 'attack', cards: h.filter(c => rank(c) === rank(h[0]) && (suit(c) !== s.trump || c === h[0])).slice(0, s.limit) };
    if (p === s.def) {
      const t = open(s)[0], c = h.find(x => beats(s, x, t.a));
      const left = [...h];
      if (!open(s).every(o => { const i = left.findIndex(x => beats(s, x, o.a)); return i >= 0 && left.splice(i, 1); })) return { a: 'take' };
      return c && (cost(c) < 28 || s.deck.length < 6) ? { a: 'beat', cards: [c], table: [t.a] } : { a: 'take' };
    }
    const c = throwable(s, p).sort((a, b) => cost(a) - cost(b))[0];
    return cost(c) < (s.deck.length ? 10 : 25) ? { a: 'attack', cards: [c] } : { a: 'done' };
  },
};
