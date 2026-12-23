// Stadt-Details: Wassertürme, Altstadtfronten, Feuerwache, Krankenhaus, Stadion, Freibad, Minigolf, Zwergengarten. Ein Modul, mehrere Wahrzeichen; Baukasten in lib-hundert.js.
import { betriebswerk, hauptbahnhof, saegewerk } from './lib-hundert-tuerme.js';
import { brauhaus, clack, geschichte, herberge } from './lib-hundert-stadt.js';
import { feuerwache, krankenhaus } from './lib-hundert-dienste.js';
import { freibad, stadion } from './lib-hundert-sport.js';
import { minigolf, zwerge } from './lib-hundert-garten.js';
export default [hauptbahnhof, betriebswerk, saegewerk, clack, brauhaus, geschichte, herberge, feuerwache, krankenhaus, stadion, freibad, minigolf, zwerge];
