export default ({ THREE, people, add, cam, scene, camera, ex, tick }) => ({
  outfits(a = '0') { const L = people.OUTFITS.slice(+a, +a + 9); L.forEach((o, i) => add({ outfit: o, seed: 11 + i * 7 + +a }, (i - (L.length - 1) / 2) * .8, 0, Math.PI + .25)); cam(0, 1.35, 7.4, 0, .93, 0, 30); },
  back(a = '0') { const L = people.OUTFITS.slice(+a, +a + 9); L.forEach((o, i) => add({ outfit: o, seed: 11 + i * 7 + +a }, (i - (L.length - 1) / 2) * .8, 0, .5)); cam(0, 1.35, 7.4, 0, .93, 0, 30); },
  face(a = '1') { for (let i = 0; i < 5; i++) add({ seed: +a + i }, (i - 2) * .5, 0, Math.PI + (i - 2) * -.12); cam(0, 1.62, 2.6, 0, 1.52, 0, 26); },
  alltag(a = '1') { for (let i = 0; i < 10; i++) add({ seed: +a + i }, (i - 4.5) * .75, 0, Math.PI + .2); cam(0, 1.35, 7.4, 0, .93, 0, 30); },
  anims(a) { const L = a.split('+'); L.forEach((o, i) => add({ seed: 3 + i }, (i - (L.length - 1) / 2) * 1.05, 0, Math.PI + .5, o)); cam(0, 1.5, 7.6, 0, .95, 0, 30); },
  gang(a = '1.4') { const L = a.split('+'); L.forEach((o, i) => { const p = add({ seed: 3 + i }, (i - (L.length - 1) / 2) * 1.15, 0, -Math.PI / 2); p.setSpeed(+o); }); cam(0, 1.1, 7.6, 0, .9, 0, 30); },
});
