import { deck, dealAll, byRank, rank, RANKS, RANK_NAME, countName, need, take, nextOf, log, finish, range, rnd, pick } from '../cards.js';

const karten = n => n === 1 ? '1 Karte' : `${n} Karten`;
const active = s => range(s.n).filter(p => !s.fin.includes(p));
const claimable = s => [...RANKS].filter(r => s.ranks.includes(r) && !s.gone.includes(r) && !(s.opts.ace && r === 'A'));

function out(s, p) {
  if (s.fin.includes(p) || s.hands[p].length) return;
  s.fin.push(p);
  log(s, `${s.names[p]} ist alle Karten los!`);
}
function end(s, extraLast = []) {
  const rest = active(s).filter(p => !extraLast.includes(p)).sort((a, b) => s.hands[a].length - s.hands[b].length);
  const order = [...s.fin, ...rest, ...extraLast];
  finish(s, `${s.names[order[0]]} gewinnt`, order.map((p, i) => ({ p, text: i === order.length - 1 ? 'Verloren' : `Platz ${i + 1}` })), [order[0]]);
  s.order = order;
}
function quartets(s, p) {
  for (const r of s.ranks) {
    const four = s.hands[p].filter(c => rank(c) === r);
    if (four.length < 4) continue;
    if (r === 'A' && s.opts.ace) {
      log(s, `${s.names[p]} hat alle vier Asse und verliert!`);
      end(s, [p]);
      return;
    }
    s.hands[p] = s.hands[p].filter(c => rank(c) !== r);
    s.gone.push(r);
    log(s, `${s.names[p]} legt vier Gleiche ab: ${RANK_NAME[r]}`);
  }
}
function check(s) {
  if (s.over) return true;
  if (active(s).length <= 1 || (!s.pile.length && !claimable(s).length)) end(s);
  else if (!s.pile.length && active(s).every(p => s.hands[p].every(c => rank(c) === 'A')) && s.opts.ace) end(s);
  return !!s.over;
}

