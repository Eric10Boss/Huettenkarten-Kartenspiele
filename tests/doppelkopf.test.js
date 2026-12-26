import test from 'node:test';
import assert from 'node:assert/strict';
import G, { info, winner, tally } from '../js/games/doppelkopf.js';
import { createGame, applyAction, applyAuto, botAction, turnsOf, viewFor } from '../js/engine.js';
import { setRandom, sum } from '../js/cards.js';

function seed(a) { setRandom(() => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }); }
const N = ['A', 'B', 'C', 'D'];
const game = (o = {}, sd = 1) => { seed(sd); return createGame('doppelkopf', N, o); };
const cs = t => t.split(' ').map(c => c.length === 2 ? c + '0' : c);
const T = (s, t) => winner(s, cs(t).map((c, p) => ({ p, c }))).p;
const act = (s, p, a) => applyAction('doppelkopf', s, p, a);
const auto = s => applyAuto('doppelkopf', s);

test('Trumpffolge und gleiche Karten', () => {
  const s = game();
  assert.equal(T(s, 'CA DK CT CK'), 1);
  assert.equal(T(s, 'DJ CJ DQ DA'), 2);
  assert.equal(T(s, 'CQ HT SQ DA'), 1);
  assert.equal(T(s, 'HT0 HT1 CQ DA'), 0);
  assert.equal(T(s, 'CA0 CA1 SA HA'), 0);
  assert.equal(T(s, 'C9 SA HA CK'), 3);
  assert.equal(T(game({ dulle2: 1 }), 'HT0 HT1 CQ DA'), 1);
  assert.equal(T(game({ dulle: 0 }), 'HT0 HA D9 DQ'), 3);
  assert.equal(T({ ...game({ dulle2: 1, dulleLast: 1 }), done: Array(11) }, 'HT0 HT1 CQ DA'), 0);
  assert.equal(T({ ...game({ pig: 1, sup: 1 }), pigOn: 'DA0' }, 'HT DA D9 CQ'), 1);
  assert.equal(T({ ...game({ pig: 1, sup: 1 }), pigOn: 'DA0', supOn: true }, 'HT DA D9 CQ'), 2);
});
test('Trumpf in den Soli', () => {
  const S = k => ({ ...game(), solo: k });
  assert.equal(T(S('Q'), 'HT HA CJ DQ'), 3);
  assert.equal(T(S('J'), 'DJ CQ CJ HT'), 2);
  assert.equal(T(S('A'), 'HT CQ HA DA'), 2);
  assert.equal(T(S('U'), 'HA H9 HK CA'), 1);
  assert.equal(T(S('C'), 'DA C9 CA DK'), 2);
  assert.equal(T(S('KQJ'), 'CJ DQ DK HT'), 2);
  assert.equal(info(S('C'), 'DA0').t, 0);
  assert.equal(info(S('H'), 'HT0').v, 90);
});

