import { deck, rank, need, log, finish, range } from '../cards.js';

export function count(h) {
  let t = 0, aces = 0;
  for (const c of h) { const r = rank(c); if (r === 'A') { aces++; t += 11; } else t += 'TJQK'.includes(r) ? 10 : +r; }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { t, soft: aces > 0 };
}
const total = h => count(h).t;
const bj = h => h.length === 2 && total(h) === 21;
const inn = s => range(s.n).filter(p => s.bet[p] > 0);
const waiting = s => range(s.n).filter(p => s.chips[p] > 0 && !s.bet[p]);

function newRound(s) {
  s.round++;
  if (s.deck.length < s.n * 6 + 10) s.deck = deck('2', 4);
  s.bet = Array(s.n).fill(0); s.hands = range(s.n).map(() => []); s.bank = [];
  s.phase = 'bet'; s.turn = null; s.res = null;
}
function advance(s, from) {
  for (let p = from + 1; p < s.n; p++) if (s.bet[p] && total(s.hands[p]) < 21) { s.turn = p; return; }
  s.turn = null; s.phase = 'bank'; s.auto = { ms: 1300 };
}

export default {
  id: 'siebzehnvier', name: '17 und 4', min: 1, max: 7, piste: 'blau', time: '15 Min.',
  tagline: 'Alle gegen die Bank. Näher an 21, aber nicht drüber.',
  options: [{ id: 'rounds', label: 'Runden', values: [[5, '5'], [10, '10'], [20, '20']], def: 10 }],
  rules: [
    ['Ziel', 'Komm mit deinen Karten näher an 21 als die Bank, ohne drüber zu gehen. Alle spielen gleichzeitig gegen die Bank, die übernimmt das Handy.'],
    ['Werte', 'Zahlen zählen ihren Wert, Bilder 10, das Ass 11 oder 1, je nachdem was besser passt.'],
    ['So geht’s', 'Jeder startet mit 100 Chips und setzt. Dann bekommst du zwei offene Karten. Nimm weitere Karten oder bleib stehen. Verdoppeln heißt: doppelter Einsatz und genau eine Karte.'],
    ['Die Bank', 'Zeigt zuerst nur eine Karte. Sie muss bis 16 ziehen und ab 17 stehen bleiben.'],
    ['Auszahlung', 'Gewonnen: Einsatz verdoppelt. 21 mit den ersten zwei Karten: anderthalbfacher Gewinn. Gleichstand: Einsatz zurück.'],
    ['Ende', 'Nach der letzten Runde gewinnt, wer die meisten Chips hat. Hat vorher nur noch einer Chips, ist sofort Schluss.'],
  ],
  init(n, opts) {
    const s = { n, opts, fin: [], chips: Array(n).fill(100), round: 0, deck: [] };
    newRound(s);
    return s;
  },
  turns: s => s.phase === 'bet' ? waiting(s) : s.turn === null ? [] : [s.turn],
  act(s, p, a) {
    if (s.phase === 'bet') {
      const b = a.v?.[0];
      need(a.a === 'bet' && !s.bet[p], 'Du hast schon gesetzt.');
      need(Number.isInteger(b) && b > 0 && b <= s.chips[p], 'So viel hast du nicht.');
      s.bet[p] = b; s.chips[p] -= b;
      log(s, `${s.names[p]} setzt ${b}.`);
      if (range(s.n).some(q => s.chips[q] > 0 && !s.bet[q])) return;
      for (const q of inn(s)) s.hands[q] = s.deck.splice(-2);
      s.bank = s.deck.splice(-2);
      s.phase = 'play';
      if (bj(s.bank)) { s.turn = null; s.phase = 'bank'; s.auto = { ms: 1300 }; } else advance(s, -1);
      return;
    }
    need(s.turn === p, 'Du bist nicht dran.');
    const h = s.hands[p];
    if (a.a === 'stand') { log(s, `${s.names[p]} bleibt bei ${total(h)}.`); return advance(s, p); }
    if (a.a === 'double') {
      need(h.length === 2 && s.chips[p] >= s.bet[p], 'Verdoppeln geht gerade nicht.');
      s.chips[p] -= s.bet[p]; s.bet[p] *= 2;
    } else need(a.a === 'hit', 'Das geht nicht.');
    h.push(s.deck.pop());
    const t = total(h);
    log(s, `${s.names[p]} ${a.a === 'double' ? 'verdoppelt' : 'nimmt eine Karte'}: ${t}${t > 21 ? ', überkauft!' : ''}`);
    if (a.a === 'double' || t >= 21) advance(s, p);
  },
  auto(s) {
    if (s.res) {
      if (s.round < s.opts.rounds && s.chips.filter(c => c > 0).length >= Math.min(2, s.n)) return newRound(s);
      const order = s.order = range(s.n).sort((a, b) => s.chips[b] - s.chips[a]);
      const best = s.chips[order[0]];
      const win = best ? order.filter(p => s.chips[p] === best) : [];
      finish(s, best ? `${win.map(p => s.names[p]).join(' und ')} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}` : 'Die Bank gewinnt', order.map(p => ({ p, text: `${s.chips[p]} Chips` })), win);
      return;
    }
    const live = inn(s).some(p => total(s.hands[p]) <= 21 && !bj(s.hands[p]));
    if (live && total(s.bank) < 17) { s.bank.push(s.deck.pop()); s.auto = { ms: 1100 }; return; }
    const b = total(s.bank);
    s.res = {};
    for (const p of inn(s)) {
      const h = s.hands[p], t = total(h), e = s.bet[p];
      let back = 0;
      if (t > 21) back = 0;
      else if (bj(h) && !bj(s.bank)) back = e + Math.ceil(e * 1.5);
      else if (bj(s.bank) && !bj(h)) back = 0;
      else if (b > 21 || t > b) back = 2 * e;
      else if (t === b) back = e;
      s.chips[p] += back;
      s.res[p] = back - e;
    }
    log(s, `Die Bank hat ${b}${b > 21 ? ', überkauft!' : '.'}`);
    s.auto = { ms: 5500 };
  },
  view(s, p) {
    const actions = [];
    const c = p == null ? 0 : s.chips[p];
    if (p != null && s.phase === 'bet' && waiting(s).includes(p)) {
      const o = [5, 10, 25, 50].filter(x => x < c).map(x => [x, String(x)]);
      actions.push({ id: 'bet', label: 'Einsatz wählen', style: 'primary', choose: [{ title: `Wie viel setzt du? Du hast ${c} Chips.`, grid: 1, opts: [...o, [c, `Alles (${c})`]] }] });
    }
    if (p != null && s.turn === p) {
      if (s.hands[p].length === 2 && c >= s.bet[p]) actions.push({ id: 'double', label: 'Verdoppeln' });
      actions.push({ id: 'stand', label: 'Stehen bleiben' }, { id: 'hit', label: 'Karte', style: 'primary' });
    }
    const hide = s.phase === 'play';
    return {
      seats: range(s.n).map(i => ({
        cards: i !== p && s.hands[i].length ? s.hands[i] : null, out: !s.chips[i] && !s.bet[i], pts: s.chips[i],
        tag: s.res && s.res[i] != null ? `${s.res[i] > 0 ? '+' : ''}${s.res[i]}` : s.hands[i].length ? `${total(s.hands[i])} für ${s.bet[i]}` : s.bet[i] ? `setzt ${s.bet[i]}` : '',
        good: !!(s.res && s.res[i] > 0),
      })),
      center: s.phase === 'bet' ? [{ k: 'text', big: `Runde ${s.round} von ${s.opts.rounds}`, small: 'Macht eure Einsätze' }]
        : [{ k: 'cards', cards: hide ? [s.bank[0], ''] : s.bank, label: hide ? 'Bank' : `Bank: ${total(s.bank)}` },
          ...(s.res && p != null && s.res[p] != null ? [{ k: 'text', big: s.res[p] > 0 ? `+${s.res[p]} Chips` : s.res[p] < 0 ? `${s.res[p]} Chips` : 'Unentschieden', small: '', tone: s.res[p] > 0 ? 'good' : s.res[p] < 0 ? 'bad' : '' }] : [])],
      hand: p == null ? [] : s.hands[p], actions,
      foot: p == null ? '' : `${c} Chips${s.bet[p] ? `, Einsatz ${s.bet[p]}` : ''}${s.hands[p].length ? `, deine Karten: ${total(s.hands[p])}` : ''}`,
    };
  },
  bot(s, p) {
    if (s.phase === 'bet') return { a: 'bet', v: [Math.min(10, s.chips[p])] };
    return { a: total(s.hands[p]) < (total([s.bank[0]]) >= 7 ? 17 : 13) ? 'hit' : 'stand' };
  },
};
