import { deck, dealAll, suit, rank, SUIT_NAME, SUIT_SIGN, cardName, need, take, log, finish, range, rnd, sum } from '../cards.js';

const EYES = { A: 11, T: 10, K: 4, Q: 3, J: 2, 9: 0 };
const PLAIN = '9JQKTA', SO = 'DHSC';
const eyes = cs => sum(cs.map(c => EYES[rank(c)]));
const is = (c, k) => c[0] === k[0] && c[1] === k[1];
const signed = x => `${x > 0 ? '+' : ''}${x}`;

// Soli: ranks = diese Werte sind Trumpf, suit = Trumpffarbe, none = kein Trumpf
const SOLO = {
  Q: { name: 'Damensolo', ranks: 'Q', o: 'oQ' }, J: { name: 'Bubensolo', ranks: 'J', o: 'oJ' },
  C: { name: 'Kreuzsolo', suit: 'C', o: 'oF' }, S: { name: 'Piksolo', suit: 'S', o: 'oF' }, H: { name: 'Herzsolo', suit: 'H', o: 'oF' }, D: { name: 'Karosolo', suit: 'D', o: 'oF' },
  A: { name: 'Fleischlos', none: 1, o: 'oA' }, U: { name: 'Fleischlos von unten', none: 1, up: 1, o: 'oU' },
  K: { name: 'Königssolo', ranks: 'K', o: 'oK' }, T: { name: 'Zehnersolo', ranks: 'T', o: 'oT' }, 9: { name: 'Neunersolo', ranks: '9', o: 'o9' }, X: { name: 'Asssolo', ranks: 'A', o: 'oX' },
  QJ: { name: 'Damen-Buben-Solo', ranks: 'JQ', o: 'oQJ' }, KQJ: { name: 'Köhlersolo', ranks: 'JQK', o: 'oKQJ' },
  N: { name: 'Nullsolo', none: 1, zero: 1, o: 'oN' },
};
const LEVEL = ['', '', 'keine 90', 'keine 60', 'keine 30', 'schwarz'];
const LIM = [120, 90, 60, 30];

const NO_YES = [[0, 'Aus'], [1, 'An']];
const sw = (group, id, label, note, def = 0) => ({ id, label, note, group, sw: 1, values: NO_YES, def });
const options = [
  { id: 'laps', label: 'Wie lange?', values: [[1, 'Jeder gibt 1-mal'], [2, '2-mal'], [3, '3-mal'], [4, '4-mal'], [6, '6-mal']], def: 2 },
  { id: 'nines', label: 'Karten', values: [[1, 'Mit Neunen (48)'], [0, 'Ohne Neunen (40)']], def: 1 },

  sw('Trumpf', 'dulle', 'Herz 10 ist Dulle', 'Die Herz 10 ist der höchste Trumpf.', 1),
  sw('Trumpf', 'dulle2', 'Zweite Dulle sticht die erste', 'Fallen beide in einem Stich, gewinnt die spätere.'),
  sw('Trumpf', 'dulleLast', 'Im letzten Stich andersrum', 'Im letzten Stich gilt für die Dullen die umgekehrte Reihenfolge.'),
  { id: 'pig', group: 'Trumpf', label: 'Schweinchen', note: 'Wer beide Karo-Asse hat, hat damit die höchsten Trümpfe.', values: [[0, 'Aus'], [1, 'Ab Beginn, offen'], [2, 'Erst beim Ausspielen'], [3, 'Nur das zweite, wenn das erste durchkommt']], def: 0 },
  sw('Trumpf', 'sup', 'Superschweine', 'Gibt es Schweinchen, stechen beide Karo-Neunen einer Hand sogar die. Ohne Neunen sind es die Karo-Könige.'),
  sw('Trumpf', 'pigSolo', 'Schweinchen auch im Karosolo', 'Sonst gelten sie in keinem Solo.'),

  sw('Soli', 'oQ', 'Damensolo', 'Nur Damen sind Trumpf.', 1),
  sw('Soli', 'oJ', 'Bubensolo', 'Nur Buben sind Trumpf.', 1),
  sw('Soli', 'oF', 'Farbsoli', 'Eine Farbe nach Wahl ersetzt Karo als Trumpf.', 1),
  sw('Soli', 'oA', 'Fleischlos', 'Gar kein Trumpf.', 1),
  sw('Soli', 'oK', 'Königssolo', 'Nur Könige sind Trumpf.'),
  sw('Soli', 'oT', 'Zehnersolo', 'Nur Zehnen sind Trumpf.'),
  sw('Soli', 'o9', 'Neunersolo', 'Nur Neunen sind Trumpf. Nur beim Spiel mit Neunen.'),
  sw('Soli', 'oX', 'Asssolo', 'Nur Asse sind Trumpf.'),
  sw('Soli', 'oQJ', 'Damen-Buben-Solo', 'Damen und Buben sind Trumpf.'),
  sw('Soli', 'oKQJ', 'Köhlersolo', 'Könige, Damen und Buben sind Trumpf.'),
  sw('Soli', 'oU', 'Fleischlos von unten', 'Kein Trumpf, die Neun ist am höchsten und das Ass am niedrigsten.'),
  sw('Soli', 'oN', 'Nullsolo', 'Kein Trumpf. Der Solist darf keinen einzigen Stich machen.'),
  sw('Soli', 'lead', 'Solist kommt raus', 'Sonst beginnt immer der Spieler links vom Geber.'),
  sw('Soli', 'must', 'Pflichtsolo', 'Jeder muss ein Solo spielen. Wer es aufschiebt, wird am Ende dazu gezwungen. Beim Pflichtsolo kommt der Solist raus.'),

  { id: 'hz', group: 'Hochzeit und Armut', label: 'Wer wird Partner bei der Hochzeit?', note: 'Es zählen die ersten drei Stiche.', values: [[0, 'Erster fremder Stich'], [1, 'Erster fremder Fehlstich'], [2, 'Erster fremder Trumpfstich'], [3, 'Sucht sich der Spieler aus']], def: 0 },
  { id: 'arm', group: 'Hochzeit und Armut', label: 'Armut', note: 'Wer fast keinen Trumpf hat, gibt ihn ab und sucht so einen Partner.', values: [[0, 'Aus'], [1, 'Bis 3 Trümpfe'], [2, 'Bis 3 Trümpfe, Füchse zählen nicht']], def: 0 },
  { id: 'armNo', group: 'Hochzeit und Armut', label: 'Keiner nimmt die Armut mit', values: [[0, 'Neu geben'], [1, 'Normal spielen']], def: 0 },

  sw('Schmeißen', 't9', '5 Neunen', 'Neu geben bei 5 oder mehr Neunen.'),
  sw('Schmeißen', 'tK', '5 Könige', 'Neu geben bei 5 oder mehr Königen.'),
  sw('Schmeißen', 't9K', '8 Neunen und Könige', 'Neu geben, wenn es zusammen 8 oder mehr sind.'),
  sw('Schmeißen', 'tF', '7 Volle', 'Neu geben bei 7 oder mehr Assen und Zehnen.'),
  sw('Schmeißen', 'tT', 'Nur kleine Trümpfe', 'Neu geben, wenn der höchste Trumpf ein Karo-Ass oder kleiner ist.'),
  sw('Schmeißen', 'tA', 'Höchstens 3 Trümpfe', 'Neu geben statt Armut spielen.'),

  { id: 'late', group: 'Ansagen', label: 'Zeit für Ansagen', note: 'Turnier: Re und Kontra vor deiner 2. Karte, jede weitere Absage eine Karte später.', values: [[0, 'Wie im Turnier'], [1, 'Eine Karte länger'], [2, 'Zwei Karten länger']], def: 0 },
  { id: 'dbl', group: 'Ansagen', label: 'Re und Kontra bringen', values: [[0, 'Je 2 Punkte'], [1, 'Verdoppeln den Spielwert']], def: 0 },
  sw('Ansagen', 'duty', 'Pflichtansage', 'Wer den ersten Stich mit 30 oder mehr Augen holt, muss Re oder Kontra ansagen.'),
  sw('Ansagen', 'cow', 'Feigheit', 'Bleibt der Gegner unter 30 Augen und ihr habt nicht „keine 90“ abgesagt, gewinnt er.'),

  sw('Sonderpunkte', 'pOld', 'Gegen die Alten', 'Kontra gewinnt.', 1),
  sw('Sonderpunkte', 'pDoko', 'Doppelkopf', 'Ein Stich mit 40 oder mehr Augen.', 1),
  sw('Sonderpunkte', 'pFox', 'Fuchs gefangen', 'Du holst ein Karo-Ass der Gegner.', 1),
  sw('Sonderpunkte', 'pKarl', 'Karlchen', 'Der Kreuz-Bube macht den letzten Stich.', 1),
  { id: 'pKarlC', group: 'Sonderpunkte', label: 'Karlchen gefangen', note: 'Im letzten Stich.', values: [[0, 'Aus'], [1, 'Mit jeder Karte'], [2, 'Nur mit der Karo-Dame']], def: 0 },
  sw('Sonderpunkte', 'pFoxEnd', 'Fuchs am End', 'Ein Karo-Ass macht den letzten Stich.'),
  sw('Sonderpunkte', 'pDulle', 'Dulle gefangen', 'Du holst eine Herz 10 der Gegner.'),
  sw('Sonderpunkte', 'pHeart', 'Herzdurchlauf', 'Herz wird ausgespielt und alle bedienen.'),
  sw('Sonderpunkte', 'pBlack', 'Zweiter schwarzer Durchlauf', 'Kreuz oder Pik läuft zum zweiten Mal ohne Trumpf durch. Nur mit Neunen.'),
  sw('Sonderpunkte', 'pKlab', 'Klabautermann', 'Die Pik-Dame fängt einen Pik-König der Gegner.'),
  sw('Sonderpunkte', 'pGans', 'Gans gestohlen', 'Der Fuchs fängt einen Karo-König der Gegner.'),
  sw('Sonderpunkte', 'pMil', 'Milena', 'Die Herz-Dame fängt einen Herz-Buben der Gegner.'),
  sw('Sonderpunkte', 'pKings', 'Heilige Drei Könige', 'Drei Könige im Stich, und einer davon gewinnt ihn.'),
  sw('Sonderpunkte', 'pCafe', 'Kaffeekränzchen', 'Ein Stich aus vier Damen.'),
  sw('Sonderpunkte', 'pDavid', 'König David', 'Der kleinste Trumpf macht einen Stich.'),
  sw('Sonderpunkte', 'pLast', 'Fehl im Letzten', 'Eine Fehlkarte macht den letzten Stich.'),

  sw('Bockrunden', 'b0', 'Spiel mit 0 Punkten', 'Löst eine Bockrunde aus.'),
  sw('Bockrunden', 'b120', '120 zu 120', 'Löst eine Bockrunde aus.'),
  sw('Bockrunden', 'bRe', 'Re oder Kontra verloren', 'Löst eine Bockrunde aus.'),
  sw('Bockrunden', 'bSolo', 'Solo verloren', 'Löst eine Bockrunde aus.'),
  sw('Bockrunden', 'bHeart', 'Herzdurchlauf', 'Löst eine Bockrunde aus.'),
  { id: 'bAdd', group: 'Bockrunden', label: 'Mehrere Bockrunden', note: 'In einer Bockrunde zählt jedes Spiel doppelt, bis jeder einmal gegeben hat.', values: [[0, 'Gleichzeitig (4-fach, 8-fach …)'], [1, 'Nacheinander']], def: 0 },

  sw('Außerdem', 'gen', 'Genschern', 'Wer beide Karo-Könige hatte und den zweiten ausspielt, darf sich einen neuen Partner aussuchen. Nur solange niemand etwas angesagt hat.'),
  { id: 'count', group: 'Außerdem', label: 'Zählweise', values: [[0, 'Plus und Minus'], [1, 'Nur Pluspunkte']], def: 0 },
  sw('Außerdem', 'show', 'Augen mitzählen', 'Zeigt bei jedem die Augen aus seinen Stichen. Gut zum Lernen.'),
];
const all = Object.fromEntries(options.map(o => [o.id, o.def]));
const set = (ids, more) => ({ ...Object.fromEntries(ids.split(' ').map(i => [i, 1])), ...more });

