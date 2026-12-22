// Tischtennis an der Betonplatte auf dem Schulhof des Melanchthon-Gymnasiums. (im Bau, Ort ist belegt)
export default { id: 'tischtennis', cat: 'sport', name: { de: 'Große Pause: Tischtennis' }, desc: { de: 'Im Bau.' }, how: [],
  place: { x: 405, z: -88.5, heading: -.556 }, radius: 3, score: { unit: { de: 'Punkte' }, better: 'high', medals: [1, 2, 3] }, start(g) { g.finish(0); } };
