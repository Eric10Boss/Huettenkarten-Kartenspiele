// Host: führt das Spiel und schickt jedem nur seine eigene Sicht.
// Guest: schickt Züge an den Host und zeigt die letzte Sicht.
import { Net, randomId, newKey } from './net.js';
import { createGame, applyAction, applyAuto, botAction, turnsOf, viewFor } from './engine.js';
import { Rule } from './cards.js';

const HOST_KEY = 'hk_host';
const BOT_NAMES = ['Resi', 'Sepp', 'Vroni', 'Xaver', 'Zenzi', 'Alois', 'Burgi', 'Korbinian'];
const AWAY = 16000;
const cleanName = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Gast';

export const savedHost = () => { try { return JSON.parse(localStorage.getItem(HOST_KEY)); } catch { return null; } };
export const forgetHost = () => localStorage.removeItem(HOST_KEY);

export class Host {
  constructor({ me, saved, onView, onStatus }) {
    this.isHost = true;
    this.onView = onView;
    this.d = saved || {
      room: randomId(8), key: newKey(), v: Date.now(), kicked: [], lastResult: null, game: null,
      players: [{ id: randomId(9), name: cleanName(me.name), av: me.av, wins: 0, host: true }],
    };
    this.at = this.last = null; // wer dieses Handy gerade in der Hand hat
    this.seen = {}; this.acks = {}; this.errs = {};
    const now = Date.now();
    this.d.players.forEach(p => { this.seen[p.id] = now; });
    this.net = new Net({ room: this.d.room, key: this.d.key, listen: 'h', onMessage: m => this.receive(m), onStatus });
    this.watch = setInterval(() => this.checkOnline(), 3000);
    this.checkOnline(true);
  }
  get link() { return `${location.origin}${location.pathname}#${this.d.room}.${this.d.key}`; }
  get me() { return this.d.players[0]; }
  get locals() { return this.d.players.filter(p => p.host || p.local); }
  // Sicht für dieses Handy: zu mehreren an einem Gerät sieht man Karten erst, wenn man sich gemeldet hat
  get shared() { return !!this.d.game && this.locals.filter(p => this.d.game.seats.includes(p.id)).length > 1; }
  get holder() { return this.shared ? this.player(this.at) || null : this.me; }
  player(id) { return this.d.players.find(p => p.id === id); }
  online(p) { return p.host || p.bot || p.local || Date.now() - (this.seen[p.id] || 0) < AWAY; }

  checkOnline(quiet) {
    const sig = this.d.players.map(p => +this.online(p)).join('');
    if (sig !== this.sig) { this.sig = sig; if (!quiet) this.changed(); }
  }

  receive(m) {
    if (typeof m.id !== 'string' || m.id.length > 40) return;
    if (m.t === 'bye') { this.remove(m.id, true); return; }
    if (this.d.kicked.includes(m.id)) { this.net.send('p/' + m.id, { t: 'kick' }); return; }
    if (m.t === 'hello') {
      const wasAway = !this.seen[m.id] || Date.now() - this.seen[m.id] >= AWAY;
      this.seen[m.id] = Date.now();
      let p = this.player(m.id);
      const name = cleanName(m.name);
      if (!p) {
        if (this.d.players.length >= 14) { this.net.send('p/' + m.id, { t: 'full' }); return; }
        p = { id: m.id, name: this.unique(name), av: (m.av | 0) % 12, wins: 0 };
        this.d.players.push(p);
        this.checkOnline(true);
        this.changed();
      } else if (wasAway) { p.auto = false; this.checkOnline(true); this.changed(); }
      else if (m.v !== this.d.v) this.push(p);
      else this.net.send('p/' + m.id, { t: 'ok' });
      return;
    }
    if (m.t === 'self') { const p = this.player(m.id); if (p?.auto) { p.auto = false; this.changed(); } return; }
    if (m.t === 'act') {
      const p = this.player(m.id);
      if (!p) return;
      this.seen[m.id] = Date.now();
      const acks = this.acks[m.id] ||= [];
      if (acks.includes(m.aid)) { this.push(p); return; }
      acks.push(m.aid);
      if (acks.length > 12) acks.shift();
      this.errs[m.id] = null;
      if (!this.play(m.id, m.a, m.aid)) this.push(p);
    }
  }
  unique(name) {
    let n = name, i = 2;
    while (this.d.players.some(p => p.name === n)) n = `${name.slice(0, 11)} ${i++}`;
    return n;
  }

