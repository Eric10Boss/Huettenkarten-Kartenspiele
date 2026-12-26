import { deck, bySuit, rank, suit, val, cardName, need, take, log, finish, range, rnd, pick } from '../cards.js';

const pt = c => ({ A: 11, K: 10, Q: 10, J: 10, T: 10 })[rank(c)] ?? +rank(c);
export function score(h) {
  if (h.every(c => rank(c) === rank(h[0]))) return rank(h[0]) === 'A' ? 33 : 30.5;
  return Math.max(...'CSHD'.split('').map(x => h.filter(c => suit(c) === x).reduce((a, c) => a + pt(c), 0)));
}
const fmt = v => String(v).replace('.', ',');
const alive = s => range(s.n).filter(p => s.lives[p] >= 0);
const nxt = (s, p) => { do p = (p + 1) % s.n; while (s.lives[p] < 0); return p; };

function deal(s) {
  s.deck = deck('7');
  s.hands = range(s.n).map(p => s.lives[p] >= 0 ? s.deck.splice(-3) : []);
  s.mid = s.deck.splice(-3);
  s.knock = null; s.passes = 0; s.reveal = null; s.round++;
  s.turn = s.lives[s.starter] >= 0 ? s.starter : nxt(s, s.starter);
  s.starter = s.turn;
  s.choosing = true;
}
function endRound(s, why) {
  const a = alive(s), sc = {};
  for (const p of a) sc[p] = score(s.hands[p]);
  const fire = a.some(p => sc[p] === 33);
  const low = Math.min(...a.map(p => sc[p]));
  const losers = fire ? a.filter(p => sc[p] !== 33) : a.filter(p => sc[p] === low);
  s.reveal = { sc, losers, why: fire ? 'Feuer! Alle anderen verlieren ein Leben.' : why };
  for (const p of losers) s.lives[p]--;
  const dead = losers.filter(p => s.lives[p] < 0);
  if (dead.length) s.outs.push(dead);
  log(s, `${losers.map(p => s.names[p]).join(', ')} ${losers.length > 1 ? 'verlieren' : 'verliert'} ein Leben.`);
  s.auto = { ms: 4000 + 450 * a.length };
}
function check(s, p) {
  const v = score(s.hands[p]);
  if (v !== 31 && v !== 33) return false;
  log(s, `${s.names[p]} hat ${v === 33 ? 'Feuer' : '31'}!`);
  endRound(s, `${s.names[p]} hat 31.`);
  return true;
}
function advance(s) {
  const q = nxt(s, s.turn);
  if (s.knock === q) return endRound(s, `${s.names[s.knock]} hat geklopft.`);
  if (s.knock === null && s.passes >= alive(s).length) {
    if (s.deck.length < 3) return endRound(s, 'Keine Karten mehr im Stapel.');
    s.mid = s.deck.splice(-3); s.passes = 0;
    log(s, 'Alle schieben: drei neue Karten in der Mitte.');
  }
  s.turn = q;
}

