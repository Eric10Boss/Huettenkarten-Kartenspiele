// Karten sind kurze Strings: Farbe + Rang + Deck-Nummer, z. B. "HT0" = Herz 10 aus Deck 0.
export const RANKS = '23456789TJQKA';
export const SUITS = 'CSHD';
export const SUIT_NAME = { C: 'Kreuz', S: 'Pik', H: 'Herz', D: 'Karo' };
export const SUIT_SIGN = { C: '♣', S: '♠', H: '♥', D: '♦' };
export const RANK_NAME = { 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', T: '10', J: 'Bube', Q: 'Dame', K: 'König', A: 'Ass' };
export const RANK_SHORT = { ...RANK_NAME, J: 'B', Q: 'D', K: 'K', A: 'A' };

export const suit = c => c[0];
export const rank = c => c[1];
export const val = c => RANKS.indexOf(c[1]);
export const isRed = c => c[0] === 'H' || c[0] === 'D';
export const cardName = c => `${SUIT_NAME[c[0]]} ${RANK_NAME[c[1]]}`;
const PLURAL = { J: 'Buben', Q: 'Damen', K: 'Könige', A: 'Asse' };
export const countName = (n, r) => `${n} × ${n > 1 && PLURAL[r] || RANK_NAME[r]}`;

// Regelverstoß mit Text für den Spieler
export class Rule extends Error {}
export const need = (ok, msg) => { if (!ok) throw new Rule(msg); };

let random = () => {
  const a = new Uint32Array(1);
  globalThis.crypto.getRandomValues(a);
  return a[0] / 4294967296;
};
export const setRandom = f => { random = f; };
export const rnd = n => Math.floor(random() * n);
export const pick = a => a[rnd(a.length)];
export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function deck(from = '2', copies = 1) {
  const out = [];
  for (let d = 0; d < copies; d++)
    for (const s of SUITS)
      for (const r of RANKS.slice(RANKS.indexOf(from))) out.push(s + r + d);
  return shuffle(out);
}
export const range = n => Array.from({ length: n }, (_, i) => i);
export const dealAll = (cards, n) => {
  const h = range(n).map(() => []);
  cards.forEach((c, i) => h[i % n].push(c));
  return h;
};
export const byRank = a => [...a].sort((x, y) => val(x) - val(y) || SUITS.indexOf(x[0]) - SUITS.indexOf(y[0]));
const SORD = 'CHSD';
export const bySuit = (a, trump) => [...a].sort((x, y) =>
  (x[0] === trump) - (y[0] === trump) || SORD.indexOf(x[0]) - SORD.indexOf(y[0]) || val(x) - val(y));
export const sum = a => a.reduce((x, y) => x + y, 0);

export function take(hand, cards) {
  need(Array.isArray(cards) && new Set(cards).size === cards.length && cards.every(c => hand.includes(c)), 'Diese Karten hast du nicht.');
  return hand.filter(c => !cards.includes(c));
}
// nächster Spieler im Kreis, für den ok(i) gilt
export function nextOf(s, p, ok = i => !s.fin.includes(i)) {
  for (let k = 1; k <= s.n; k++) { const q = (p + k) % s.n; if (ok(q)) return q; }
  return p;
}
export const log = (s, t) => { s.log.push(t); if (s.log.length > 40) s.log.shift(); };

// Platzierung: order = Spieler von best nach schlecht (oder Gruppen bei Gleichstand)
export function finish(s, title, rows, winners) {
  s.auto = null;
  s.over = { title, rows, winners };
}

// ---- Stichspiele ----
export const follow = (hand, trick) => {
  if (!trick.length) return hand;
  const same = hand.filter(c => c[0] === trick[0].c[0]);
  return same.length ? same : hand;
};
export function trickWinner(trick, trump) {
  let best = trick[0];
  for (const t of trick.slice(1)) {
    if (t.c[0] === best.c[0] ? val(t.c) > val(best.c) : t.c[0] === trump) best = t;
  }
  return best.p;
}
