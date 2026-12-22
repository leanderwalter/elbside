export class Crowd { constructor(sys, n) { this.object3d = new sys.ctx.THREE.Group(); this.count = n; } set() {} update() {} excite() {} dispose() { this.object3d.removeFromParent(); } }
