import { useState } from "react";
import { add, date, pretty, type Book, type Order } from "./plan";
import { weeklyMessage, workshopRows } from "./workshopMessages";
import css from "./agenda.module.css";

export function Workshop({
  book,
  busy,
  visit,
  toggle,
  markBatch,
  start,
}: {
  start?: { who: "Loli" | "Asun"; week: string };
  book: Book;
  busy: boolean;
  visit: (o: Order) => void;
  markBatch: (items: { id: string; keys: string[] }[]) => void;
  toggle: (id: string, keys: string[], sent: boolean) => void;
}) {
  const [who, select] = useState<"Loli" | "Asun">(start?.who || "Loli");
  const { rows, weeks, groups } = workshopRows(book, who);
  const [feedback, report] = useState({ message: "", status: "" });
  const [chosen, choose] = useState(start?.week || "");
  const current = weeks.includes(chosen) ? chosen : weeks[0];
  const work = groups.filter((g) => g[0].week === current);
  const { message, items, count } = weeklyMessage(who, current, work);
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
          {message && (
            <section>
              <h3>
                Mensaje para {who} · {count} {count === 1 ? "par" : "pares"}
              </h3>
              {work.some((g) =>
                g.some(
                  (r) =>
                    r.p.note.trim() && !r.sent && !r.check && !r.missing.length,
                ),
              ) && (
                <p className={css.warn}>
                  Hay notas de color o bordado que no se incluyen en el mensaje.
                  Revisa las indicaciones de abajo antes de enviarlo.
                </p>
              )}
              <p style={{ whiteSpace: "pre-line" }}>{message}</p>
              <small>
                Revisa el texto y elige el contacto en WhatsApp. Solo se
                marcarán estos pares cuando confirmes el aviso.
              </small>
              <div>
                <button
                  className={css.main}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(message);
                      report({ message, status: "Mensaje copiado." });
                    } catch {
                      report({
                        message,
                        status: "Selecciona el texto y cópialo manualmente.",
                      });
                    }
                  }}
                >
                  Copiar mensaje
                </button>
                <a
                  href={"https://wa.me/?text=" + encodeURIComponent(message)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir WhatsApp
                </a>
              </div>
              <div role="status">
                {feedback.message === message && feedback.status}
              </div>
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      `¿Ya has avisado a ${who} de todo lo que aparece en este mensaje?`,
                    )
                  )
                    markBatch(items);
                }}
              >
                Ya he avisado a {who} · {count} {count === 1 ? "par" : "pares"}
              </button>
            </section>
          )}
          {["Por pedir", "Comprobar", "Falta resolver", "Ya avisada"].map(
            (title, i) => {
              const groups = work.filter(
                ([r]) =>
                  (r.sent ? 3 : r.check ? 1 : r.missing.length ? 2 : 0) === i,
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
                    const { p, o, sent, missing, key } = g[0];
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
                        {!sent &&
                          missing.map((reason) => (
                            <div key={reason}>
                              <strong>{reason}</strong>
                            </div>
                          ))}
                        {p.note && <small>{p.note}</small>}
                        <div>
                          <button
                            disabled={busy || (!sent && missing.length > 0)}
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
            },
          )}
        </>
      )}
    </div>
  );
}
