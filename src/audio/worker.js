// Rechnet Klänge abseits des Spiels. Nachricht {id, art, args} -> {id, data | l+r, sr, loop}
import { render } from './render.js';
onmessage = ({ data: { id, art, args } }) => { let r = null; try { r = render(art, args); } catch (e) { postMessage({ id, err: String(e?.stack ?? e) }); return; } postMessage({ id, ...r }, [r?.data?.buffer, r?.r?.buffer].filter(Boolean)); };