// ---- Kartenwerte ----
const pigsCount = s => !s.solo || (s.solo === 'D' && s.opts.pigSolo);
const supKey = s => s.opts.nines ? 'D9' : 'DK';
// t = Trumpf, v = Stärke innerhalb von Trumpf oder Farbe
export function info(s, c) {
  const g = s.solo ? SOLO[s.solo] : { suit: 'D' }, r = rank(c), u = suit(c), so = SO.indexOf(u);
  if (g.suit) {
    if (s.supOn && is(c, supKey(s))) return { t: 1, v: 101 };
    if (s.pigOn && is(c, 'DA') && (s.opts.pig !== 3 || c === s.pigOn)) return { t: 1, v: 100 };
    if (s.opts.dulle && is(c, 'HT')) return { t: 1, v: 90 };
    if (r === 'Q') return { t: 1, v: 70 + so };
    if (r === 'J') return { t: 1, v: 50 + so };
    if (u === g.suit) return { t: 1, v: PLAIN.indexOf(r) };
  } else if (g.ranks?.includes(r)) return { t: 1, v: 10 * g.ranks.indexOf(r) + so };
  return { t: 0, v: g.up ? 5 - PLAIN.indexOf(r) : PLAIN.indexOf(r) };
}
export function winner(s, trick) {
  const last = s.done.length === s.H - 1;
  const second = !!s.opts.dulle2 !== (last && !!s.opts.dulleLast);
  let best = trick[0], b = info(s, best.c);
  for (const x of trick.slice(1)) {
    const i = info(s, x.c);
    const beats = i.t !== b.t ? i.t > b.t : (i.t || suit(x.c) === suit(best.c)) && (i.v > b.v || (i.v === b.v && i.v === 90 && second));
    if (beats) { best = x; b = i; }
  }
  return best;
}
const isT = (s, c) => !!info(s, c).t;
const follows = (s, lead, c) => isT(s, lead) ? isT(s, c) : !isT(s, c) && suit(c) === suit(lead);
function legal(s, p) {
  const h = s.hands[p];
  if (!s.trick.length) return h;
  const same = h.filter(c => follows(s, s.trick[0].c, c));
  return same.length ? same : h;
}
const sorted = (s, h) => [...h].sort((a, b) => {
  const x = info(s, a), y = info(s, b);
  return y.t - x.t || (x.t ? 0 : 'CSHD'.indexOf(suit(a)) - 'CSHD'.indexOf(suit(b))) || y.v - x.v;
});
const nx = (s, p) => s.act[(s.act.indexOf(p) + 1) % 4];