export default {
  id: 'luegen', name: 'Lügen', min: 2, max: 8, piste: 'blau', time: '15 Min.',
  tagline: 'Verdeckt legen, dreist ansagen, nicht erwischen lassen.',
  options: [
    { id: 'all', label: 'Wer darf „Lüge!“ rufen?', values: [[0, 'Nur der Nächste'], [1, 'Alle']], def: 0 },
    { id: 'aside', label: 'Zu zweit: 8 Karten weglegen', values: [[0, 'Nein'], [1, 'Ja, mehr Ungewissheit']], def: 0 },
    { id: 'ace', label: 'Asse', values: [[0, 'Normal'], [1, 'Darf man nie ansagen']], def: 0 },
  ],
  rules: [
    ['Ziel', 'Werde als Erster alle Karten los. Wer am Ende noch Karten hat, verliert.'],
    ['So geht’s', 'Alle Karten werden verteilt. Wer anfängt, legt 1 bis 4 Karten verdeckt hin und sagt einen Wert an, zum Beispiel „2 Damen“. Ob das stimmt, weiß nur er.'],
    ['Du bist dran', 'Entweder du glaubst es und legst selbst 1 bis 4 Karten drauf. Die gelten dann als derselbe Wert, egal was es wirklich ist. Oder du rufst „Lüge!“ und die zuletzt gelegten Karten werden aufgedeckt.'],
    ['Aufgedeckt', 'War es gelogen, nimmt der Lügner den ganzen Stapel und du fängst neu an. War es die Wahrheit, nimmst du den Stapel und der Spieler nach dir fängt an.'],
    ['Vier Gleiche', 'Wer alle vier Karten eines Werts auf der Hand hat, legt sie automatisch offen ab. Diesen Wert kann danach niemand mehr ansagen.'],
    ['Letzte Karte', 'Wer seine letzte Karte legt, ist erst raus, wenn niemand zweifelt oder die Ansage gestimmt hat.'],
    ['Variante Asse', 'Asse darf man nie ansagen, also wird man sie nur durch Lügen los. Wer alle vier Asse sammelt, verliert sofort.'],
    ['Variante zu zweit', 'Zu zweit weiß man sonst genau, was der andere hat. Auf Wunsch bleiben 8 unbekannte Karten aus dem Spiel.'],
    ['Karten', '32 Karten bei 2 bis 4 Spielern, 52 Karten ab 5 Spielern.'],
  ],
  init(n, opts) {
    const from = n <= 4 ? '7' : '2';
    const d = deck(from);
    if (n === 2 && opts.aside) d.splice(-8);
    const s = { n, opts, hands: dealAll(d, n), ranks: [...RANKS.slice(RANKS.indexOf(from))], pile: [], last: null, rank: null, gone: [], fin: [], turn: rnd(n), reveal: null };
    s.start = true;
    return s;
  },
  begin(s) { for (const p of range(s.n)) if (!s.over) { quartets(s, p); if (!s.over) out(s, p); } if (!check(s) && s.fin.includes(s.turn)) s.turn = nextOf(s, s.turn); },
  turns: s => [s.turn],
  mayAct: (s, p) => p === s.turn || (s.opts.all && s.last && s.last.p !== p && !s.fin.includes(p)),
  act(s, p, a) {
    if (a.a === 'doubt') {
      need(s.last && s.last.p !== p && !s.fin.includes(p) && (s.turn === p || s.opts.all), 'Du kannst gerade nicht zweifeln.');
      // Beim schnellen „Alle dürfen rufen“ darf der Ruf nicht den Falschen treffen
      need(!a.v || a.v[0] === s.pile.length, 'Zu spät, es wurde schon weitergelegt.');
      const shown = s.pile.slice(-s.last.n);
      const lie = shown.some(c => rank(c) !== s.rank);
      s.reveal = { cards: shown, lie, by: p, of: s.last.p };
      log(s, `${s.names[p]} ruft „Lüge!“ – ${lie ? 'zu Recht' : 'falsch gedacht'}! ${s.names[lie ? s.last.p : p]} nimmt ${karten(s.pile.length)}.`);
      s.auto = { ms: 4500 };
      return;
    }
    need(a.a === 'lay' && s.turn === p, 'Du bist nicht dran.');
    const cards = a.cards || [];
    need(cards.length >= 1 && cards.length <= 4, 'Lege 1 bis 4 Karten.');
    const r = s.rank || a.v?.[0];
    need(claimable(s).includes(r), 'Sag einen gültigen Wert an.');
    const rest = take(s.hands[p], cards);
    if (s.last) { out(s, s.last.p); if (check(s)) return; }
    s.hands[p] = rest;
    s.rank = r;
    s.pile.push(...cards);
    s.last = { p, n: cards.length };
    log(s, `${s.names[p]}: „${countName(cards.length, r)}“`);
    s.turn = nextOf(s, p);
  },
  auto(s) {
    const { lie, by, of } = s.reveal;
    const taker = lie ? of : by;
    s.hands[taker].push(...s.pile);
    s.pile = []; s.last = null; s.rank = null; s.reveal = null;
    if (!lie) out(s, of);
    quartets(s, taker);
    if (s.over) return;
    out(s, taker);
    if (check(s)) return;
    s.turn = lie ? by : nextOf(s, by);
    if (s.fin.includes(s.turn)) s.turn = nextOf(s, s.turn);
  },
  view(s, p) {
    const center = [];
    const rv = s.reveal;
    if (rv) {
      center.push({ k: 'text', big: rv.lie ? 'Gelogen!' : 'Wahrheit!', small: `${s.names[rv.of]} sagte: ${countName(rv.cards.length, s.rank)}`, tone: rv.lie ? 'bad' : 'good' });
      center.push({ k: 'cards', cards: rv.cards, label: `${s.names[rv.lie ? rv.of : rv.by]} nimmt ${karten(s.pile.length)}` });
    } else if (s.last) {
      center.push({ k: 'text', big: countName(s.last.n, s.rank), small: `sagt ${s.names[s.last.p]}`, tone: 'claim' });
      center.push({ k: 'pile', n: s.pile.length, top: s.last.n, label: `${karten(s.pile.length)} im Stapel` });
    } else center.push({ k: 'text', big: 'Freier Tisch', small: `${s.names[s.turn]} sagt einen neuen Wert an` });
    const actions = [];
    const me = p != null && !s.fin.includes(p) && !rv;
    if (me && s.last && s.last.p !== p && (s.turn === p || s.opts.all)) actions.push({ id: 'doubt', v: [s.pile.length], label: 'Lüge!', style: 'danger' });
    if (me && s.turn === p) actions.push(s.rank
      ? { id: 'lay', label: `Als ${RANK_NAME[s.rank]} legen`, pick: [1, 4], style: 'primary' }
      : { id: 'lay', label: 'Legen und ansagen', pick: [1, 4], style: 'primary', choose: [{ title: 'Was sagst du an?', grid: 1, opts: claimable(s).map(r => [r, RANK_NAME[r]]) }] });
    return {
      seats: s.hands.map((h, i) => ({ n: h.length, out: s.fin.includes(i), tag: s.fin.includes(i) ? `Platz ${s.fin.indexOf(i) + 1}` : '' })),
      center, actions, hand: p == null ? [] : byRank(s.hands[p]),
      hint: rv || !me ? '' : s.turn !== p ? (actions.length ? `${s.names[s.turn]} ist dran. Du darfst trotzdem „Lüge!“ rufen.` : '')
        : !s.last ? 'Such 1 bis 4 Karten aus.'
          : !s.hands[s.last.p].length ? `Letzte Karte von ${s.names[s.last.p]}! Legst du drauf, ist ${s.names[s.last.p]} raus.` : 'Glauben und drauflegen oder zweifeln?',
      foot: s.gone.length ? `Schon abgelegt: ${s.gone.map(r => RANK_NAME[r]).join(', ')}` : '',
    };
  },
  bot(s, p) {
    const h = s.hands[p];
    if (s.last && s.last.p !== p) {
      const mine = h.filter(c => rank(c) === s.rank).length;
      const lastOut = !s.hands[s.last.p].length;
      if (mine + s.last.n > 4 || (lastOut && (active(s).length === 2 || rnd(10) < 8)) || rnd(100) < 8 + s.last.n * 5 + Math.max(0, s.pile.length + mine - 4) * 7) return { a: 'doubt' };
    }
    const ok = claimable(s);
    let r = s.rank;
    if (!r) {
      const own = ok.filter(x => h.some(c => rank(c) === x));
      r = own.length ? own.sort((a, b) => h.filter(c => rank(c) === b).length - h.filter(c => rank(c) === a).length)[0] : pick(ok);
    }
    const real = h.filter(c => rank(c) === r);
    const cards = real.length && rnd(10) < 8 ? real.slice(0, 4) : [pick(h)];
    return { a: 'lay', cards, v: [r] };
  },
};
