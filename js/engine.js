// Dünne Schicht zwischen Raum und Spielregeln: starten, Zug anwenden, Sicht je Spieler.
import { byId } from './games/index.js';
import { need } from './cards.js';

export const defaults = g => Object.fromEntries(g.options.map(o => [o.id, o.def]));

export function createGame(id, names, opts = {}, prev = null) {
  const g = byId(id);
  need(names.length >= g.min && names.length <= g.max, `${g.name} geht mit ${g.min} bis ${g.max} Spielern.`);
  const s = g.init(names.length, { ...defaults(g), ...opts }, prev);
  s.names = names; s.log = []; s.auto ??= null; s.over = null;
  g.begin?.(s);
  return s;
}
export const turnsOf = (id, s) => s.over || s.auto ? [] : byId(id).turns(s);

export function applyAction(id, s, p, a) {
  need(a && typeof a === 'object', 'Ungültiger Zug.');
  need(!s.over, 'Das Spiel ist vorbei.');
  need(!s.auto, 'Einen Moment noch.');
  const next = structuredClone(s);
  byId(id).act(next, p, a);
  return next;
}
export function applyAuto(id, s) {
  const next = structuredClone(s);
  next.auto = null;
  byId(id).auto(next);
  return next;
}
export const botAction = (id, s, p) => byId(id).bot(s, p);

export function viewFor(id, s, p) {
  const v = byId(id).view(s, p);
  if (s.auto) v.actions = [];
  return { ...v, me: p, names: s.names, turns: turnsOf(id, s), log: s.log.slice(-12), over: s.over };
}
