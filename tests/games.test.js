import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, applyAuto } from '../js/engine.js';
import { setRandom } from '../js/cards.js';
import { best } from '../js/games/poker.js';
import { score } from '../js/games/schwimmen.js';
import { count } from '../js/games/siebzehnvier.js';

function seed(a) { setRandom(() => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }); }
const names = n => Array.from({ length: n }, (_, i) => 'S' + i);

test('Lügen: ehrlich und gelogen wird richtig abgerechnet', () => {
  seed(1);
  const base = createGame('luegen', names(3));
  base.hands = [['H70', 'D80', 'C90'], ['S70', 'SQ0'], ['HK0', 'DK0']]; base.gone = []; base.fin = []; base.turn = 0;
  const lie = applyAction('luegen', base, 0, { a: 'lay', cards: ['H70', 'D80'], v: ['7'] });
  assert.equal(lie.turn, 1);
  assert.throws(() => applyAction('luegen', lie, 2, { a: 'doubt' }), /nicht zweifeln/);
  let s = applyAuto('luegen', applyAction('luegen', lie, 1, { a: 'doubt' }));
  assert.equal(s.hands[0].length, 3); assert.equal(s.turn, 1);
  const truth = applyAction('luegen', base, 0, { a: 'lay', cards: ['H70'], v: ['7'] });
  s = applyAuto('luegen', applyAction('luegen', truth, 1, { a: 'doubt' }));
  assert.equal(s.hands[1].length, 3); assert.equal(s.turn, 2);
});

test('Lügen: letzte Karte gelogen heißt nicht gewonnen', () => {
  const s0 = createGame('luegen', names(3));
  s0.hands = [['H70'], ['S70', 'SQ0'], ['HK0', 'DK0']]; s0.gone = []; s0.fin = []; s0.turn = 0;
  const a = applyAction('luegen', s0, 0, { a: 'lay', cards: ['H70'], v: ['9'] });
  assert.equal(applyAuto('luegen', applyAction('luegen', a, 1, { a: 'doubt' })).fin.length, 0);
  assert.deepEqual(applyAction('luegen', a, 1, { a: 'lay', cards: ['SQ0'] }).fin, [0]);
});

test('Mau-Mau: Sieben stapeln, Acht setzt aus, Bube auf Bube verboten', () => {
  const s = createGame('maumau', names(3));
  Object.assign(s, { hands: [['H70', 'C90', 'DJ0'], ['S70', 'CK0', 'C80'], ['H90', 'HA0', 'HK0']], pile: ['HT0'], suit: 'H', turn: 0 });
  let x = applyAction('maumau', s, 0, { a: 'play', cards: ['H70'] });
  assert.throws(() => applyAction('maumau', x, 1, { a: 'play', cards: ['CK0'] }));
  x = applyAction('maumau', x, 1, { a: 'play', cards: ['S70'] });
  x = applyAction('maumau', x, 2, { a: 'draw' });
  assert.equal(x.hands[2].length, 7); assert.equal(x.turn, 0);
  assert.throws(() => applyAction('maumau', { ...s, pile: ['CJ0'], suit: 'H' }, 0, { a: 'play', cards: ['DJ0'], v: ['H'] }));
  assert.equal(applyAction('maumau', { ...s, pile: ['C90'], suit: 'C', turn: 1 }, 1, { a: 'play', cards: ['C80'] }).turn, 0);
});

test('Wertungen', () => {
  const b = t => best(t.split(' ').map(c => c + '0'));
  assert.ok(b('HA H2 H3 H4 H5 CK DK') > b('CK DK HK SK H2 D3 D4'));
  assert.ok(b('CK DK HK S2 H2 D3 D4') > b('H2 H5 H9 HJ HK CK DK'));
  assert.ok(b('CA D2 H3 S4 H5 D9 DT') < b('C2 D3 H4 S5 H6 D9 DT'));
  assert.ok(b('CA DA H3 S3 HK D9 D8') > b('CA DA H3 S3 HQ D9 D8'));
  assert.equal(score(['HA0', 'HK0', 'H70']), 28);
  assert.equal(score(['HA0', 'CA0', 'DA0']), 33);
  assert.equal(score(['H70', 'C70', 'D70']), 30.5);
  assert.equal(count(['HA0', 'CA0', 'D90']).t, 21);
});

test('Poker: Side-Pot', () => {
  const s = createGame('poker', names(3));
  Object.assign(s, { hands: [['CA0', 'DA0'], ['CK0', 'DK0'], ['C20', 'D70']], board: ['H30', 'S40', 'H90', 'SJ0', 'CT0'], chips: [0, 0, 500], total: [100, 500, 500], folded: [false, false, false], turn: null, auto: { ms: 1 }, res: null, outs: [] });
  const x = applyAuto('poker', s);
  assert.deepEqual(x.chips, [300, 800, 500]);
});

test('Poker: niemand entscheidet gegen einen All-in-Gegner, den er schon bezahlt hat', () => {
  const s = createGame('poker', names(2));
  Object.assign(s, { chips: [990, 0], bet: [10, 10], total: [10, 10], cur: 20, acted: [false, false], folded: [false, false], turn: 1, auto: null });
  s.chips[1] = 5; s.turn = 1;
  const x = applyAction('poker', s, 1, { a: 'call' });
  assert.equal(x.turn, 0); // hier fehlen noch 5
  assert.throws(() => applyAction('poker', x, 0, { a: 'raise', v: [100] }), /All-in/);
});

test('Lügen: ein verspäteter Ruf trifft nicht den Falschen', () => {
  const s = createGame('luegen', names(3), { all: 1 });
  Object.assign(s, { hands: [['H70', 'D80'], ['S70', 'SQ0'], ['HK0', 'DK0']], gone: [], fin: [], turn: 0 });
  const a = applyAction('luegen', s, 0, { a: 'lay', cards: ['H70'], v: ['7'] });
  const b = applyAction('luegen', a, 1, { a: 'lay', cards: ['SQ0'] });
  assert.throws(() => applyAction('luegen', b, 2, { a: 'doubt', v: [1] }), /Zu spät/);
  assert.ok(applyAction('luegen', b, 2, { a: 'doubt', v: [2] }).reveal.lie);
});
