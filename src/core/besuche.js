// Besuche zählen mit Vercel Web Analytics (Vercel, Projekt elbside, Analytics): wie viele den Link öffnen, an welchen Tagen. Ohne Cookies.
// Nur in der Fassung, die tools/netz.mjs baut (sie trägt <meta name="fassung">), also nicht beim Entwickeln und nicht auf anderen Servern.
import { inject } from '@vercel/analytics';
/** Raumcodes und Prüfschalter gehen niemanden etwas an: Gezählt wird nur die nackte Seite */
export const nackt = (e) => ({ ...e, url: e.url.replace(/[?#].*/, '') });
export function zaehle() { if (document.querySelector('meta[name=fassung]')) try { inject({ mode: 'production', beforeSend: nackt }); } catch { /* Zählen darf das Spiel nie stören */ } }
