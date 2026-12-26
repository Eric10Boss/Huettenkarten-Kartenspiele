import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES } from '../js/games/index.js';
import { createGame, applyAction, applyAuto, botAction, turnsOf, viewFor } from '../js/engine.js';
import { setRandom, sum } from '../js/cards.js';

function seed(a) { setRandom(() => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }); }
const names = n => Array.from({ length: n }, (_, i) => 'S' + i);

function play(g, n, opts, sd, prev) {
  seed(sd);
  let s = createGame(g.id, names(n), opts, prev), k = 0;
  while (!s.over) {
    if (g.id === 'poker' && !opts.up && k > 1500) return s; // ohne steigende Blinds darf es ewig dauern
    assert.ok(++k < 20000, `${g.id} n=${n} seed=${sd} endet nicht`);
    if (k % (g.id === 'poker' ? 41 : 7) === 0 || k < 5) for (let p = 0; p < n; p++) {
      const v = viewFor(g.id, s, p), txt = JSON.stringify(v);
      assert.equal(v.seats.length, n);
      assert.deepEqual(viewFor(g.id, s, null).actions, [], 'Zuschauer haben keine Knöpfe');
      assert.deepEqual(viewFor(g.id, s, null).hand, []);
      // Fremde Handkarten dürfen nur sichtbar sein, wenn das Spiel sie offen zeigt
      const shown = new Set([...v.seats.flatMap(x => x.cards || []), ...v.center.flatMap(x => x.cards || [])]);
      s.hands?.forEach((h, q) => { if (q !== p) for (const c of h) if (!shown.has(c)) assert.ok(!txt.includes(`"${c}"`) || v.center.some(x => x.under === c), `${g.id}: ${c} von ${q} für ${p} sichtbar`); });
      for (const c of s.deck || []) assert.ok(!txt.includes(`"${c}"`) || v.center.some(x => x.under === c) || g.id === 'siebzehnvier' || g.id === 'busfahrer', `${g.id}: Stapelkarte ${c} sichtbar`);
    }
    if (s.auto) { s = applyAuto(g.id, s); continue; }
    const t = turnsOf(g.id, s);
    assert.ok(t.length, `${g.id} n=${n} seed=${sd}: niemand ist dran`);
    for (const p of t) assert.ok(viewFor(g.id, s, p).actions.length || viewFor(g.id, s, p).center.some(c => c.act), `${g.id}: Spieler ${p} hat keinen Knopf`);
    const p = t[k % t.length];
    s = applyAction(g.id, s, p, botAction(g.id, s, p));
    if (g.id === 'poker') assert.equal(sum(s.chips) + (s.res ? 0 : sum(s.total)), 1000 * n, 'Chips verschwinden');
  }
  assert.equal(s.over.rows.length, n);
  assert.equal(new Set(s.over.rows.map(r => r.p)).size, n);
  JSON.stringify(s);
  return s;
}

// Jede Datei simuliert ein Viertel der Spiele, damit sie parallel laufen
export const simulate = part => GAMES.forEach((g, gi) => gi % 4 === part && test(g.name, () => {
  for (let n = g.min; n <= g.max; n++) for (let i = 0; i < 25; i++) {
    const opts = Object.fromEntries(g.options.map(o => [o.id, o.values[i % o.values.length][0]]));
    const s = play(g, n, opts, n * 1000 + i);
    if (s.order) play(g, n, opts, n * 1000 + i + 500, s.order);
  }
}));

