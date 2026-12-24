import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import {
  norm,
  pretty,
  effort,
  embroideryCost,
  type Line,
  type Pair,
} from "./plan";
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
  const [highlight, highlightAt] = useState(-1);
  const [active, focus] = useState(-1),
    [detail, show] = useState(-1);
  function patch(i: number, v: Partial<Line>) {
    setLines(lines.map((l, j) => (i === j ? { ...l, ...v } : l)));
  }
  function returnToLine(i: number) {
    requestAnimationFrame(() => {
      const row = document.getElementById("order-line-" + i);
      row
        ?.querySelector<HTMLButtonElement>("[data-arrival]")
        ?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "nearest" });
    });
  }
  function more() {
    const existing = lines.findIndex((l) => !l.model.trim());
    if (existing >= 0) {
      document.getElementById("model" + existing)?.focus();
      return;
    }
    const i = lines.length;
    setLines([...lines, newLine()]);
    show(-1);
    requestAnimationFrame(() => document.getElementById("model" + i)?.focus());
  }
  function accept(i: number, m: Model, advance = false) {
    const next = lines.map((l, j) =>
      j === i
        ? {
            ...l,
            model: m.name,
            price: norm(l.model) === norm(m.name) ? l.price : undefined,
            availableFrom: undefined,
            embroidery: m.embroidered || embroideryCost({ model: m.name }) > 1,
            effort: undefined,
            stitchEffort: undefined,
          }
        : l,
    );
    if (advance && i === lines.length - 1) next.push(newLine());
    setLines(next);
    highlightAt(-1);
    focus(-1);
    if (advance)
      requestAnimationFrame(() =>
        document.getElementById("model" + (i + 1))?.focus(),
      );
  }

  return (
    <div className={css.quick}>
      <small>
        Elige un modelo de la lista. Con Intro puedes pasar al siguiente.
      </small>
      <div className={css.columns} data-head="true">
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
        const exact = models.find((m) => norm(m.name) === norm(l.model));
        const matches =
          active === i && l.model.trim() && !exact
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
          <div
            key={i}
            id={"order-line-" + i}
            className={css.line}
            data-blank={!l.model.trim() && i > 0}
          >
            <div className={css.columns}>
              <div className={css.lookup}>
                <input
                  autoFocus={i === 0 && !l.model}
                  id={"model" + i}
                  aria-label={"Modelo " + (i + 1)}
                  placeholder={
                    i > 0 ? "Otro modelo (opcional)" : "Buscar modelo…"
                  }
                  role="combobox"
                  aria-expanded={!!matches.length}
                  aria-controls={matches.length ? "options" + i : undefined}
                  aria-autocomplete="list"
                  aria-activedescendant={
                    matches[highlight] ? "opt" + i + "-" + highlight : undefined
                  }
                  autoComplete="off"
                  value={l.model}
                  onFocus={() => {
                    highlightAt(-1);
                    focus(i);
                  }}
                  onBlur={() =>
                    setTimeout(() => focus((a) => (a === i ? -1 : a)), 180)
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      focus(-1);
                      highlightAt(-1);
                    }
                    if (
                      matches.length &&
                      ["ArrowUp", "ArrowDown"].includes(e.key)
                    ) {
                      e.preventDefault();
                      const n =
                        e.key === "ArrowDown"
                          ? (highlight + 1) % matches.length
                          : highlight <= 0
                            ? matches.length - 1
                            : highlight - 1;
                      highlightAt(n);
                      document
                        .getElementById("opt" + i + "-" + n)
                        ?.scrollIntoView({ block: "nearest" });
                      return;
                    }
                    if (e.key === "Enter" && l.model.trim()) {
                      e.preventDefault();
                      const chosen =
                        exact ||
                        matches[highlight] ||
                        (matches.length === 1 ? matches[0] : undefined);
                      if (chosen) accept(i, chosen, true);
                      else focus(i);
                    }
                  }}
                  onChange={(e) => {
                    const model = e.target.value;
                    highlightAt(-1);
                    patch(i, {
                      model,
                      price: undefined,
                      availableFrom: undefined,
                      effort: undefined,
                      stitchEffort: undefined,
                      embroidery:
                        models.find((m) => norm(m.name) === norm(model))
                          ?.embroidered || embroideryCost({ model }) > 1,
                      checked: false,
                    });
                    focus(i);
                  }}
                />
                {matches.length > 0 && (
                  <div
                    className={css.suggest}
                    id={"options" + i}
                    role="listbox"
                    aria-label="Modelos"
                  >
                    {matches.map((m, k) => (
                      <button
                        key={m.name}
                        role="option"
                        aria-selected={highlight === k}
                        id={"opt" + i + "-" + k}
                        tabIndex={-1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => accept(i, m)}
                      >
                        {m.name}
                        {m.embroidered ? " · bordado" : ""}
                      </button>
                    ))}
                  </div>
                )}
                {l.model.trim() &&
                  !l.availableFrom &&
                  !exact &&
                  !matches.length && (
                    <small className={css.danger}>
                      Elige el modelo de la lista para calcular la fecha. Si es
                      especial, consulta el plazo con el taller.
                    </small>
                  )}
              </div>
              <div className={css.quantity}>
                <b>Pares</b>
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
              <span className={css.ready}>{ready ? short(ready) : "—"}</span>
              <button
                data-arrival
                aria-expanded={detail === i}
                aria-describedby={p ? "arrival-" + i : undefined}
                className={bad ? css.danger : css.arrive}
                aria-label={"Cambiar fecha " + (i + 1)}
                onClick={() => show(detail === i ? -1 : i)}
              >
                <span id={"arrival-" + i}>
                  <span className={css.mobileLabel}>Llega </span>
                  {p ? short(p.arrival) : "—"}
                </span>
              </button>
              <button
                aria-label={"Quitar modelo " + (i + 1)}
                onClick={() => {
                  if (
                    l.model.trim() &&
                    !confirm("¿Quitar " + l.model + " de este pedido?")
                  )
                    return;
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
                    : "Talla y fecha"}
                {l.embroidery
                  ? " · Asun" +
                    (embroideryCost(l) > 1
                      ? " · " +
                        embroideryCost(l).toLocaleString("es-ES") +
                        " huecos"
                      : "")
                  : ""}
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
                    requestAnimationFrame(() => {
                      const field = document.getElementById("due" + (i + 1));
                      field?.focus({ preventScroll: true });
                      field
                        ?.closest("label")
                        ?.scrollIntoView({ block: "start" });
                    });
                  }}
                >
                  Separar 1 par
                </button>
              )}
            </div>
            {bad && (
              <div className={css.danger}>
                <strong>
                  {l.qty} {l.qty === 1 ? "par" : "pares"} de {l.model}
                </strong>
                <div>No llega para el {short(p.due)}.</div>
                <button
                  onClick={() => {
                    patch(i, { due: p.arrival });
                    show(-1);
                    returnToLine(i);
                  }}
                >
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
                <label>
                  Notas y colores
                  <input
                    value={l.note}
                    onChange={(e) => patch(i, { note: e.target.value })}
                  />
                </label>
                <details>
                  <summary>Más detalles · bordado, trabajo e hilo</summary>{" "}
                  <label className={css.task}>
                    <input
                      type="checkbox"
                      checked={l.embroidery}
                      onChange={() => patch(i, { embroidery: !l.embroidery })}
                    />
                    Borda Asun
                  </label>
                  {l.embroidery && (
                    <label>
                      Trabajo de Asun por par (estimado)
                      <select
                        value={embroideryCost(l)}
                        onChange={(e) =>
                          patch(i, { stitchEffort: +e.target.value })
                        }
                      >
                        <option value={1}>Normal · 1 hueco</option>
                        <option value={1.5}>Laborioso · 1,5 huecos</option>
                        <option value={2}>Especial · 2 huecos</option>
                      </select>
                    </label>
                  )}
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
                </details>
                <button
                  onClick={() => {
                    show(-1);
                    returnToLine(i);
                  }}
                >
                  Listo
                </button>
              </div>
            )}
          </div>
        );
      })}
      {!lines.some((l) => !l.model.trim()) && (
        <button onClick={more}>+ Otro modelo</button>
      )}
    </div>
  );
}