export default {
  id: 'schwimmen', name: 'Schwimmen', min: 2, max: 9, piste: 'blau', time: '20 Min.',
  tagline: 'Karten tauschen bis 31. Wer untergeht, ist raus.',
  options: [{ id: 'lives', label: 'Leben', values: [[1, '1 + Schwimmen'], [2, '2 + Schwimmen'], [3, '3 + Schwimmen']], def: 3 }],
  rules: [
    ['Ziel', 'Sammle auf der Hand möglichst viele Punkte in einer Farbe. Wer am Ende einer Runde am wenigsten hat, verliert ein Leben.'],
    ['Punkte', 'Ass 11, Bild und Zehn je 10, sonst der Kartenwert. Es zählt nur eine Farbe. Drei Gleiche zählen 30,5. Drei Asse sind „Feuer“ und zählen 33.'],
    ['So geht’s', 'Jeder hat 3 Karten, 3 liegen offen in der Mitte. Wer anfängt, darf seine Hand behalten oder sie gegen drei unbekannte Karten tauschen. Die abgelegte Hand liegt dann offen in der Mitte.'],
    ['Du bist dran', 'Tausche eine Karte mit der Mitte, tausche alle drei, schiebe oder klopfe. Schieben alle nacheinander, kommen drei neue Karten in die Mitte.'],
    ['Klopfen', 'Nach dem Klopfen darf jeder andere noch genau einmal ziehen. Dann wird aufgedeckt.'],
    ['31 und Feuer', 'Bei genau 31 endet die Runde sofort. Bei Feuer verlieren alle anderen ein Leben.'],
    ['Schwimmen', 'Wer kein Leben mehr hat, schwimmt. Verliert er dann noch einmal, ist er raus. Der Letzte im Spiel gewinnt.'],
  ],
  init(n, opts) {
    const s = { n, opts, lives: Array(n).fill(opts.lives), round: 0, starter: rnd(n), outs: [], fin: [] };
    deal(s);
    return s;
  },
  turns: s => [s.turn],
  act(s, p, a) {
    need(s.turn === p, 'Du bist nicht dran.');
    if (s.choosing) {
      need(a.a === 'keep' || a.a === 'other', 'Erst entscheiden: behalten oder tauschen.');
      if (a.a === 'other') [s.hands[p], s.mid] = [s.mid, s.hands[p]];
      log(s, `${s.names[p]} ${a.a === 'keep' ? 'behält die Hand' : 'nimmt die anderen drei'}.`);
      s.choosing = false;
      for (const q of alive(s)) if (check(s, q)) return;
      return;
    }
    if (a.a === 'swap') {
      const c = a.cards?.[0], m = a.table?.[0];
      need(a.cards?.length === 1 && a.table?.length === 1 && s.mid.includes(m), 'Wähle eine Karte von dir und eine aus der Mitte.');
      s.hands[p] = [...take(s.hands[p], [c]), m];
      s.mid = s.mid.map(x => x === m ? c : x);
      s.passes = 0;
      log(s, `${s.names[p]} nimmt ${cardName(m)} und legt ${cardName(c)}.`);
    } else if (a.a === 'all') {
      [s.hands[p], s.mid] = [s.mid, s.hands[p]];
      s.passes = 0;
      log(s, `${s.names[p]} tauscht alle drei Karten.`);
    } else if (a.a === 'pass') {
      s.passes++;
      log(s, `${s.names[p]} schiebt.`);
    } else if (a.a === 'knock') {
      need(s.knock === null, 'Es wurde schon geklopft.');
      s.knock = p;
      log(s, `${s.names[p]} klopft!`);
    } else need(false, 'Das geht nicht.');
    if (!check(s, p)) advance(s);
  },
  auto(s) {
    const a = alive(s);
    if (a.length <= 1) {
      const groups = [...s.outs]; if (a.length) groups.push(a);
      groups.reverse();
      const win = groups[0];
      s.order = groups.flat();
      finish(s, win.length > 1 ? 'Unentschieden' : `${s.names[win[0]]} gewinnt`, groups.flatMap((g, i) => g.map(p => ({ p, text: i ? 'Untergegangen' : s.lives[p] > 0 ? `${s.lives[p]} Leben übrig` : 'Überlebt' }))), win);
      return;
    }
    s.starter = nxt(s, s.starter);
    deal(s);
  },
  view(s, p) {
    const my = p != null && s.turn === p && !s.reveal;
    const rv = s.reveal;
    const hand = p == null ? [] : bySuit(s.hands[p]);
    const actions = [];
    if (my && s.choosing) actions.push({ id: 'other', label: 'Andere drei nehmen' }, { id: 'keep', label: 'Behalten', style: 'primary' });
    else if (my) {
      actions.push({ id: 'pass', label: 'Schieben' });
      if (s.knock === null) actions.push({ id: 'knock', label: 'Klopfen', style: 'danger' });
      actions.push({ id: 'all', label: 'Alle 3 tauschen' }, { id: 'swap', label: 'Tauschen', pick: [1, 1], tpick: [1, 1], style: 'primary' });
    }
    return {
      seats: s.lives.map((l, i) => ({
        out: l < 0, cards: rv && s.hands[i].length ? bySuit(s.hands[i]) : null,
        tag: rv && rv.sc[i] != null ? `${fmt(rv.sc[i])} Punkte${rv.losers.includes(i) ? ', verliert' : ''}` : s.knock === i ? 'geklopft' : '',
        lives: Math.max(0, l), swim: l === 0,
      })),
      center: rv ? [{ k: 'text', big: rv.losers.length > 2 ? `${rv.losers.length} verlieren ein Leben` : `${rv.losers.map(i => s.names[i]).join(' und ')} ${rv.losers.length > 1 ? 'verlieren' : 'verliert'} ein Leben`, small: rv.why, tone: 'claim' }]
        : s.choosing ? [{ k: 'cards', cards: ['', '', ''], label: `${s.names[s.turn]} entscheidet über die Starthand` }]
          : [{ k: 'cards', cards: s.mid, sel: my, label: s.knock !== null ? `${s.names[s.knock]} hat geklopft: letzte Züge` : 'Mitte' }],
      hand, actions,
      foot: hand.length && !rv ? `Deine Hand zählt ${fmt(score(hand))}` : '',
      hint: my ? (s.choosing ? 'Behältst du diese Karten?' : 'Tippe eine deiner Karten und eine aus der Mitte an.') : '',
    };
  },
  bot(s, p) {
    const h = s.hands[p], now = score(h);
    if (s.choosing) return { a: now >= 20 ? 'keep' : 'other' };
    let best = { v: now, act: null };
    for (const c of h) for (const m of s.mid) {
      const v = score([...h.filter(x => x !== c), m]);
      if (v > best.v) best = { v, act: { a: 'swap', cards: [c], table: [m] } };
    }
    if (score(s.mid) > best.v) best = { v: score(s.mid), act: { a: 'all' } };
    if (best.v < 31 && now >= 27 && s.knock === null) return { a: 'knock' };
    return best.act || (now >= 22 && s.knock === null && rnd(2) ? { a: 'knock' } : { a: 'pass' });
  },
};
