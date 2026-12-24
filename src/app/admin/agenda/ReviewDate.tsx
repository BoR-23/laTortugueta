import { useState } from "react";
import { pretty, type Pair } from "./plan";
import css from "./agenda.module.css";
export function ReviewDate({
  pair,
  busy,
  apply,
}: {
  pair: Pair;
  busy: boolean;
  apply: (d: string, n: string) => Promise<boolean>;
}) {
  const [open, show] = useState(false),
    [d, date] = useState(pair.due),
    [note, setNote] = useState("");
  if (!open)
    return (
      <button
        disabled={busy}
        onClick={() => {
          date(pair.due);
          show(true);
        }}
      >
        {pair.due ? "Cambiar fecha" : "Anotar fecha"}
      </button>
    );
  return (
    <div className={css.extra}>
      <b>
        {pair.model} {pair.size}
      </b>
      {pair.due && <small>Antes · {pretty(pair.due)}</small>}
      <label>
        Fecha acordada con el cliente
        <input type="date" value={d} onChange={(e) => date(e.target.value)} />
      </label>
      <label>
        Qué has acordado (opcional)
        <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <button
        className={css.main}
        disabled={busy || !d}
        onClick={async () => {
          if (await apply(d, note)) {
            show(false);
            setNote("");
          }
        }}
      >
        Guardar fecha
      </button>
      <button onClick={() => show(false)}>Volver</button>
    </div>
  );
}
