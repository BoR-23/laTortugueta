import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { norm, pretty, effort, type Line, type Pair } from "./plan";
import css from "./agenda.module.css";
type Model = { name: string; embroidered: boolean };
const newLine = (): Line => ({
  model: "",
  qty: 1,
  size: "",
  due: "",
  embroidery: false,
  note: "",
});
const short = (day: string) => day.split("-").reverse().slice(0, 2).join("/");
export function Quick({
  lines,
  setLines,
  models,
  pairs,
  now,
  due,
}: {
  lines: Line[];
  setLines: (lines: Line[]) => void;
  models: Model[];
  pairs: Pair[];
  now: string;
  due: string;
}) {
  const [active, focus] = useState(-1),
    [detail, show] = useState(-1);
  function patch(i: number, v: Partial<Line>) {
    setLines(lines.map((l, j) => (i === j ? { ...l, ...v } : l)));
  }
  function more() {
    const i = lines.length;
    setLines([...lines, newLine()]);
    show(-1);
    requestAnimationFrame(() => document.getElementById("model" + i)?.focus());
  }
  function accept(i: number, m: Model, advance = false) {
    const next = lines.map((l, j) =>
      j === i
        ? { ...l, model: m.name, embroidery: m.embroidered, effort: undefined }
        : l,
    );
    if (advance && i === lines.length - 1) next.push(newLine());
    setLines(next);
    focus(-1);
    if (advance)
      requestAnimationFrame(() =>
        document.getElementById("model" + (i + 1))?.focus(),
      );
  }
  const packages = [...new Set(pairs.map((p) => p.ship))].sort();
  return (
    <div className={css.quick}>
      <small>Escribe un modelo y pulsa Intro para añadir el siguiente.</small>
      <div className={css.columns}>
        <b>Modelo</b>
        <b>Pares</b>
        <b>Listo</b>
        <b>Llega</b>
        <span />
      </div>
      {lines.map((l, i) => {
        const items = pairs.filter((p) => p.line === i),
          p = items[0],
          ready = items
            .map((x) => x.ready || x.ship)
            .sort()
            .at(-1);
        const matches =
          active === i && l.model.trim()
            ? models
                .filter((m) => norm(m.name).includes(norm(l.model)))
                .sort(
                  (a, b) =>
                    Number(norm(b.name).startsWith(norm(l.model))) -
                    Number(norm(a.name).startsWith(norm(l.model))),
                )
                .slice(0, 6)
            : [];
        const bad = p?.due && p.arrival > p.due;
        return (
          <div key={i} className={css.line}>
            <div className={css.columns}>
              <div className={css.lookup}>
                <input
                  autoFocus={i === 0}
                  id={"model" + i}
                  aria-label={"Modelo " + (i + 1)}
                  placeholder="Buscar…"
                  autoComplete="off"
                  value={l.model}
                  onFocus={() => focus(i)}
                  onBlur={() =>
                    setTimeout(() => focus((a) => (a === i ? -1 : a)), 180)
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Escape") focus(-1);
                    if (e.key === "Enter" && l.model.trim()) {
                      e.preventDefault();
                      accept(
                        i,
                        matches.find((m) => norm(m.name) === norm(l.model)) ||
                          matches[0] || {
                            name: l.model,
                            embroidered: l.embroidery,
                          },
                        true,
                      );
                    }
                  }}
                  onChange={(e) => {
                    const model = e.target.value;
                    patch(i, {
                      model,
                      effort: undefined,
                      embroidery:
                        models.find((m) => norm(m.name) === norm(model))
                          ?.embroidered || false,
                      checked: false,
                    });
                    focus(i);
                  }}
                />
                {matches.length > 0 && (
                  <div className={css.suggest}>
                    {matches.map((m) => (
                      <button
                        key={m.name}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => accept(i, m)}
                      >
                        {m.name}
                        {m.embroidered ? " · bordado" : ""}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className={css.quantity}>
                <input
                  step="1"
                  aria-label={"Pares " + (i + 1)}
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="120"
                  value={l.qty || ""}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) =>
                    patch(i, {
                      qty: Math.max(
                        0,
                        Math.min(120, Math.floor(+e.target.value)),
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  aria-label={"Aumentar pares del modelo " + (i + 1)}
                  disabled={l.qty >= 120}
                  onClick={() => patch(i, { qty: l.qty + 1 })}
                >
                  <ChevronUp aria-hidden="true" size={23} strokeWidth={3} />
                </button>
                <button
                  type="button"
                  aria-label={"Reducir pares del modelo " + (i + 1)}
                  disabled={l.qty <= 1}
                  onClick={() => patch(i, { qty: l.qty - 1 })}
                >
                  <ChevronDown aria-hidden="true" size={23} strokeWidth={3} />
                </button>
              </div>
              <span>{ready ? short(ready) : "—"}</span>
              <button
                className={bad ? css.danger : css.arrive}
                aria-label={"Cambiar fecha " + (i + 1)}
                onClick={() => show(detail === i ? -1 : i)}
              >
                {p ? short(p.arrival) : "—"}
              </button>
              <button
                aria-label={"Quitar modelo " + (i + 1)}
                onClick={() => {
                  show(-1);
                  setLines(
                    lines.length > 1
                      ? lines.filter((_, j) => i !== j)
                      : [newLine()],
                  );
                }}
              >
                ×
              </button>
            </div>
            <div className={css.actions}>
              <button onClick={() => show(detail === i ? -1 : i)}>
                {detail === i
                  ? "Cerrar"
                  : l.size
                    ? "T. " + l.size
                    : "Talla y detalles"}
                {l.embroidery ? " · Asun" : ""}
                {effort(l) !== 1
                  ? " · " + effort(l).toLocaleString("es-ES") + " huecos"
                  : ""}
                {l.due ? " · Para " + short(l.due) : ""}
              </button>
              {l.qty > 1 && (
                <button
                  onClick={() => {
                    setLines(
                      lines.flatMap((x, j) =>
                        j === i
                          ? [
                              { ...x, qty: x.qty - 1 },
                              { ...x, qty: 1, due: x.due || due },
                            ]
                          : [x],
                      ),
                    );
                    show(i + 1);
                    requestAnimationFrame(() =>
                      document.getElementById("due" + (i + 1))?.focus(),
                    );
                  }}
                >
                  Separar 1 par
                </button>
              )}
            </div>
            {bad && (
              <div className={css.danger}>
                No llega para el {short(p.due)}.{" "}
                <button onClick={() => patch(i, { due: p.arrival })}>
                  Usar {pretty(p.arrival)}
                </button>
              </div>
            )}
            {detail === i && (
              <div className={css.extra}>
                <div className={css.grid}>
                  <label>
                    Otra fecha para esta fila
                    <input
                      id={"due" + i}
                      type="date"
                      min={now}
                      value={l.due}
                      onChange={(e) => patch(i, { due: e.target.value })}
                    />
                  </label>
                  <label>
                    Talla o medida
                    <input
                      value={l.size}
                      onChange={(e) => patch(i, { size: e.target.value })}
                    />
                  </label>
                </div>
                <label className={css.task}>
                  <input
                    type="checkbox"
                    checked={l.embroidery}
                    onChange={() => patch(i, { embroidery: !l.embroidery })}
                  />
                  Borda Asun
                </label>
                <label>
                  Trabajo de Loli por par
                  <select
                    value={effort(l)}
                    onChange={(e) => patch(i, { effort: +e.target.value })}
                  >
                    <option value={1}>Normal · 1 hueco</option>
                    <option value={1.5}>Laborioso · 1,5 huecos</option>
                    <option value={2}>Especial · 2 huecos</option>
                  </select>
                </label>
                <label>
                  Notas y colores
                  <input
                    value={l.note}
                    onChange={(e) => patch(i, { note: e.target.value })}
                  />
                </label>
                <div className={css.grid}>
                  <label>
                    Hilo y grosor
                    <input
                      placeholder="100 del 12"
                      value={l.yarn || ""}
                      onChange={(e) =>
                        patch(i, { yarn: e.target.value, checked: false })
                      }
                    />
                  </label>
                  <label>
                    Gramos por par
                    <input
                      type="number"
                      min={1}
                      value={l.grams || ""}
                      onChange={(e) =>
                        patch(i, {
                          grams: Math.max(0, +e.target.value),
                          checked: false,
                        })
                      }
                    />
                  </label>
                </div>
                <button onClick={() => show(-1)}>Listo</button>
              </div>
            )}
          </div>
        );
      })}
      <button onClick={more}>+ Otro modelo</button>
      <small>Toca la fecha de llegada para cambiar el plazo.</small>
      {!!pairs.length && (
        <div className={css.result} aria-live="polite">
          <strong>
            {pairs.length} {pairs.length === 1 ? "par" : "pares"} ·{" "}
            {packages.length} {packages.length === 1 ? "envío" : "envíos"}
          </strong>
          {packages.map((s, i) => {
            const items = pairs.filter((p) => p.ship === s);
            return (
              <p key={s}>
                <b>
                  Paquete {i + 1} · {items.length}{" "}
                  {items.length === 1 ? "par" : "pares"}
                </b>
                <br />
                Enviar {pretty(s)} · Llegada {pretty(items[0].arrival)}
                <br />
                {[...new Set(items.map((p) => p.model))]
                  .map(
                    (m) =>
                      items.filter((p) => p.model === m).length + " × " + m,
                  )
                  .join(" · ")}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}
