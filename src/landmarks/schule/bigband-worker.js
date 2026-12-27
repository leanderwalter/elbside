// Rechnet ein Stück der Big Band abseits des Spiels. Nachricht { id, sr } -> { id, sr, dauer, holz, blech, rhythmus } oder { id, err }
import { rechne } from './bigband-klang.js';
onmessage = ({ data: { id, sr } }) => { try { const it = rechne(id, sr); let r; do r = it.next(); while (!r.done); const { spuren: s, dauer } = r.value; postMessage({ id, sr, dauer, ...s }, [s.holz.buffer, s.blech.buffer, s.rhythmus.buffer]); } catch (e) { postMessage({ id, err: String(e?.stack ?? e) }); } };