// Baut ein fertiges Spiel aus Stichen: [Karten von Spieler 0..3 in Spielreihenfolge ab 0]
const done = (s, tricks, re, said = [0, 0, 0, 0]) => {
  s.act = [0, 1, 2, 3]; s.re = re; s.said = said; s.done = []; s.H = tricks.length;
  for (const t of tricks) { const plays = cs(t).map((c, p) => ({ p, c })); s.done.push({ plays, win: winner(s, plays) }); }
  return tally(s);
};
const RE = [true, true, false, false];
const names = r => r.items.filter(i => i.n).map(i => `${i.t} ${i.n}`);
// Augenstände direkt vorgeben: ein Stich je Partei mit gefälschter Summe geht nicht, daher echte Karten
const big = ['HT CA CT SA', 'CQ CA1 CT1 SA1', 'SQ ST ST1 HA', 'CQ1 HA1 DT DT1']; // alles an Spieler 0
test('Abrechnung: schwarz, Ansagen, Solo', () => {
  let r = done(game({ pFox: 0, pDoko: 0, pKarl: 0 }), big, RE);
  assert.equal(r.win, 0); assert.equal(r.E[1], 0);
  assert.equal(r.v, 5); // gewonnen, unter 90, 60, 30, schwarz
  r = done(game({ pFox: 0, pDoko: 0, pKarl: 0 }), big, RE, [3, 0, 1, 0]);
  assert.equal(r.v, 5 + 2 + 2 + 2); // Re keine 60 (2 Absagen), Re und Kontra
  r = done(game({ pFox: 0, pDoko: 0, pKarl: 0, dbl: 1 }), big, RE, [1, 0, 1, 0]);
  assert.equal(r.v, 20);
  r = done(game({ cow: 1, pDoko: 0, pKarl: 0 }), big, RE);
  assert.equal(r.v, -6); // Feigheit plus gegen die Alten
  r = done(game(), big, RE);
  assert.deepEqual(names(r).filter(x => x.startsWith('Doppelkopf')).length, 1);
  assert.equal(done(game(), big, [true, false, false, false]).alone, true);
  assert.equal(done(game(), big, [true, false, false, false]).v, 5); // keine Sonderpunkte im Solo
});
test('Abrechnung: verfehlte Absage und kein Gewinner', () => {
  // Kontra bekommt genug, um „keine 60“ zu brechen
  const mix = ['DT CA CT C9', 'HT CA CT SA', 'CQ CA1 CT1 SA1', 'SK SA HT1 ST', 'CK CT HT1 CA', 'CQ SA HA HA1'];
  let s = game({ pFox: 0, pDoko: 0, pKarl: 0, pOld: 0 });
  let r = done(s, mix, RE, [3, 0, 0, 0]);
  assert.ok(r.E[1] >= 60 && r.E[1] < 90, String(r.E));
  assert.equal(r.win, 1);
  // Gewonnen 1, Re angesagt 2, zwei Absagen 2, keine 60 nicht um eine Stufe verfehlt
  assert.equal(r.v, -5);
  r = done(s, mix, RE, [3, 0, 2, 0]);
  assert.equal(r.win, null);
  assert.equal(r.v, 2); // Kontra unter 90, und Re schafft 120 gegen „keine 90“
});
test('Sonderpunkte', () => {
  const o = { pFoxEnd: 1, pDulle: 1, pHeart: 1, pKlab: 1, pMil: 1, pKings: 1, pCafe: 1, pKarlC: 1, pGans: 1, pDavid: 1 };
  const has = (t, k, re = RE) => names(done(game(o), Array.isArray(t) ? t : [t, 'S9 S91 SK SA'], re)).find(x => x.startsWith(k));
  assert.equal(has('DJ D9 DA D91', 'Fuchs gefangen'), 'Fuchs gefangen 1');
  assert.equal(has('DJ DA D9 D91', 'Fuchs gefangen'), undefined);
  assert.equal(has('HT0 D9 HT1 DK', 'Dulle gefangen'), 'Dulle gefangen 1');
  assert.equal(has('HA HK H9 H91', 'Herzdurchlauf'), 'Herzdurchlauf 1');
  assert.equal(has('SK SA SQ S9', 'Klabautermann'), 'Klabautermann -1');
  assert.equal(has('HQ D9 HJ DK', 'Milena'), 'Milena 1');
  assert.equal(has('CQ DQ SQ HQ', 'Kaffeekränzchen'), 'Kaffeekränzchen 1');
  assert.equal(has('CK SK HK S9', 'Heilige'), 'Heilige Drei Könige 1');
  assert.equal(has(['CJ D9 DA DK'], 'Karlchen'), 'Karlchen 1');
  assert.equal(has(['CJ D9 DQ DK'], 'Karlchen gefangen'), 'Karlchen gefangen -1');
});