// ---- Geben und Vorbehalte ----
function deal(s, again) {
  if (!again) s.round++;
  Object.assign(s, { solo: null, pigOn: null, supOn: false, trick: [], done: [], trickEnd: null, summary: null, note: null, armut: null, hz: null, gen: null, open: false, fresh: null, last: null });
  const missing = s.opts.must && soli(s).length ? range(s.n).filter(p => !s.solod[p]) : [];
  s.forced = null;
  s.act = range(4).map(i => (s.dealer + 1 + i) % s.n);
  if (missing.length && s.rounds - s.round + 1 <= missing.length) {
    const p = range(s.n).map(i => (s.dealer + 1 + i) % s.n).find(i => missing.includes(i));
    s.forced = p;
    if (!s.act.includes(p)) s.act[3] = p; // zu fünft: der Letzte setzt für ihn aus
  }
  const d = deck('9', 2).filter(c => s.opts.nines || rank(c) !== '9');
  s.H = d.length / 4;
  s.hands = range(s.n).map(() => []);
  dealAll(d, 4).forEach((h, i) => { s.hands[s.act[i]] = h; });
  s.re = Array(s.n).fill(false); s.said = Array(s.n).fill(0); s.res = Array(s.n).fill(null); s.shift = 0;
  s.kings = s.act.find(p => ['DK0', 'DK1'].every(c => s.hands[p].includes(c))) ?? null;
  s.mult = s.bock.length ? (s.opts.bAdd ? 2 : 2 ** s.bock.length) : 1;
  s.phase = 'res';
  if (s.forced !== null) log(s, `${s.names?.[s.forced] ?? 'Der Nächste'} muss jetzt das Pflichtsolo spielen.`);
}
const soli = s => Object.keys(SOLO).filter(k => s.opts[SOLO[k].o] && (k !== '9' || s.opts.nines));
const trumps = (s, p) => s.hands[p].filter(c => isT(s, c));
function throwWhy(s, p) {
  const h = s.hands[p], n = r => h.filter(c => r.includes(rank(c))).length, o = s.opts;
  return o.t9 && n('9') >= 5 ? `${n('9')} Neunen` : o.tK && n('K') >= 5 ? `${n('K')} Könige` : o.t9K && n('9K') >= 8 ? `${n('9K')} Neunen und Könige`
    : o.tF && n('AT') >= 7 ? `${n('AT')} Volle` : o.tT && trumps(s, p).every(c => info(s, c).v < 10) ? 'nur kleine Trümpfe' : o.tA && trumps(s, p).length <= 3 ? `${trumps(s, p).length} Trümpfe` : '';
}
const poor = (s, p) => s.opts.arm && trumps(s, p).filter(c => s.opts.arm === 1 || !is(c, 'DA')).length <= 3;
const hasOld = (s, p) => ['CQ0', 'CQ1'].filter(c => s.hands[p].includes(c)).length;
function choices(s, p) {
  const solo = soli(s).map(k => ['s' + k, SOLO[k].name]);
  if (s.forced === p) return solo;
  const out = [];
  if (hasOld(s, p) === 2) out.push(...(s.opts.hz === 3 ? [['h0', 'Hochzeit: erster fremder Stich'], ['h1', 'Hochzeit: erster Fehlstich'], ['h2', 'Hochzeit: erster Trumpfstich']] : [['h' + s.opts.hz, 'Hochzeit']]));
  if (poor(s, p)) out.push(['arm', 'Armut']);
  const w = throwWhy(s, p);
  if (w) out.push(['throw', `Schmeißen (${w})`]);
  return [...out, ...solo];
}
function again(s, why) { s.phase = 'note'; s.note = { big: 'Neu geben', small: why, redeal: true }; log(s, why); s.auto = { ms: 3000 }; }
function announce(s, big, small) { s.phase = 'note'; s.note = { big, small }; log(s, `${big}. ${small}`); s.auto = { ms: 3000 }; }
function settle(s) {
  const by = f => s.act.filter(p => s.res[p] && f(s.res[p]));
  const soloist = by(r => r[0] === 's');
  const p = soloist.find(q => s.opts.must && !s.solod[q]) ?? soloist[0];
  if (p !== undefined) {
    s.solo = s.res[p].slice(1); s.soloP = p; s.re[p] = true;
    s.duty = !!s.opts.must && !s.solod[p]; s.solod[p] = true;
    s.turn = s.duty || s.opts.lead ? p : s.act[0];
    return announce(s, SOLO[s.solo].name, `${s.names[p]} spielt allein gegen alle.`);
  }
  s.turn = s.act[0]; s.duty = false;
  const t = by(r => r === 'throw')[0];
  if (t !== undefined) return again(s, `${s.names[t]} schmeißt: ${throwWhy(s, t)}.`);
  const a = by(r => r === 'arm')[0];
  if (a !== undefined) {
    const ts = trumps(s, a);
    s.armut = { p: a, k: Math.max(3, ts.length), cards: null, taker: null };
    log(s, `${s.names[a]} hat Armut.`);
    s.phase = 'give';
    if (ts.length === s.armut.k) give(s, ts);
    return;
  }
  const h = by(r => r[0] === 'h')[0];
  if (h !== undefined) {
    s.hz = { p: h, kind: +s.res[h][1], open: true }; s.re[h] = true;
    return announce(s, 'Hochzeit', `${s.names[h]} hat beide Kreuz-Damen. Partner wird, wer den ersten ${['fremden Stich', 'fremden Fehlstich', 'fremden Trumpfstich'][s.hz.kind]} macht.`);
  }
  normal(s);
}
function normal(s) { s.act.forEach(p => { s.re[p] = hasOld(s, p) > 0; }); begin(s); }
function give(s, cards) {
  s.hands[s.armut.p] = take(s.hands[s.armut.p], cards);
  s.armut.cards = cards; s.phase = 'ask'; s.armut.ask = nx(s, s.armut.p);
}
function begin(s) {
  s.phase = 'play';
  if (s.opts.pig === 1 && pigsCount(s)) {
    const both = k => s.act.find(p => [k + 0, k + 1].every(c => s.hands[p].includes(c)));
    const p = both('DA');
    if (p !== undefined) {
      s.pigOn = 'DA0'; log(s, `${s.names[p]} hat Schweinchen!`);
      const q = s.opts.sup ? both(supKey(s)) : undefined;
      if (q !== undefined) { s.supOn = true; log(s, `${s.names[q]} hat Superschweine!`); }
    }
  }
}

