import { deck, dealAll, byRank, rank, isRed, cardName, RANK_NAME, need, nextOf, log, finish, range, rnd, shuffle } from '../cards.js';

const active = s => range(s.n).filter(p => s.hands[p].length);
const has = s => p => s.hands[p].length > 0;
function pairs(s, p) {
  const found = [], keep = [];
  for (const c of s.hands[p]) {
    const i = keep.findIndex(x => rank(x) === rank(c) && isRed(x) === isRed(c));
    if (i >= 0) found.push([keep.splice(i, 1)[0], c]); else keep.push(c);
  }
  s.hands[p] = keep;
  if (found.length && !keep.length && !s.fin.includes(p)) s.fin.push(p);
  return found;
}

export default {
  id: 'schwarzerpeter', name: 'Schwarzer Peter', min: 2, max: 8, piste: 'blau', time: '10 Min.',
  tagline: 'Blind ziehen und hoffen, dass es nicht der Pik-Bube ist.',
  options: [],
  rules: [
    ['Ziel', 'Werde alle Karten los und bleib nicht auf dem Schwarzen Peter sitzen. Das ist der Pik-Bube.'],
    ['So geht’s', 'Der Kreuz-Bube wird aussortiert, alle anderen Karten werden verteilt. Paare mit gleichem Wert und gleicher Farbe (rot oder schwarz) werden automatisch abgelegt.'],
    ['Du bist dran', 'Zieh blind eine Karte vom nächsten Mitspieler. Ergibt sie ein Paar, wird es abgelegt. Dann ist der an der Reihe, von dem du gezogen hast.'],
    ['Ende', 'Wer keine Karten mehr hat, ist gerettet. Der Letzte sitzt mit dem Schwarzen Peter da und verliert.'],
  ],
  init(n, opts) {
    const s = { n, opts, fin: [], turn: rnd(n), shown: null, fresh: null };
    s.hands = dealAll(deck(n === 4 || n === 5 ? '7' : '2').filter(c => c !== 'CJ0'), n);
    range(n).forEach(p => pairs(s, p));
    s.hands.forEach((h, p) => { if (!h.length && !s.fin.includes(p)) s.fin.push(p); });
    if (!s.hands[s.turn].length) s.turn = nextOf(s, s.turn, has(s));
    return s;
  },
  turns: s => [s.turn],
  begin(s) { this.done(s); },
  done(s) {
    const a = active(s);
    if (a.length > 1) return false;
    s.order = [...s.fin, ...a];
    finish(s, `${s.names[a[0]]} ist der Schwarze Peter!`, s.order.map(p => ({ p, text: p === a[0] ? 'Schwarzer Peter' : 'Gerettet' })), s.fin.slice(0, 1));
    return true;
  },
  act(s, p, a) {
    need(s.turn === p && a.a === 'draw', 'Du bist nicht dran.');
    const q = nextOf(s, p, has(s));
    const i = a.i;
    need(Number.isInteger(i) && i >= 0 && i < s.hands[q].length, 'Tippe eine verdeckte Karte an.');
    const [c] = s.hands[q].splice(i, 1);
    if (!s.hands[q].length) { s.fin.push(q); log(s, `${s.names[q]} ist gerettet.`); }
    s.hands[p].push(c);
    const f = pairs(s, p);
    s.fresh = { p, c, q };
    s.shown = f.length ? { p, cards: f[0] } : null;
    log(s, f.length ? `${s.names[p]} zieht bei ${s.names[q]} und legt ein Paar ab: ${RANK_NAME[rank(c)]}.` : `${s.names[p]} zieht bei ${s.names[q]}. Kein Paar.`);
    if (f.length && !s.hands[p].length) log(s, `${s.names[p]} ist gerettet.`);
    s.hands.forEach(shuffle);
    if (this.done(s)) return;
    s.turn = s.hands[q].length ? q : nextOf(s, q, has(s));
  },
  view(s, p) {
    const my = p === s.turn;
    const q = nextOf(s, s.turn, has(s));
    const lost = p != null && s.fresh?.q === p && !s.over ? `${s.names[s.fresh.p]} hat dir ${cardName(s.fresh.c)} abgenommen. ` : '';
    const f = p != null && s.fresh?.p === p && s.hands[p].includes(s.fresh.c) ? [s.fresh.c] : [];
    return {
      seats: s.hands.map((h, i) => ({ n: h.length, out: !h.length, tag: h.length ? '' : 'gerettet' })),
      center: [
        ...(s.shown ? [{ k: 'cards', cards: s.shown.cards, label: `Paar von ${s.names[s.shown.p]}` }] : []),
        my ? { k: 'fan', n: s.hands[q].length, act: 'draw', label: `Zieh eine Karte von ${s.names[q]}` }
          : { k: 'text', big: `${s.names[s.turn]} zieht`, small: `bei ${q === p ? 'dir' : s.names[q]}` },
      ],
      hand: p == null ? [] : byRank(s.hands[p]), fresh: f, actions: [],
      hint: f.length ? `Du hast ${cardName(f[0])} gezogen.` : lost + (my ? 'Tippe eine verdeckte Karte an.' : ''),
    };
  },
  bot(s, p) { return { a: 'draw', i: rnd(s.hands[nextOf(s, p, has(s))].length) }; },
};