const rig = (o, hands) => { // Hände vorgeben, Spieler 0 kommt raus
  const s = game(o); s.dealer = 3; s.act = [0, 1, 2, 3];
  s.hands = hands.map(cs); return s;
};
const H = ['CQ0 CQ1 DA DK CA C9 SA S9 HA H9 DJ D9', 'SQ CJ DT D91 CT CK ST SK HK H91 CA1 S91', 'HT DQ HJ DK1 C91 CK1 SA1 SK1 HA1 HK1 SJ DT1', 'HT1 SQ1 HQ HQ1 DQ1 CJ1 SJ1 HJ1 DJ1 DA1 CT1 ST1'];
test('Vorbehalte: Rangfolge, Hochzeit findet Partner', () => {
  let s = rig({}, H);
  s = act(s, 0, { a: 'res', v: ['h0'] });
  assert.throws(() => act(s, 0, { a: 'ok' }), /nicht dran/);
  assert.throws(() => act(s, 1, { a: 'res', v: ['h0'] }), /nicht anmelden/);
  s = act(act(s, 1, { a: 'ok' }), 2, { a: 'ok' });
  const solo = act(s, 3, { a: 'res', v: ['sC'] });
  assert.equal(solo.solo, 'C'); assert.deepEqual(solo.re, [false, false, false, true]);
  s = auto(act(s, 3, { a: 'ok' }));
  assert.equal(s.phase, 'play');
  assert.throws(() => act(s, 0, { a: 'say', v: [1] }), /zu spät/);
  s = act(s, 0, { a: 'play', cards: ['DK0'] });
  assert.throws(() => act(s, 1, { a: 'play', cards: ['CA1'] }), /Trumpf/);
  s = auto(act(act(act(s, 1, { a: 'play', cards: ['D91'] }), 2, { a: 'play', cards: ['DT1'] }), 3, { a: 'play', cards: ['DJ1'] }));
  assert.equal(s.hz.open, false); assert.deepEqual(s.re, [true, false, false, true]);
  assert.match(viewFor('doppelkopf', s, 1).seats[3].tag, /Re/);
});
test('Parteien bleiben geheim, bis sie jemand verrät', () => {
  let s = rig({}, H);
  for (const p of N.keys()) s = act(s, p, { a: 'ok' });
  assert.deepEqual(viewFor('doppelkopf', s, 1).seats.map(x => x.tag), ['', '', '', '']);
  assert.match(viewFor('doppelkopf', s, 0).foot, /Du bist Re/);
  const t = act(s, 2, { a: 'say', v: [2] }); // außer der Reihe erlaubt
  assert.match(viewFor('doppelkopf', t, 1).seats[2].tag, /Kontra, keine 90/);
  s = act(s, 0, { a: 'play', cards: ['CQ0'] });
  assert.equal(viewFor('doppelkopf', s, 1).seats[0].tag, 'Re');
});
test('Ansagefristen und Erwiderung', () => {
  const s = rig({}, H); s.phase = 'play'; s.re = RE; s.turn = 0;
  const say = (x, p) => (viewFor('doppelkopf', x, p).actions.find(a => a.id === 'say')?.choose[0].opts || []).map(o => o[0]);
  const cut = k => ({ ...s, hands: s.hands.map(h => h.slice(k)) });
  assert.deepEqual(say(cut(1), 0), [1, 2, 3, 4, 5]);
  assert.deepEqual(say(cut(2), 0), []);
  assert.deepEqual(say({ ...cut(2), said: [0, 0, 1, 0] }, 0), [1]); // Erwiderung
  assert.deepEqual(say({ ...cut(2), said: [0, 1, 0, 0] }, 0), [2, 3, 4, 5]); // Partner hat angesagt
  assert.deepEqual(say({ ...cut(3), said: [0, 1, 0, 0] }, 0), []);
});
test('Armut: Trümpfe abgeben, mitnehmen, zurückgeben', () => {
  const h = ['CA CT CK C9 SA ST SK S9 HA HK H9 D9', 'CQ0 SQ CJ DT D91 CT1 CK1 ST1 SK1 HK1 H91 CA1', 'HT DQ HJ DK DK1 C91 SA1 HA1 SJ DT1 DA S91', 'HT1 SQ1 HQ HQ1 DQ1 CJ1 SJ1 HJ1 DJ1 DA1 CQ1 DJ'];
  let s = rig({ arm: 1 }, h);
  s = act(s, 0, { a: 'res', v: ['arm'] });
  for (const p of [1, 2, 3]) s = act(s, p, { a: 'ok' });
  assert.throws(() => act(s, 0, { a: 'give', cards: ['C90', 'S90', 'H90'] }), /Trümpfe/);
  s = act(s, 0, { a: 'give', cards: ['D90', 'S90', 'H90'] });
  assert.ok(!JSON.stringify(viewFor('doppelkopf', s, 1)).includes('"D90"'));
  s = act(act(s, 1, { a: 'no' }), 2, { a: 'no' });
  assert.equal(act(s, 3, { a: 'no' }).note.redeal, true);
  s = act(act(s, 3, { a: 'takeit' }), 3, { a: 'back', cards: ['D90', 'S90', 'H90'] });
  assert.deepEqual(s.re, [true, false, false, true]);
  assert.deepEqual(s.hands.map(x => x.length), [12, 12, 12, 12]);
});

test('Zufällige Regelmischungen laufen durch, Punkte gehen auf', () => {
  let r = 7; const rand = n => (r = r * 48271 % 2147483647) % n;
  for (let i = 0; i < 160; i++) {
    const n = 4 + i % 3, o = Object.fromEntries(G.options.map(x => [x.id, x.values[rand(x.values.length)][0]]));
    o.laps = 1 + i % 2; seed(i);
    let s = createGame('doppelkopf', [...'ABCDEF'].slice(0, n), o), k = 0;
    while (!s.over) {
      assert.ok(++k < 9000, 'endet nicht');
      if (s.auto) {
        if (s.summary) { if (!o.count) assert.equal(sum(s.scores), 0); if (s.solo !== 'N') assert.equal(sum(s.summary.E), 240); }
        s = applyAuto('doppelkopf', s); continue;
      }
      const t = turnsOf('doppelkopf', s), p = t[rand(t.length)];
      const say = rand(25) === 0 && viewFor('doppelkopf', s, s.act[rand(4)]);
      const a = say && say.actions.find(x => x.id === 'say');
      if (a) { s = act(s, say.me, { a: 'say', v: [a.choose[0].opts.at(-1)[0]] }); continue; }
      if (s.phase === 'gen') { s = act(s, p, { a: 'gen', v: [s.act.find(q => q !== p)] }); continue; }
      s = act(s, p, botAction('doppelkopf', s, p));
    }
    if (o.must && ['oQ', 'oJ', 'oF', 'oA', 'oK', 'oT', 'oX', 'oQJ', 'oKQJ', 'oU', 'oN'].some(x => o[x])) assert.ok(s.solod.every(Boolean), 'Pflichtsolo fehlt');
  }
});