  play(id, a, aid) {
    const g = this.d.game;
    const p = g ? g.seats.indexOf(id) : -1;
    try {
      if (p < 0) throw new Rule('Du bist in dieser Runde nicht dabei.');
      g.s = applyAction(g.id, g.s, p, a);
      this.changed();
      return true;
    } catch (e) {
      if (!(e instanceof Rule)) console.error(e);
      this.errs[id] = { aid, msg: e instanceof Rule ? e.message : 'Das geht gerade nicht.' };
      return false;
    }
  }
  act(a) {
    const p = this.holder;
    if (p && !this.play(p.id, a, 'me')) { this.showHere(); this.errs[p.id] = null; }
  }
  showHere() {
    const p = this.holder, v = this.viewOf(p || { id: '', host: true });
    v.me = this.d.players.indexOf(p || this.me);
    if (this.shared) { v.pass = p ? null : this.next?.name || ''; v.shared = true; }
    this.onView(v);
  }
  // Nach jedem Zug: Muss das Handy weitergegeben werden?
  handOver() {
    this.next = null;
    const g = this.d.game;
    if (!this.shared || g.s.over || g.s.auto) return;
    const turns = turnsOf(g.id, g.s).map(i => g.seats[i]);
    if (turns.includes(this.at) && !this.player(this.at)?.auto) return;
    this.at = null;
    this.next = this.locals.find(p => turns.includes(p.id) && !p.auto) || null;
    if (this.next && this.next.id === this.last) this.at = this.last;
  }
  take() { if (this.next) { this.at = this.last = this.next.id; this.next = null; this.showHere(); } }
  addLocal(name, av) {
    if (this.d.players.length >= 14) throw new Rule('Mehr als 14 Leute passen nicht an den Tisch.');
    this.d.players.push({ id: 'hier-' + randomId(5), name: this.unique(cleanName(name)), av, local: true, wins: 0 });
    this.changed();
  }

  // ---- Nur für den Gastgeber ----
  start(id, opts) {
    const seats = this.d.players.map(p => p.id);
    const l = this.d.lastResult;
    const prev = l && l.id === id && l.order && l.seats.join() === seats.join() ? l.order : null;
    const s = createGame(id, this.d.players.map(p => p.name), opts, prev);
    this.d.game = { id, opts, seats, s };
    this.at = this.last = null;
    this.changed();
  }
  again() { this.start(this.d.game.id, this.d.game.opts); }
  toLobby() { this.d.game = null; this.changed(); }
  addBot() {
    const name = BOT_NAMES.find(n => !this.d.players.some(p => p.name === n));
    if (!name) return;
    this.d.players.push({ id: 'bot-' + randomId(5), name, av: 12, bot: true, wins: 0 });
    this.changed();
  }
  remove(id, left) {
    const p = this.player(id);
    if (!p || p.host) return;
    this.d.players = this.d.players.filter(x => x.id !== id);
    if (!p.bot && !p.local && !left) { this.d.kicked.push(id); this.net.send('p/' + id, { t: 'kick' }); }
    this.changed();
  }
  toggleAuto(id) { const p = this.player(id); if (p && !p.bot) { p.auto = !p.auto; this.changed(); } }

