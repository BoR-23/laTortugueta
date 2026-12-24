import { useState } from "react";
import { add, date, pretty, orderTitle, type Book, type Order } from "./plan";
import css from "./agenda.module.css";

export function Workshop({
  book,
  busy,
  visit,
  toggle,
}: {
  book: Book;
  busy: boolean;
  visit: (o: Order) => void;
  toggle: (id: string, keys: string[], sent: boolean) => void;
}) {
  const [who, select] = useState<"Loli" | "Asun">("Loli");
  const knit = who === "Loli";
  const rows = book.orders
    .flatMap((o) =>
      o.pairs.flatMap((p, i) => {
        const week = knit ? p.knit : p.stitch;
        const done = (s: string) => o.done.includes(i + "-" + s);
        if (
          !week ||
          [
            "Enviar al cliente",
            "Comprobar llegada",
            "Recoger de Asun",
            "Revisar recogida de Asun",
            ...(knit ? ["Confirmar salida de Loli", "Recibir y revisar"] : []),
          ].some(done)
        )
          return [];
        const key = i + "-Avisada " + who;
        const sent = done("Avisada " + who);
        const waiting = !knit && !!p.knit && !done("Recibir y revisar");
        const check = !!p.stage;
        return [{ o, p, week, key, sent, check, waiting }];
      }),
    )
    .sort(
      (a, b) =>
        a.week.localeCompare(b.week) ||
        Number(a.sent) - Number(b.sent) ||
        Number(a.check) - Number(b.check) ||
        (a.p.due || "9999").localeCompare(b.p.due || "9999") ||
        orderTitle(a.o).localeCompare(orderTitle(b.o)),
    );
  const grouped = new Map<string, typeof rows>();
  for (const r of rows) {
    const id = JSON.stringify([
      r.o.id,
      r.week,
      r.p.model,
      r.p.size,
      r.p.note,
      r.p.due,
      r.p.yarn,
      r.sent,
      r.waiting,
      r.check,
    ]);
    const group = grouped.get(id);
    if (group) group.push(r);
    else grouped.set(id, [r]);
  }
  const weeks = [...new Set(rows.map((r) => r.week))];
  const [chosen, choose] = useState("");
  const current = weeks.includes(chosen) ? chosen : weeks[0];
  const work = [...grouped.values()].filter((g) => g[0].week === current);
  const short = (s: string) =>
    date(s).toLocaleDateString("es-ES", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  return (
    <div className={css.workshop}>
      <h2>¿Qué hay que pedir?</h2>
      <nav aria-label="Trabajo del taller">
        {(["Loli", "Asun"] as const).map((name) => (
          <button
            key={name}
            aria-pressed={name === who}
            className={name === who ? css.main : ""}
            onClick={() => {
              select(name);
              choose("");
            }}
          >
            {name} · {name === "Loli" ? "Tejer" : "Bordar"}
          </button>
        ))}
      </nav>
      {!current ? (
        <p>No hay trabajos pendientes para {who}.</p>
      ) : (
        <>
          <label>
            Semana prevista
            <select value={current} onChange={(e) => choose(e.target.value)}>
              {weeks.map((w) => (
                <option key={w} value={w}>
                  {short(w)}
                  {w.slice(0, 4) !== add(w, 6).slice(0, 4)
                    ? " " + w.slice(0, 4)
                    : ""}{" "}
                  – {short(add(w, 6))} de {add(w, 6).slice(0, 4)}
                </option>
              ))}
            </select>
          </label>
          {current !== weeks[0] && (
            <button onClick={() => choose("")}>Primera semana pendiente</button>
          )}
          {["Por pedir", "Comprobar", "Ya avisada"].map((title, i) => {
            const groups = work.filter(
              ([r]) => (r.sent ? 2 : r.check ? 1 : 0) === i,
            );
            if (!groups.length) return null;
            return (
              <div key={title}>
                <h3>
                  {title} · {groups.reduce((n, g) => n + g.length, 0)}
                </h3>
                {i === 1 && (
                  <small>
                    Ya figuraban en las listas de {who}. Antes de volver a
                    pedirlos, comprueba si los tiene.
                  </small>
                )}
                {groups.map((g) => {
                  const { p, o, sent, waiting, key } = g[0];
                  const duplicate =
                    p.stage &&
                    rows.some(
                      (r) =>
                        r.o.id !== o.id &&
                        r.o.client === o.client &&
                        r.p.model === p.model &&
                        r.p.size === p.size &&
                        r.p.due === p.due,
                    );
                  return (
                    <article key={o.id + key}>
                      {duplicate && (
                        <div className={css.warn}>
                          Posible duplicado. Confirma la cantidad antes de
                          pedir.
                        </div>
                      )}
                      <b>
                        {g.length} × {p.model}
                      </b>{" "}
                      · {p.size ? "Talla " + p.size : "Falta la talla"}
                      <div>
                        {o.reference ? "Pedido " + o.reference : o.client}
                      </div>
                      {p.yarn && <div>Hilo · {p.yarn}</div>}
                      {p.due && (
                        <div>
                          {p.stage ? "Fecha anotada" : "Entrega"} ·{" "}
                          {pretty(p.due)}
                        </div>
                      )}
                      {waiting && <strong>Falta recibir de Loli</strong>}
                      {p.note && <small>{p.note}</small>}
                      <div>
                        <button
                          disabled={busy}
                          onClick={() => {
                            if (
                              !duplicate ||
                              sent ||
                              confirm(
                                "¿Has comprobado que este apunte no está repetido?",
                              )
                            )
                              toggle(
                                o.id,
                                g.map((r) => r.key),
                                sent,
                              );
                          }}
                        >
                          {sent ? "Volver a pendiente" : "Ya se lo pedí"}
                        </button>
                        <button onClick={() => visit(o)}>Ver pedido</button>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
