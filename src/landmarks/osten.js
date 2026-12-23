// Der Osten: Panorama-Rotunde, Bunkerberg, Schwanenteich, Luthergarten mit Himmelskreuz, Arsenalplatz, Exerzierhalle. Jedes Wahrzeichen liegt in einer eigenen lib-osten-*.js.
import panorama from './lib-osten-panorama.js';
import bunkerberg from './lib-osten-bunker.js';
import luthergarten from './lib-osten-garten.js';
import schwanenteich from './lib-osten-teich.js';
import stadt from './lib-osten-arsenal.js';

export default [panorama, bunkerberg, luthergarten, schwanenteich, ...stadt];