  viewOf(p) {
    const g = this.d.game;
    let game = null;
    if (g) {
      const me = g.seats.indexOf(p.id);
      game = {
        id: g.id, opts: g.opts, ...viewFor(g.id, g.s, me < 0 ? null : me),
        people: g.seats.map(id => { const q = this.player(id); return q ? { av: q.av, on: this.online(q), auto: !!(q.bot || q.auto), i: this.d.players.indexOf(q) } : { av: 12, on: true, auto: true, i: -1 }; }),
      };
    }
    return {
      v: this.d.v, me: this.d.players.indexOf(p), host: this.me.name, game,
      players: this.d.players.map(q => ({ name: q.name, av: q.av, wins: q.wins, bot: !!q.bot, local: !!q.local, auto: !!q.auto, host: !!q.host, on: this.online(q), ...(p.host ? { id: q.id } : {}) })),
      acks: this.acks[p.id] || [], err: this.errs[p.id] || null,
    };
  }
  push(p) { if (!p.host && !p.bot && !p.local) this.net.send('p/' + p.id, { t: 'view', view: this.viewOf(p) }); }

  changed() {
    this.d.v++;
    const g = this.d.game;
    if (g?.s.over && !g.counted) {
      g.counted = true;
      g.s.over.winners.forEach(i => { const p = this.player(g.seats[i]); if (p) p.wins++; });
      this.d.lastResult = { id: g.id, seats: g.seats, order: g.s.order };
    }
    try { localStorage.setItem(HOST_KEY, JSON.stringify(this.d)); } catch { /* privater Modus */ }
    this.d.players.forEach(p => this.push(p));
    this.handOver();
    this.showHere();
    this.errs[this.me.id] = null;
    this.schedule();
  }
  schedule() {
    clearTimeout(this.timer);
    const g = this.d.game;
    if (!g || g.s.over) return;
    if (g.s.auto) { this.timer = setTimeout(() => { g.s = applyAuto(g.id, g.s); this.changed(); }, g.s.auto.ms); return; }
    const p = turnsOf(g.id, g.s).find(i => { const q = this.player(g.seats[i]); return !q || q.bot || q.auto; });
    if (p === undefined) return;
    this.timer = setTimeout(() => {
      try { g.s = applyAction(g.id, g.s, p, botAction(g.id, g.s, p)); this.changed(); } catch (e) { console.error('Computerzug', e); }
    }, 1300);
  }
  self() { this.me.auto = false; if (this.holder) this.holder.auto = false; this.changed(); }
  close() {
    clearTimeout(this.timer); clearInterval(this.watch); forgetHost();
    this.d.players.forEach(p => { if (!p.host && !p.bot && !p.local) this.net.send('p/' + p.id, { t: 'end' }); });
    setTimeout(() => this.net.close(), 400);
  }
}

export class Guest {
  constructor({ room, key, me, onView, onStatus, onEnd }) {
    Object.assign(this, { me, onView, onEnd });
    this.v = 0; this.last = 0; this.pending = null;
    this.net = new Net({
      room, key, listen: 'p/' + me.id, onMessage: m => this.receive(m),
      onStatus: (ok, fresh) => { onStatus(ok); if (fresh) this.hello(); },
    });
    this.beat = setInterval(() => this.hello(), 4000);
    this.retry = setInterval(() => this.sendAct(), 1800);
  }
  get hostAway() { return this.last > 0 && Date.now() - this.last > 13000; }
  hello() { this.net.send('h', { t: 'hello', id: this.me.id, name: this.me.name, av: this.me.av, v: this.v }); }
  receive(m) {
    this.last = Date.now();
    if (['kick', 'full', 'end'].includes(m.t)) { this.close(); this.onEnd(m.t); return; }
    if (m.t !== 'view' || m.view.v < this.v) return;
    this.v = m.view.v;
    if (this.pending && m.view.acks.includes(this.pending.aid)) {
      if (m.view.err?.aid !== this.pending.aid) m.view.err = null;
      this.pending = null;
    } else m.view.err = null;
    this.onView(m.view);
  }
  act(a) {
    if (this.pending) return;
    this.pending = { aid: randomId(6), a };
    this.sentAt = Date.now();
    this.sendAct();
  }
  sendAct() { if (this.pending) this.net.send('h', { t: 'act', id: this.me.id, ...this.pending }); }
  self() { this.net.send('h', { t: 'self', id: this.me.id }); }
  leave() { this.net.send('h', { t: 'bye', id: this.me.id }); setTimeout(() => this.close(), 300); }
  close() { clearInterval(this.beat); clearInterval(this.retry); this.net.close(); }
}