// ---- Parteien: was alle am Tisch wissen ----
export function known(s) {
  const out = Array(s.n).fill(null), name = p => s.re[p] ? 're' : 'ko';
  if (s.phase !== 'play' && s.phase !== 'gen') { if (s.solo) s.act.forEach(p => { out[p] = name(p); }); return out; }
  if (s.hz?.open) { out[s.hz.p] = 're'; return out; }
  const played = [...s.done.flatMap(t => t.plays), ...s.trick];
  const old = played.filter(x => is(x.c, 'CQ'));
  if (s.solo || s.hz || s.armut?.taker != null || s.open || old.length === 2) { s.act.forEach(p => { out[p] = name(p); }); return out; }
  s.act.forEach(p => { if (s.said[p] || old.some(x => x.p === p)) out[p] = name(p); });
  const c = k => out.filter(x => x === k).length;
  if (c('re') === 2) s.act.forEach(p => { out[p] ||= 'ko'; });
  if (c('ko') === 3) s.act.forEach(p => { out[p] ||= 're'; });
  return out;
}
// Was Spieler p über q weiß: 1 Partner, -1 Gegner, 0 unklar
function rel(s, p, q) {
  if (p === q) return 1;
  if (s.hz?.open) return 0;
  const k = known(s), mine = s.re[p] ? 're' : 'ko';
  if (k[q]) return k[q] === mine ? 1 : -1;
  if (s.act.some(x => x !== p && k[x] === mine && (mine === 're' || s.act.some(y => k[y] === 're')))) return -1;
  if (s.re[p] && [...s.hands[p], ...s.done.flatMap(t => t.plays).filter(x => x.p === p).map(x => x.c)].filter(c => is(c, 'CQ')).length === 2) return -1;
  return 0;
}

// ---- Ansagen ----
const level = (s, re) => Math.max(0, ...s.act.filter(p => s.re[p] === re).map(p => s.said[p]));
function sayable(s, p) {
  if (s.phase !== 'play' || s.hz?.open || s.open || !s.act.includes(p) || s.summary) return [];
  const own = level(s, s.re[p]), opp = level(s, !s.re[p]), left = s.hands[p].length + s.shift + s.opts.late;
  const out = [];
  if (!s.said[p] && (left >= s.H - 1 || (opp && left >= s.H - opp - 1))) out.push(1);
  if (own < 5 && !(s.solo === 'N') && left >= s.H - (own + 1)) for (let l = Math.max(2, own + 1); l <= 5; l++) out.push(l);
  return out;
}
const sayName = (s, p, l) => l < 2 ? (s.re[p] ? 'Re' : 'Kontra') : `${s.said[p] ? '' : s.re[p] ? 'Re, ' : 'Kontra, '}${LEVEL[l]}`;

// ---- Abrechnung ----
export function tally(s) {
  const o = s.opts, alone = s.act.filter(p => s.re[p]).length === 1;
  const side = p => s.re[p] ? 0 : 1, E = [0, 0], T = [0, 0];
  for (const t of s.done) { E[side(t.win.p)] += eyes(t.plays.map(x => x.c)); T[side(t.win.p)]++; }
  const L = [level(s, true), level(s, false)], ab = L.map(l => Math.max(0, l - 1));
  const under = (x, l) => l === 4 ? T[x] === 0 : E[x] < LIM[l];
  const items = [], add = (t, w, n = 1) => { if (n) items.push({ t, n: w ? -n : n }); };
  let win = null;
  if (s.solo === 'N') win = T[0] ? 1 : 0;
  else for (const x of [0, 1]) {
    const y = 1 - x;
    const ok = ab[x] ? under(y, ab[x]) : ab[y] ? !under(x, ab[y]) : x === 0 ? E[0] > 120 || (E[0] === 120 && L[1] > 0 && !L[0]) : !(E[0] > 120 || (E[0] === 120 && L[1] > 0 && !L[0]));
    if (ok) win = x;
  }
  const NAME = ['Re', 'Kontra'];
  if (win !== null) {
    const l = 1 - win, g = [];
    g.push(['Gewonnen', 1]);
    if (s.solo !== 'N') {
      for (const k of [1, 2, 3, 4]) if (under(l, k)) g.push([k === 4 ? 'Schwarz gespielt' : `Unter ${LIM[k]}`, 1]);
      for (const x of [0, 1]) if (ab[x]) g.push([`${NAME[x]} sagte ${LEVEL[ab[x] + 1]}`, ab[x]]);
      const over = [1, 2, 3, 4].filter(k => k <= ab[l] && E[win] >= LIM[k - 1]).length;
      if (over) g.push(['Absage klar verfehlt', over]);
    }
    for (const x of [0, 1]) if (L[x]) g.push([`${NAME[x]} angesagt`, o.dbl ? sum(g.map(i => i[1])) : 2]);
    const coward = o.cow && !alone && !L[l] && (T[l] === 0 ? ab[win] < 2 : E[l] < 30 && ab[win] < 1);
    if (coward) { win = l; items.push({ t: 'Feigheit! Die Punkte wandern', n: 0 }); }
    g.forEach(([t, n]) => add(t, win, n));
    if (o.pOld && !alone && win === 1) add('Gegen die Alten', 1);
  } else for (const x of [0, 1]) {
    for (const k of [1, 2, 3, 4]) if (under(1 - x, k)) add(k === 4 ? 'Schwarz gespielt' : `Unter ${LIM[k]}`, x);
    add('Absage klar verfehlt', x, [1, 2, 3, 4].filter(k => k <= ab[1 - x] && E[x] >= LIM[k - 1]).length);
  }
  let heart = false;
  const runs = {};
  s.done.forEach((t, i) => {
    const lead = t.plays[0].c, w = side(t.win.p), last = i === s.H - 1, wc = t.win.c;
    const enemy = k => t.plays.filter(x => is(x.c, k) && side(x.p) !== w).length;
    const clean = !isT(s, lead) && t.plays.every(x => !isT(s, x.c));
    const through = clean && t.plays.every(x => suit(x.c) === suit(lead));
    if (!s.solo && suit(lead) === 'H' && through) heart = true;
    if (alone) return;
    if (o.pDoko && eyes(t.plays.map(x => x.c)) >= 40) add('Doppelkopf', w);
    if (o.pFox) add('Fuchs gefangen', w, enemy('DA'));
    if (o.pDulle && o.dulle) add('Dulle gefangen', w, enemy('HT'));
    if (o.pHeart && suit(lead) === 'H' && through) add('Herzdurchlauf', w);
    if (o.pBlack && o.nines && clean && 'CS'.includes(suit(lead))) { runs[suit(lead)] = (runs[suit(lead)] || 0) + 1; if (runs[suit(lead)] === 2) add(`Zweiter ${SUIT_NAME[suit(lead)]}-Durchlauf`, w); }
    if (o.pKlab && is(wc, 'SQ')) add('Klabautermann', w, enemy('SK'));
    if (o.pGans && is(wc, 'DA')) add('Gans gestohlen', w, enemy('DK'));
    if (o.pMil && is(wc, 'HQ')) add('Milena', w, enemy('HJ'));
    if (o.pKings && rank(wc) === 'K' && t.plays.filter(x => rank(x.c) === 'K').length >= 3) add('Heilige Drei Könige', w);
    if (o.pCafe && t.plays.every(x => rank(x.c) === 'Q')) add('Kaffeekränzchen', w);
    if (o.pDavid && !s.supOn && is(wc, supKey(s))) add('König David', w);
    if (!last) return;
    if (o.pKarl && is(wc, 'CJ')) add('Karlchen', w);
    if (o.pKarlC && (o.pKarlC === 1 || is(wc, 'DQ'))) add('Karlchen gefangen', w, enemy('CJ'));
    if (o.pFoxEnd && is(wc, 'DA')) add('Fuchs am End', w);
    if (o.pLast && !isT(s, wc)) add('Fehl im Letzten', w);
  });
  return { E, T, L, win, items, v: sum(items.map(i => i.n)), alone, heart };
}
function settleGame(s) {
  const r = tally(s), o = s.opts, v = r.v * s.mult, d = Array(s.n).fill(0);
  for (const p of s.act) {
    const mine = s.re[p] ? v : -v, w = r.alone && s.re[p] ? 3 : 1;
    d[p] = o.count ? Math.max(0, mine) * w : mine * w;
  }
  d.forEach((x, p) => { d[p] = x || 0; s.scores[p] += d[p]; });
  s.bock = o.bAdd ? s.bock.map((x, i) => i ? x : x - 1) : s.bock.map(x => x - 1);
  s.bock = s.bock.filter(x => x > 0);
  const lost = r.win !== null && r.L[1 - r.win] > 0;
  const why = [o.b0 && r.v === 0 && 'Spiel mit 0 Punkten', o.b120 && r.E[0] === 120 && r.E[1] === 120 && '120 zu 120', o.bRe && lost && 'verlorene Ansage', o.bSolo && s.solo && r.win === 1 && 'verlorenes Solo', o.bHeart && r.heart && 'Herzdurchlauf'].filter(Boolean);
  why.forEach(w => { s.bock.push(s.n); log(s, `Bockrunde: ${w}.`); });
  s.summary = { ...r, d, why };
  const names = k => s.act.filter(p => s.re[p] === !k).map(p => s.names[p]).join(', ');
  log(s, r.win === null ? `Keiner gewinnt. ${r.E[0]} zu ${r.E[1]}.` : `${['Re', 'Kontra'][r.win]} (${names(r.win)}) gewinnt mit ${r.E[r.win]} zu ${r.E[1 - r.win]} Augen.`);
  s.auto = { ms: 11000 };
}

