// Zeigt, dass eine Liste unten weitergeht: Verlauf und Pfeil am unteren Rand, solange noch etwas kommt. Aussehen: jobs-shop.css, [data-mehr].
const pruefe = (el) => { el.toggleAttribute('data-mehr', el.scrollHeight - el.clientHeight - el.scrollTop > 6); };
/** el = die Rollfläche, ihr Elternteil trägt den Pfeil. Meldet sich selbst ab, sobald el aus der Seite fällt */
export function rollen(el) {
  if (!el) return; const los = () => pruefe(el); el.addEventListener('scroll', los, { passive: true }); const o = new ResizeObserver(() => { if (el.isConnected) los(); else o.disconnect(); }); o.observe(el); requestAnimationFrame(los);
}
