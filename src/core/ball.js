// Kleine Kugelphysik für Bälle, Steine, Würfe. new Ball(world, {x,y,z, r, bounce, friction, drag, mass}); step(dt) -> true bei Aufprall.
// Auf fast ebenem Boden bleibt ein langsamer Ball liegen (rest = true) und rechnet nicht mehr, bis ihm jemand Tempo gibt oder ihn versetzt.
const HALT = .3, FLACH = .985; // m/s, senkrechter Anteil der Bodennormale (rund 10°)
export class Ball {
  constructor(world, o = {}) { Object.assign(this, { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, r: .11, bounce: .6, friction: .985, roll: .6, drag: .02, g: 9.81, rest: false, hits: 0, last: null, extra: null }, o); this.w = world; }
  step(dt) { if (this.rest) { if (!this.vx && !this.vy && !this.vz && this.x === this.lx && this.y === this.ly && this.z === this.lz) return false; this.rest = false; } let hit = false; if (!Number.isFinite(this.vx + this.vy + this.vz)) this.vx = this.vy = this.vz = 0; const n = Math.max(1, Math.ceil(dt / .008)); for (let i = 0; i < n && !this.rest; i++) hit = this.#s(dt / n) || hit; return hit; }
  #s(h) {
    const v = Math.hypot(this.vx, this.vy, this.vz), d = Math.exp(-this.drag * v * h); this.vy -= this.g * h; this.vx *= d; this.vy *= d; this.vz *= d; let hit = false, eben = false; const oy = this.y;
    this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h;
    const g = this.w.ground(this.x, this.z, oy - this.r, .1); // Boden
    if (this.y - this.r < g.y) { const N = g.kind === 'terrain' ? this.w.normal(this.x, this.z) : { x: 0, y: 1, z: 0 }; this.y = g.y + this.r; hit = this.#bounce(N, h, g.kind); eben = N.y > FLACH; }
    const c = this.w.collideCircle(this.x, this.z, this.r, this.y - this.r, this.r * 2, 0); if (c.hit) { this.x = c.x; this.z = c.z; hit = this.#bounce({ x: c.nx, y: 0, z: c.nz }, h, c.collider?.kind) || hit; }
    if (this.extra) hit = this.extra(this, h) || hit; // eigene Hindernisse: extra(ball, dt) -> true bei Treffer
    if (eben && this.vx * this.vx + this.vy * this.vy + this.vz * this.vz < HALT * HALT) { this.vx = this.vy = this.vz = 0; this.rest = true; this.lx = this.x; this.ly = this.y; this.lz = this.z; } return hit;
  }
  /** Abprall an Normale N */
  #bounce(N, h, kind) { const k = this.vx * N.x + this.vy * N.y + this.vz * N.z; if (k >= 0) return false; const b = -k < .5 ? 0 : this.bounce; this.vx -= (1 + b) * k * N.x; this.vy -= (1 + b) * k * N.y; this.vz -= (1 + b) * k * N.z; if (N.y > .5) { const f = Math.exp(-this.roll * h * 4) * (-k > .5 ? this.friction : 1); this.vx *= f; this.vz *= f; } this.hits++; this.last = kind; return true; }
  prall(N) { return this.#bounce(N, 0, 'extra'); } // von außen: Abprall an einer Fläche mit Normale N ('bounce' ist die Zahl)
}