export default {
  id: 'doppelkopf', name: 'Doppelkopf', min: 4, max: 6, piste: 'schwarz', time: '40 Min.',
  tagline: 'Zwei gegen zwei. Nur weißt du erst nicht, wer dein Partner ist.',
  options,
  presets: [
    { name: 'Turnier', note: 'Offizielle Regeln ohne Extras', opts: {} },
    { name: 'Stammtisch', note: 'Ohne Neunen, mit Schweinchen, Armut und Bock', opts: set('dulle2 tK tF oK pHeart b0 bRe bHeart lead', { nines: 0, pig: 2, arm: 1, pKarlC: 1 }) },
    { name: 'Hüttengaudi', note: 'Fast alle Sonderregeln an', opts: set('dulle2 sup oK oT oX oQJ oKQJ oU oN lead t9 tK t9K tF tT duty cow pFoxEnd pDulle pHeart pBlack pKlab pGans pMil pKings pCafe pDavid pLast b0 b120 bRe bSolo bHeart gen', { pig: 2, arm: 1, hz: 3, pKarlC: 1 }) },
    { name: 'Zum Lernen', note: 'Einfach, mit Augenzähler', opts: { laps: 1, show: 1, oF: 0 } },
  ].map(x => ({ ...x, opts: { ...all, ...x.opts } })),
  rules: [
    ['Ziel', 'Im Spiel sind 240 Augen. Re gewinnt mit 121, Kontra schon mit 120. Zu viert spielt ihr zwei gegen zwei, zu fünft oder sechst setzt reihum jemand aus.'],
    ['Wer gehört zusammen?', 'Die beiden mit den Kreuz-Damen sind Re, die anderen sind Kontra. Das verrät aber niemand. Man merkt es erst, wenn eine Kreuz-Dame fällt oder jemand etwas ansagt.'],
    ['Karten', 'Jede Karte gibt es zweimal. Ass zählt 11, Zehn 10, König 4, Dame 3, Bube 2, Neun 0.'],
    ['Trumpf', 'Von oben: Herz 10 (Dulle), Damen, Buben, dann Karo Ass (Fuchs), Karo 10, Karo König, Karo 9. Bei Damen und Buben gilt die Reihenfolge Kreuz, Pik, Herz, Karo. Deine Trümpfe haben unten einen gelben Streifen.'],
    ['Fehlfarben', 'Kreuz, Pik und Herz. Hier gilt: Ass, Zehn, König, Neun.'],
    ['Stiche', 'Du musst bedienen: Trumpf auf Trumpf, sonst die gleiche Farbe. Kannst du nicht, darfst du stechen oder abwerfen. Bei zwei gleichen Karten gewinnt die erste.'],
    ['Vorbehalt', 'Vor jedem Spiel sagst du „Gesund“ oder meldest etwas an. Bei mehreren gilt: Solo vor Schmeißen vor Armut vor Hochzeit.'],
    ['Hochzeit', 'Du hast beide Kreuz-Damen. Dein Partner wird, wer in den ersten drei Stichen den ersten fremden Stich macht. Findet sich keiner, spielst du allein. Sagst du „Gesund“, spielst du heimlich allein.'],
    ['Solo', 'Einer gegen drei, mit eigenem Trumpf. Für den Solisten zählt alles dreifach, Sonderpunkte gibt es nicht.'],
    ['Armut', 'Nur wenn eingeschaltet: Du gibst alle Trümpfe verdeckt ab, mindestens 3 Karten. Wer sie nimmt, gibt dir gleich viele zurück und ist dein Partner.'],
    ['Ansagen', 'Mit Re oder Kontra sagst du: Wir gewinnen. Das geht vor deiner zweiten Karte. Danach kannst du absagen, dass der Gegner keine 90, 60 oder 30 Augen schafft oder schwarz bleibt, jeweils eine Karte später. Auf eine Ansage der Gegner darfst du noch eine Karte länger antworten.'],
    ['Punkte', 'Gewonnen: 1. Gegner unter 90, 60, 30 oder schwarz: je 1 dazu. Re und Kontra: je 2 dazu. Jede Absage: 1 dazu. Schafft eine Partei ihre Absage nicht, verliert sie. Die Gewinner bekommen die Punkte, den Verlierern werden sie abgezogen.'],
    ['Sonderpunkte', 'Je 1 Punkt: gegen die Alten gewonnen (nur Kontra), Doppelkopf (Stich ab 40 Augen), Fuchs der Gegner gefangen, Karlchen (Kreuz-Bube) macht den letzten Stich. Weitere lassen sich einschalten.'],
    ['Sonderregeln', 'Der Gastgeber stellt sie vor dem Start ein. Während des Spiels stehen sie hier ganz oben.'],
  ],
  init(n, opts) {
    const s = { n, opts, fin: [], round: 0, rounds: opts.laps * n, dealer: rnd(n), scores: Array(n).fill(0), solod: Array(n).fill(false), bock: [], log: [] };
    deal(s);
    return s;
  },
  turns(s) {
    if (s.phase === 'res') return s.forced !== null ? [s.forced] : s.act.filter(p => s.res[p] === null);
    if (s.phase === 'give') return [s.armut.p];
    if (s.phase === 'ask') return [s.armut.ask];
    if (s.phase === 'back') return [s.armut.taker];
    return s.phase === 'gen' ? [s.gen] : [s.turn];
  },
  act(s, p, a) {
    if (a.a === 'say') {
      const l = a.v?.[0];
      need(sayable(s, p).includes(l), 'Dafür ist es zu spät.');
      log(s, `${s.names[p]} sagt: ${sayName(s, p, l)}!`);
      s.said[p] = l;
      return;
    }
    need(this.turns(s).includes(p), 'Du bist nicht dran.');
    if (s.phase === 'res') {
      const v = a.a === 'ok' ? 'ok' : a.v?.[0];
      need((a.a === 'ok' && s.forced === null) || (a.a === 'res' && choices(s, p).some(c => c[0] === v)), 'Das kannst du nicht anmelden.');
      s.res[p] = v;
      if (s.forced !== null || s.act.every(q => s.res[q] !== null)) settle(s);
      return;
    }
    if (s.phase === 'give') {
      const cs = a.cards || [], ts = trumps(s, p);
      need(a.a === 'give' && cs.length === s.armut.k && ts.every(c => cs.includes(c)), 'Alle deine Trümpfe müssen dabei sein.');
      give(s, cs);
      return;
    }
    if (s.phase === 'ask') {
      need(a.a === 'takeit' || a.a === 'no', 'Nimmst du die Armut mit?');
      const m = s.armut;
      if (a.a === 'takeit') {
        m.taker = p; s.hands[p].push(...m.cards); s.fresh = { p, cards: m.cards }; s.phase = 'back';
        log(s, `${s.names[p]} nimmt die Armut mit.`);
        return;
      }
      log(s, `${s.names[p]} nimmt sie nicht.`);
      m.ask = nx(s, p);
      if (m.ask !== m.p) return;
      s.hands[m.p].push(...m.cards);
      if (s.opts.armNo) { s.armut = null; normal(s); } else again(s, `Keiner nimmt die Armut von ${s.names[m.p]} mit.`);
      return;
    }
    if (s.phase === 'back') {
      const m = s.armut;
      need(a.a === 'back' && a.cards?.length === m.k, `Gib genau ${m.k} Karten zurück.`);
      s.hands[p] = take(s.hands[p], a.cards);
      s.hands[m.p].push(...a.cards);
      s.fresh = { p: m.p, cards: a.cards };
      const t = a.cards.filter(c => isT(s, c)).length;
      s.re[p] = s.re[m.p] = true;
      begin(s);
      log(s, `${s.names[p]} gibt ${m.k} Karten zurück, ${t ? `${t} davon Trumpf` : 'kein Trumpf dabei'}.`);
      return;
    }
    if (s.phase === 'gen') {
      need(a.a === 'gen' && (a.v?.[0] === -1 || (s.act.includes(a.v?.[0]) && a.v[0] !== p)), 'Such dir einen Partner aus.');
      const q = a.v[0];
      s.phase = 'play'; s.gen = null;
      if (q >= 0) {
        const mine = s.re[p];
        s.act.forEach(x => { s.re[x] = x === p || x === q ? mine : !mine; });
        s.open = true;
        log(s, `Genscher! ${s.names[p]} spielt jetzt mit ${s.names[q]}.`);
      }
      step(s, p);
      return;
    }
    need(a.a === 'play' && a.cards?.length === 1, 'Such eine Karte aus.');
    const c = a.cards[0], rest = take(s.hands[p], a.cards);
    need(legal(s, p).includes(c), why(s));
    s.hands[p] = rest; s.fresh = null;
    let extra = '';
    if (pigsCount(s)) {
      const twin = c.slice(0, 2) + (c[2] === '0' ? '1' : '0');
      if (s.opts.pig === 2 && is(c, 'DA') && rest.includes(twin)) { s.pigOn = 'DA0'; extra = ' Schweinchen!'; }
      if (s.opts.pig > 1 && s.opts.sup && s.pigOn && !s.supOn && is(c, supKey(s)) && rest.includes(twin)) { s.supOn = true; extra = ' Superschweine!'; }
    }
    s.trick.push({ p, c });
    log(s, `${s.names[p]} spielt ${cardName(c)}.${extra}`);
    const free = s.opts.gen && s.kings === p && is(c, 'DK') && !s.solo && !s.hz && !s.armut && !s.open && !s.said.some(Boolean);
    if (free && s.done.some(t => t.plays.some(x => x.p === p && is(x.c, 'DK')))) { s.phase = 'gen'; s.gen = p; return; }
    step(s, p);
  },
  auto(s) {
    if (s.note) {
      const r = s.note.redeal;
      s.note = null;
      if (r) deal(s, true); else begin(s);
      return;
    }
    if (s.summary) {
      if (s.round >= s.rounds) {
        const order = range(s.n).sort((a, b) => s.scores[b] - s.scores[a]);
        const win = order.filter(p => s.scores[p] === s.scores[order[0]]);
        finish(s, `${win.map(p => s.names[p]).join(' und ')} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}`, order.map(p => ({ p, text: `${signed(s.scores[p])} Punkte` })), win);
        return;
      }
      if (!s.duty) s.dealer = (s.dealer + 1) % s.n; // nach dem Pflichtsolo gibt derselbe noch einmal
      deal(s);
      return;
    }
    const w = s.trickEnd, t = { plays: s.trick, win: w };
    s.done.push(t); s.last = t;
    s.trick = []; s.trickEnd = null; s.turn = w.p;
    const i = s.done.length;
    if (s.hz?.open) {
      const lead = isT(s, t.plays[0].c), fits = s.hz.kind === 0 || (s.hz.kind === 1 ? !lead : lead);
      if (fits && w.p !== s.hz.p) { s.re[w.p] = true; s.hz.open = false; s.shift = i - 1; log(s, `${s.names[w.p]} ist der Partner von ${s.names[s.hz.p]}.`); }
      else if (i === 3) { s.hz.open = false; s.shift = 2; log(s, `${s.names[s.hz.p]} hat keinen Partner gefunden und spielt allein.`); }
    }
    if (s.opts.pig === 3 && pigsCount(s) && !s.pigOn) {
      const x = t.plays.find(q => is(q.c, 'DA') && q.p === w.p), twin = x && 'DA' + (x.c[2] === '0' ? '1' : '0');
      if (x && s.hands[w.p].includes(twin)) { s.pigOn = twin; log(s, `${s.names[w.p]} hat jetzt ein Schweinchen!`); }
    }
    if (i === 1 && s.opts.duty && !s.hz?.open && s.solo !== 'N' && eyes(t.plays.map(x => x.c)) >= 30 && !s.said[w.p]) {
      s.said[w.p] = 1; log(s, `${s.names[w.p]} muss ansagen: ${s.re[w.p] ? 'Re' : 'Kontra'}!`);
    }
    if (i === s.H || (s.solo === 'N' && s.re[w.p])) settleGame(s);
  },
  view(s, p) {
    const inn = p != null && s.act.includes(p), my = inn && this.turns(s).includes(p) && !s.summary && !s.trickEnd && !s.note;
    const hand = p == null ? [] : sorted(s, s.hands[p]), actions = [];
    let hint = '', playable = null;
    const m = s.armut, N = s.names;
    if (s.phase === 'res') {
      if (my) {
        const ch = choices(s, p);
        if (s.forced === null) actions.push({ id: 'ok', label: 'Gesund', style: 'primary' });
        if (ch.length) actions.push({ id: 'res', label: s.forced === p ? 'Solo aussuchen' : 'Vorbehalt', style: s.forced === p ? 'primary' : '', choose: [{ title: s.forced === p ? 'Dein Pflichtsolo' : 'Was meldest du an?', opts: ch }] });
        const w = ch.filter(c => c[0][0] !== 's').map(c => c[1]);
        hint = s.forced === p ? 'Du musst jetzt dein Pflichtsolo spielen.' : w.length ? `Du kannst anmelden: ${w.join(', ')}.` : 'Normales Spiel? Dann sag „Gesund“.';
      } else if (inn && s.forced === null) hint = 'Du hast dich entschieden. Die anderen überlegen noch.';
    } else if (s.phase === 'give' && my) {
      actions.push({ id: 'give', label: `${m.k} Karten abgeben`, pick: [m.k, m.k], style: 'primary' });
      hint = `Gib ${m.k} Karten ab. Alle deine Trümpfe müssen dabei sein.`;
    } else if (s.phase === 'ask' && my) {
      actions.push({ id: 'takeit', label: 'Mitnehmen', style: 'primary' }, { id: 'no', label: 'Nein' });
      hint = `Nimmst du ${N[m.p]} mit? Du bekommst ${m.k} Karten und gibst ${m.k} zurück.`;
    } else if (s.phase === 'back' && my) {
      actions.push({ id: 'back', label: `${m.k} Karten zurückgeben`, pick: [m.k, m.k], style: 'primary' });
      hint = `Such ${m.k} Karten für ${N[m.p]} aus.`;
    } else if (s.phase === 'gen' && my) {
      actions.push({ id: 'gen', label: 'Genschern', style: 'primary', choose: [{ title: 'Mit wem willst du weiterspielen?', opts: s.act.filter(q => q !== p).map(q => [q, N[q]]) }] }, { id: 'gen', label: 'Alles so lassen', v: [-1] });
      hint = 'Zweiter Karo-König! Du darfst den Partner wechseln.';
    } else if (s.phase === 'play' && inn && !s.trickEnd && !s.summary) {
      if (my) { actions.push({ id: 'play', label: 'Ausspielen', pick: [1, 1], style: 'primary' }); playable = legal(s, p); }
      const say = sayable(s, p);
      if (say.length) actions.push({ id: 'say', label: 'Ansagen', choose: [{ title: 'Was sagst du an?', opts: say.map(l => [l, sayName(s, p, l)]) }] });
    }
    const k = known(s), sm = s.summary;
    const tag = q => {
      if (!s.act.includes(q)) return 'setzt aus';
      if (sm) return `${s.re[q] ? 'Re' : 'Kontra'} ${signed(sm.d[q])}`;
      if (s.phase === 'res') return s.res[q] !== null || s.forced !== null && s.forced !== q ? 'bereit' : 'überlegt';
      const l = s.said[q], e = s.opts.show && s.phase === 'play' ? `${eyes(s.done.filter(t => t.win.p === q).flatMap(t => t.plays.map(x => x.c)))} Augen` : '';
      const party = s.hz?.open && s.hz.p === q ? 'Hochzeit' : k[q] ? (k[q] === 're' ? 'Re' : 'Kontra') : s.phase !== 'play' && m?.p === q ? 'Armut' : '';
      return [party + (l > 0 ? (l > 1 ? `, ${LEVEL[l]}!` : '!') : ''), e].filter(Boolean).join(' · ');
    };
    const party = !inn || sm || !['play', 'gen'].includes(s.phase) ? '' : s.hz?.open && p !== s.hz.p ? 'Partner noch offen' : k[p] ? '' : s.re[p] ? 'Du bist Re' : 'Du bist Kontra';
    const foot = [party, s.solo && !s.note ? `${SOLO[s.solo].name} von ${N[s.soloP]}` : '', s.mult > 1 ? `Bock: zählt ${s.mult}-fach` : '', `Spiel ${s.round} von ${s.rounds}`].filter(Boolean).join(' · ');
    const center = sm ? [{
      k: 'table', title: `${sm.win === null ? 'Keiner gewinnt' : `${['Re', 'Kontra'][sm.win]} gewinnt`}, ${sm.E[sm.win || 0]} zu ${sm.E[1 - (sm.win || 0)]}`,
      rows: [...sm.items.map(i => [i.t, i.n ? `${i.n > 0 ? 'Re' : 'Kontra'} +${Math.abs(i.n)}` : '']), ...(s.mult > 1 ? [['Bockrunde', `× ${s.mult}`]] : []), ['Spielwert', sm.v === 0 ? '0' : `${sm.v > 0 ? 'Re' : 'Kontra'} +${Math.abs(sm.v) * s.mult}`], ...(sm.alone ? [['Für den Solisten', '× 3']] : []), ...sm.why.map(w => ['Neue Bockrunde', w])],
    }] : s.note ? [{ k: 'text', tone: 'claim', big: s.note.big, small: s.note.small }]
      : s.phase === 'res' ? [{ k: 'text', big: s.forced !== null ? 'Pflichtsolo' : 'Gesund?', small: s.forced !== null ? `${N[s.forced]} sucht sich ein Solo aus.` : `Spiel ${s.round} von ${s.rounds}. ${N[s.act[0]]} kommt raus.` }]
        : m && ['give', 'ask', 'back'].includes(s.phase) ? [{ k: 'text', big: 'Armut', small: s.phase === 'give' ? `${N[m.p]} legt Karten bereit.` : s.phase === 'ask' ? `Nimmt ${N[m.ask]} die ${m.k} Karten von ${N[m.p]}?` : `${N[m.taker]} gibt ${m.k} Karten zurück.` }]
          : [{ k: 'trick', plays: s.trick, win: s.trickEnd?.p, n: 4 }];
    return {
      seats: range(s.n).map(i => ({ tag: s.phase === 'res' && i === p ? '' : tag(i), pts: s.scores[i], dealer: s.dealer === i, dim: !s.act.includes(i), good: !!sm && sm.d[i] > 0 })),
      center, hand, actions, playable, hint, foot, why: why(s), last: s.phase === 'play' && !s.summary ? s.last && { k: 'trick', plays: s.last.plays, win: s.last.win.p, n: 5 } : null,
      fresh: s.fresh && s.fresh.p === p ? s.fresh.cards : [], trump: hand.filter(c => isT(s, c)),
    };
  },
  bot,
};
function step(s, p) {
  if (s.trick.length < 4) { s.turn = nx(s, p); return; }
  s.trickEnd = winner(s, s.trick);
  log(s, `Der Stich geht an ${s.names[s.trickEnd.p]}, ${eyes(s.trick.map(x => x.c))} Augen.`);
  s.auto = { ms: 2400 };
}
const why = s => !s.trick?.length ? '' : isT(s, s.trick[0].c) ? 'Du musst Trumpf bedienen.' : `Du musst ${SUIT_NAME[suit(s.trick[0].c)]} ${SUIT_SIGN[suit(s.trick[0].c)]} bedienen.`;

