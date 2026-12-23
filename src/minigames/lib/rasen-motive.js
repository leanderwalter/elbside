// Vorlagen für das Blumenbild: Umrisse in Metern (x nach rechts, y nach unten, Mitte 0,0). Alles bleibt mindestens so breit wie ein Mähwerk.
export const MOTIVE = [
  { id: 'schwan', name: 'Schwan', blume: ['#ffffff', '#fdfdf6', '#fff7e2'], mitte: '#f2c230', fern: '#f4f3e6', sorte: 'Margeriten',
    malen(c) {
      c.beginPath(); c.moveTo(-8.2, 3); c.bezierCurveTo(-8.6, 8.4, -2, 10.6, 4, 10.6); c.bezierCurveTo(11, 10.6, 14.4, 4.4, 15.6, -4.2); c.bezierCurveTo(12.6, -1.6, 10.4, -1.9, 7.4, -3.4); c.bezierCurveTo(4, -5.2, -.8, -4.6, -2.8, -1.4);
      c.bezierCurveTo(-4.4, -.6, -5, -1.6, -4.6, -3.4); c.bezierCurveTo(-4, -6, -2.6, -7.2, -2.8, -9.8); c.bezierCurveTo(-3.1, -13.2, -7, -13.9, -9.2, -12); c.bezierCurveTo(-10.6, -11.2, -11.6, -9.8, -13.6, -8.2); c.bezierCurveTo(-11.8, -7.7, -10.2, -8.3, -8.6, -9);
      c.bezierCurveTo(-7.2, -9.2, -6.9, -8.2, -7.3, -6.8); c.bezierCurveTo(-8.2, -3.8, -8.4, -1, -8.2, 3); c.closePath(); c.fill();
    } },
  { id: 'l', name: 'Luther-L', blume: ['#ffd21f', '#ffc400', '#ffe45c'], mitte: '#e08a00', fern: '#f3c62a', sorte: 'Löwenzahn',
    malen(c) {
      c.beginPath(); c.moveTo(-9.5, -13.5); c.lineTo(2.6, -13.5); c.lineTo(2.6, -10.4); c.quadraticCurveTo(-.4, -10.2, -.4, -7.6); c.lineTo(-.4, 6.6); c.quadraticCurveTo(-.4, 8.4, 1.4, 8.4); c.lineTo(3.6, 8.4); c.quadraticCurveTo(7.2, 8.2, 7.8, 3.4); c.lineTo(10.8, 3.4); c.lineTo(10.4, 13.5);
      c.lineTo(-9.5, 13.5); c.lineTo(-9.5, 10.4); c.quadraticCurveTo(-6.5, 10.2, -6.5, 7.6); c.lineTo(-6.5, -7.6); c.quadraticCurveTo(-6.5, -10.2, -9.5, -10.4); c.closePath(); c.fill();
    } },
  { id: 'schloss', name: 'Schlosskirche', schwer: 2, blume: ['#ff5a4a', '#f23c33', '#ff7a5c'], mitte: '#2a1210', fern: '#e8564a', sorte: 'Klatschmohn',
    malen(c) {
      c.beginPath(); // Turm mit Haube und Spitze, daneben das steile Kirchendach
      c.moveTo(-13.4, 12.6); c.lineTo(-13.4, -3.6); c.lineTo(-14.6, -3.6); c.lineTo(-14.6, -6.2); c.bezierCurveTo(-13.6, -9.6, -10.6, -9.4, -9.9, -13.8); c.lineTo(-8.4, -16.4); c.lineTo(-6.9, -13.8); c.bezierCurveTo(-6.2, -9.4, -3.2, -9.6, -2.2, -6.2); c.lineTo(-2.2, -3.6); c.lineTo(-3.4, -3.6);
      c.lineTo(-3.4, -.4); c.lineTo(-.6, -.4); c.lineTo(3, -6.4); c.lineTo(12.4, -6.4); c.lineTo(15.4, .4); c.lineTo(15.4, 12.6); c.closePath(); c.fill();
    } },
];
