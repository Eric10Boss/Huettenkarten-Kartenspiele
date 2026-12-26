// Verschlüsselte Nachrichten über öffentliche MQTT-Vermittler. Es sind immer alle gleichzeitig
// verbunden: fällt einer aus, läuft das Spiel über den anderen weiter.
/* global mqtt */
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const PREFIX = 'huettenkarten1';

const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const randomId = (n = 9) => b64(crypto.getRandomValues(new Uint8Array(n)));
export const newKey = () => randomId(16);

export class Net {
  constructor({ room, key, listen, onMessage, onStatus }) {
    Object.assign(this, { room, listen, onMessage, onStatus });
    this.seen = [];
    this.clients = [];
    this.ready = crypto.subtle.importKey('raw', unb64(key), 'AES-GCM', false, ['encrypt', 'decrypt']);
    this.ready.then(k => { this.key = k; this.open(); });
    this.hiddenAt = 0;
    this.onVis = () => {
      if (document.hidden) { this.hiddenAt = Date.now(); return; }
      // Handys kappen Verbindungen im Hintergrund, ohne dass der Browser es merkt
      if (Date.now() - this.hiddenAt > 4000) this.open();
    };
    this.onOnline = () => this.open();
    document.addEventListener('visibilitychange', this.onVis);
    addEventListener('online', this.onOnline);
  }
  get brokers() {
    try { return JSON.parse(localStorage.getItem('hk_brokers')) || BROKERS; } catch { return BROKERS; }
  }
  topic(to) { return `${PREFIX}/${this.room}/${to}`; }
  open() {
    if (!this.key || this.closed) return;
    this.clients.forEach(c => c.end(true));
    this.clients = this.brokers.map(url => {
      const c = mqtt.connect(url, { clientId: 'hk' + randomId(8), keepalive: 20, reconnectPeriod: 2500, connectTimeout: 10000, queueQoSZero: false, protocolVersion: 4 });
      c.on('connect', () => c.subscribe(this.topic(this.listen), () => this.status(true)));
      c.on('close', () => this.status());
      c.on('error', () => {});
      c.on('message', (_, data) => this.receive(data));
      return c;
    });
  }
  get connected() { return this.clients.some(c => c.connected); }
  status(fresh) { if (!this.closed) this.onStatus?.(this.connected, !!fresh); }
  async receive(data) {
    try {
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, this.key, data.slice(12));
      const msg = JSON.parse(new TextDecoder().decode(pt));
      if (this.closed || this.seen.includes(msg.m)) return;
      this.seen.push(msg.m);
      if (this.seen.length > 400) this.seen.splice(0, 200);
      this.onMessage(msg);
    } catch { /* fremde oder kaputte Nachricht */ }
  }
  async send(to, msg) {
    await this.ready;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify({ ...msg, m: randomId(6) }))));
    const out = new Uint8Array(12 + ct.length);
    out.set(iv); out.set(ct, 12);
    for (const c of this.clients) if (c.connected) c.publish(this.topic(to), out);
  }
  close() {
    this.closed = true;
    document.removeEventListener('visibilitychange', this.onVis);
    removeEventListener('online', this.onOnline);
    this.clients.forEach(c => c.end(true));
  }
}
