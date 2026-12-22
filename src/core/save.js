// Spielstand in localStorage unter "elbside.<schlüssel>". Funktioniert auch, wenn nichts gespeichert werden darf.
const mem = new Map();
export class Save {
  constructor(bus) { this.bus = bus; }
  get(key, def) { if (mem.has(key)) return mem.get(key); try { const s = localStorage.getItem('elbside.' + key); if (s != null) { const v = JSON.parse(s); mem.set(key, v); return v; } } catch { /* leer */ } return def; }
  set(key, val) { mem.set(key, val); try { localStorage.setItem('elbside.' + key, JSON.stringify(val)); } catch { /* voll oder gesperrt */ } this.bus?.emit('save:' + key, val); }
  reset() { mem.clear(); try { for (const k of Object.keys(localStorage)) if (k.startsWith('elbside.') && k !== 'elbside.settings' && k !== 'elbside.home.lang') localStorage.removeItem(k); } catch { /* egal */ } this.bus?.emit('save:reset'); }
  get money() { return this.get('money', 50); }
  addMoney(n, why) { this.set('money', Math.max(0, Math.round((this.money + n) * 100) / 100)); this.bus?.emit('money', { delta: n, total: this.money, why }); }
}