// ---- Computergegner: nutzt nur, was der Spieler wissen darf ----
function soloScore(s, h, k) {
  const v = { ...s, solo: k }, g = SOLO[k], t = h.filter(c => isT(v, c)), f = h.filter(c => !isT(v, c)), A = f.filter(c => rank(c) === (g.up ? '9' : 'A')).length;
  if (g.zero) return -5 + h.filter(c => '9J'.includes(rank(c))).length - A * 2;
  if (g.none) return A * 1.6 + f.filter(c => rank(c) === (g.up ? 'J' : 'T')).length * .4 - 1.4;
  if (g.suit) return (t.length - s.H * .6) * 1.3 + t.filter(c => info(v, c).v > 71).length + A;
  const most = 8 * g.ranks.length;
  return (t.length / most) * 11 + t.filter(c => suit(c) === 'C').length * .6 + A * 1.1 - (g.ranks === 'T' ? 1.2 : 3);
}
function bot(s, p) {
  const h = s.hands[p], low = cs => [...cs].sort((a, b) => EYES[rank(a)] - EYES[rank(b)] || info(s, a).v - info(s, b).v);
  if (s.phase === 'res') {
    const ch = choices(s, p), of = f => ch.find(c => f(c[0]));
    const best = ch.filter(c => c[0][0] === 's').map(c => [soloScore(s, h, c[0].slice(1)), c[0]]).sort((a, b) => b[0] - a[0])[0];
    if (s.forced === p) return { a: 'res', v: [best[1]] };
    if (best && best[0] >= (s.opts.must && !s.solod[p] ? 7.2 : 8.8)) return { a: 'res', v: [best[1]] };
    const c = of(x => x === 'throw') || of(x => x === 'arm') || of(x => x[0] === 'h');
    return c ? { a: 'res', v: [c[0]] } : { a: 'ok' };
  }
  const ts = h.filter(c => isT(s, c)), top = ts.filter(c => info(s, c).v >= 71).length;
  if (s.phase === 'give') return { a: 'give', cards: [...ts, ...low(h.filter(c => !ts.includes(c)))].slice(0, s.armut.k) };
  if (s.phase === 'ask') return { a: ts.length >= s.H * .58 && top >= 3 ? 'takeit' : 'no' };
  if (s.phase === 'back') {
    const n = u => h.filter(c => !isT(s, c) && suit(c) === u).length;
    const f = h.filter(c => !isT(s, c)).sort((a, b) => (rank(a) === 'A') - (rank(b) === 'A') || n(suit(a)) - n(suit(b)));
    return { a: 'back', cards: [...f, ...[...ts].sort((a, b) => info(s, a).v - info(s, b).v)].slice(0, s.armut.k) };
  }
  if (s.phase === 'gen') return { a: 'gen', v: [-1] };

  if (sayable(s, p).includes(1) && s.solo !== 'N') {
    const strong = top + ts.length * .35 + h.filter(c => !isT(s, c) && rank(c) === 'A').length * .7 + (s.re[p] ? .7 : 0);
    if (s.solo ? s.re[p] && soloScore(s, h, s.solo) >= 9.5 : strong >= 8.1) return { a: 'say', v: [1] };
  }
  return { a: 'play', cards: [botCard(s, p, h, low)] };
}
function botCard(s, p, h, low) {
  const ok = legal(s, p), V = c => info(s, c).v, T = c => isT(s, c), E = c => EYES[rank(c)];
  if (ok.length === 1) return ok[0];
  const seen = new Set([...s.done.flatMap(t => t.plays.map(x => x.c)), ...s.trick.map(x => x.c), ...h]);
  const cost = c => (T(c) ? V(c) * 1.2 : 0) + E(c) * .9;
  const wins = c => winner(s, [...s.trick, { p, c }]).p === p;
  if (s.solo === 'N') {
    if (s.re[p]) { const lose = s.trick.length ? ok.filter(c => !wins(c)) : []; return (lose.length ? lose : ok).sort((a, b) => lose.length ? V(b) - V(a) : V(a) - V(b))[0]; }
    return [...ok].sort((a, b) => V(a) - V(b))[0];
  }
  if (!s.trick.length) {
    const led = u => s.done.filter(t => !T(t.plays[0].c) && suit(t.plays[0].c) === u).length;
    const boss = c => ![...'9JQKTA'].flatMap(r => [suit(c) + r + 0, suit(c) + r + 1]).some(x => !seen.has(x) && (s.opts.nines || rank(x) !== '9') && !T(x) && V(x) > V(c));
    const none = s.solo && SOLO[s.solo].none;
    const aces = ok.filter(c => !T(c) && boss(c) && (none || !led(suit(c))));
    const len = c => h.filter(x => !T(x) && suit(x) === suit(c)).length;
    if (aces.length) return aces.sort((a, b) => none ? len(b) - len(a) : len(a) - len(b) || (suit(a) === 'H') - (suit(b) === 'H'))[0];
    const tr = ok.filter(T).sort((a, b) => V(b) - V(a));
    if (tr.length && (s.re[p] || tr.length > h.length * .6)) {
      if (s.solo && s.re[p]) return tr[0];
      return tr.find(c => V(c) >= 50 && V(c) < 74) || tr.at(-1);
    }
    return low(ok.filter(c => !T(c)).length ? ok.filter(c => !T(c)) : ok)[0];
  }
  const lead = winner(s, s.trick), friend = rel(s, p, lead.p), left = 3 - s.trick.length, pot = eyes(s.trick.map(x => x.c));
  // Wer nach mir kommt, könnte noch überstechen
  const foes = range(left).map(i => s.act[(s.act.indexOf(p) + 1 + i) % 4]).filter(q => rel(s, p, q) < 1).length;
  const cheap = cs => [...cs].sort((a, b) => cost(a) - cost(b));
  const safe = c => { const i = info(s, c); return i.t ? i.v >= 72 : i.v === 5 && !s.done.some(t => suit(t.plays[0].c) === suit(c) && !T(t.plays[0].c)); };
  const fat = () => { const x = ok.filter(c => !T(c) || V(c) < 10); return (x.length ? x : ok).sort((a, b) => E(b) - E(a) || V(a) - V(b))[0]; };
  if (friend === 1 && (!foes || safe(lead.c))) return fat();
  const w = ok.filter(wins);
  if (w.length && friend < 1) {
    if (!foes) return [...w].sort((a, b) => (V(a) >= 70 && T(a)) - (V(b) >= 70 && T(b)) || E(b) - E(a) || V(a) - V(b))[0];
    const firm = w.filter(safe);
    if (pot >= 14 && firm.length) return cheap(firm)[0];
    const mid = w.filter(c => !T(c) || (V(c) >= 50 && V(c) < 73));
    if (mid.length && pot >= 4) return mid.sort((a, b) => T(a) ? V(b) - V(a) : V(b) - V(a))[0];
    if (!T(s.trick[0].c) && w.some(T)) return cheap(w.filter(c => T(c) && !is(c, 'DA'))).at(0) || cheap(w)[0];
  }
  return cheap(ok)[0];
}
