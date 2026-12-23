"use client";
import { Calendar } from "./Calendar";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  Plus,
  ChevronLeft,
  ChevronRight,
  Check,
  ArrowLeft,
} from "lucide-react";
import {
  add,
  cap,
  date,
  empty,
  load,
  monday,
  norm,
  plan,
  pretty,
  tasks,
  today,
  type Book,
  type Line,
  type Pair,
} from "./plan";
import { saveBook } from "./actions";
import css from "./agenda.module.css";

const blank = (): Line => ({
  model: "",
  qty: 1,
  size: "",
  due: "",
  embroidery: false,
  note: "",
});
const storage = "tortugueta-ensayo-v1";
type Model = { name: string; embroidered: boolean };
export default function Agenda({
  demo,
  initial,
  version,
  models,
}: {
  demo: boolean;
  initial: Book;
  version: number;
  models: Model[];
}) {
  const [book, setBook] = useState(initial),
    [rev, setRev] = useState(version),
    [busy, setBusy] = useState(false);
  const [day, setDay] = useState(today),
    [view, setView] = useState("Hoy"),
    [msg, message] = useState("");
  const [client, setClient] = useState(""),
    [due, setDue] = useState(""),
    [lines, setLines] = useState([blank()]);
  const [focus, setFocus] = useState(-1),
    [edit, setEdit] = useState("");
  const [now, setNow] = useState(today);
  useEffect(() => {
    if (demo) {
      try {
        setBook(JSON.parse(localStorage.getItem(storage) || "null") || empty);
      } catch {
        message("No se pudo abrir la prueba guardada.");
      }
    }
    const timer = setInterval(() => setNow(today()), 30000);
    return () => clearInterval(timer);
  }, [demo]);
  async function save(next: Book) {
    if (busy) return false;
    setBusy(true);
    try {
      if (demo) localStorage.setItem(storage, JSON.stringify(next));
      else if (!(await saveBook(next, rev))) throw Error();
      setBook(next);
      setRev(rev + 1);
      message("");
      return true;
    } catch {
      message(
        "No se ha guardado. Comprueba la conexión y recarga por si alguien ha hecho cambios.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  const week = monday(day),
    used = load(book, week),
    closed = book.closed.includes(week);
  const all = book.orders
    .flatMap(tasks)
    .sort((a, b) => a.day.localeCompare(b.day));
  const daily = all.filter((t) => t.day === day),
    late = all.filter((t) => t.day < now && !t.done);
  const base = { ...book, orders: book.orders.filter((o) => o.id !== edit) };
  const valid =
    lines.every(
      (l) => l.qty >= 1 && Number.isInteger(l.qty) && l.model.trim(),
    ) && lines.reduce((n, l) => n + l.qty, 0) <= 120;
  let pairs: Pair[] = [],
    error = "";
  if (valid)
    try {
      pairs = plan(base, lines, due, now);
    } catch {
      error = "No quedan suficientes huecos en dos años.";
    }
  const groups = [...new Set(pairs.map((p) => p.due))].map((d) =>
    pairs.filter((p) => p.due === d),
  );
  const conflicts = pairs.some((p) => p.due && p.arrival > p.due);
  function change(i: number, v: Partial<Line>) {
    setLines(lines.map((l, j) => (i === j ? { ...l, ...v } : l)));
  }
  function reset() {
    setClient("");
    setDue("");
    setEdit("");
    setLines([blank()]);
    setFocus(-1);
  }
  function go(v: string) {
    setView(v);
    message("");
    setFocus(-1);
    window.scrollTo(0, 0);
  }
  function open(d: string) {
    setDay(d);
    go("Hoy");
  }
  async function reserve() {
    if (!client.trim() || !pairs.length || conflicts || busy) return;
    if (today() !== now) {
      setNow(today());
      message("Ha cambiado el día. Revisa las fechas.");
      return;
    }
    const order = {
      id: edit || crypto.randomUUID(),
      client: client.trim(),
      pairs,
      done: [],
    };
    if (await save({ ...base, orders: [order, ...base.orders] })) {
      reset();
      open(add(pairs.map((p) => p.knit).sort()[0], -4));
      message("Pedido guardado. Esta es la primera tarea.");
    }
  }
  function renderTask(t: (typeof all)[number]) {
    return (
      <label key={t.id + t.key} className={css.task}>
        <input
          type="checkbox"
          disabled={busy}
          checked={t.done}
          onChange={() =>
            save({
              ...book,
              orders: book.orders.map((o) =>
                o.id !== t.id
                  ? o
                  : {
                      ...o,
                      done: t.done
                        ? o.done.filter((k) => k !== t.key)
                        : [...o.done, t.key],
                    },
              ),
            })
          }
        />
        <span>
          <strong>{t.client}</strong>
          <br />
          {t.p.model} {t.p.size && "· T. " + t.p.size}{" "}
          {t.p.note && "· " + t.p.note}
          {t.p.due && t.p.due !== t.day && (
            <small>
              {t.p.stage ? "Fecha anotada" : "Para el"} {pretty(t.p.due)}
            </small>
          )}
          <small>
            {pretty(t.day)} · {t.label}
          </small>
        </span>
      </label>
    );
  }
  return (
    <div className={[css.app, view === "Hoy" ? css.wide : ""].join(" ")}>
      <div className={css.top}>
        <Link href="/admin">
          <ArrowLeft size={18} /> Gestión
        </Link>
        <span>LA TORTUGUETA</span>
      </div>
      <h1>Agenda del taller</h1>
      {demo && (
        <p className={css.notice}>
          Prueba en este navegador · Usa nombres ficticios. Los cambios no
          modifican Ventas.
        </p>
      )}
      <nav>
        {["Hoy", "Nuevo pedido", "Pedidos"].map((v) => (
          <button
            key={v}
            className={v === view ? css.main : ""}
            onClick={() => {
              if (v === "Hoy") setDay(now);
              go(v);
            }}
          >
            {v === "Hoy" ? (
              <CalendarDays />
            ) : v === "Nuevo pedido" ? (
              <Plus />
            ) : null}
            {v === "Hoy" ? "Agenda" : v}
          </button>
        ))}
      </nav>
      {msg && (
        <p role="status" className={css.notice}>
          {msg}
        </p>
      )}
      {view === "Hoy" && (
        <div className={css.layout}>
          <Calendar
            day={day}
            now={now}
            all={all}
            closed={book.closed}
            select={setDay}
          />
          <div>
            <section className={css.detail} id="detalle-dia">
              <div className={css.row}>
                <button
                  aria-label="Día anterior"
                  onClick={() => setDay(add(day, -1))}
                >
                  <ChevronLeft />
                </button>
                <h2 aria-live="polite">
                  {date(day).toLocaleDateString("es-ES", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    timeZone: "UTC",
                  })}
                </h2>
                <button
                  aria-label="Día siguiente"
                  onClick={() => setDay(add(day, 1))}
                >
                  <ChevronRight />
                </button>
              </div>
              <button
                onClick={() =>
                  document
                    .querySelector('[aria-label="Calendario mensual"]')
                    ?.scrollIntoView({ block: "start" })
                }
              >
                Volver al mes
              </button>
              <div className={css.capacity}>
                {closed ? (
                  <strong>Semana de descanso</strong>
                ) : (
                  ["Loli", "Asun"].map((who, i) => {
                    const limit = cap(week)[i],
                      left = limit - used[i];
                    return (
                      <div key={who} data-full={left <= 0}>
                        <b>
                          {who} · {used[i]}/{limit}
                        </b>
                        <progress
                          aria-label={"Cupo semanal de " + who}
                          max={limit}
                          value={used[i]}
                        />
                        <span>
                          {left < 0
                            ? "Exceso de " + -left
                            : left === 0
                              ? "Sin huecos"
                              : left === 1
                                ? "1 hueco"
                                : left + " huecos"}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
              {daily.length ? (
                <>
                  <p>
                    {daily.filter((t) => !t.done).length} pendientes ·{" "}
                    {daily.filter((t) => t.done).length} hechas
                  </p>
                  {[...new Set(daily.map((t) => t.label))].map((label) => {
                    const group = daily.filter((t) => t.label === label);
                    return (
                      <div key={label}>
                        <h3>
                          {label} · {group.length}
                        </h3>
                        {group.map(renderTask)}
                      </div>
                    );
                  })}
                </>
              ) : (
                <p>
                  {closed ? "Semana de descanso." : "Sin tareas para este día."}
                </p>
              )}
              {late.length > 0 && (
                <details>
                  <summary>
                    Quedan {late.length} tareas anteriores sin marcar
                  </summary>
                  {late.map(renderTask)}
                </details>
              )}
              {all.find((t) => !t.done && t.day > day) && (
                <button
                  onClick={() =>
                    setDay(all.find((t) => !t.done && t.day > day)!.day)
                  }
                >
                  Ir a la próxima tarea →
                </button>
              )}
            </section>
            <section>
              <h2>{closed ? "Semana cerrada" : "Esta semana"}</h2>
              <p>
                Loli · {used[0]} de {cap(week)[0]} pares
                <br />
                Asun · {used[1]} de {cap(week)[1]} bordados
              </p>
              {book.orders.some((o) =>
                tasks(o).some((t) => monday(t.day) === week),
              ) ? (
                <p>
                  Hay tareas reservadas. Revisa los pedidos antes de cerrar.
                </p>
              ) : (
                <button
                  disabled={busy}
                  onClick={() =>
                    save({
                      ...book,
                      closed: closed
                        ? book.closed.filter((w) => w !== week)
                        : [...book.closed, week],
                    })
                  }
                >
                  {closed ? "Volver a abrir" : "Cerrar por descanso"}
                </button>
              )}
            </section>
          </div>
        </div>
      )}
      {view === "Nuevo pedido" && (
        <>
          <section>
            <h2>{edit ? "Cambiar pedido" : "¿Quién llama?"}</h2>
            <div className={css.grid}>
              <label>
                Cliente
                <input
                  list="clients"
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  placeholder="Nombre o referencia"
                />
              </label>
              <datalist id="clients">
                {[...new Set(book.orders.map((o) => o.client))].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </datalist>
              <label>
                Lo necesita para
                <input
                  type="date"
                  min={now}
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                />
              </label>
            </div>
            <small>Sin fecha, buscamos el primer hueco disponible.</small>
          </section>
          {lines.map((l, i) => (
            <section key={i}>
              <div className={css.row}>
                <h2>Modelo {i + 1}</h2>
                {lines.length > 1 && (
                  <button
                    onClick={() => setLines(lines.filter((_, j) => i !== j))}
                  >
                    Quitar
                  </button>
                )}
              </div>
              <label>
                Modelo
                <input
                  autoComplete="off"
                  placeholder="Escribe el nombre…"
                  value={l.model}
                  onFocus={() => setFocus(i)}
                  onBlur={() =>
                    setTimeout(() => setFocus((v) => (v === i ? -1 : v)), 180)
                  }
                  onChange={(e) => {
                    const model = e.target.value;
                    change(i, {
                      model,
                      embroidery:
                        models.find((p) => norm(p.name) === norm(model))
                          ?.embroidered || false,
                    });
                    setFocus(i);
                  }}
                />
              </label>
              {focus === i && l.model.trim() && (
                <div className={css.options}>
                  {models
                    .filter(
                      (p) =>
                        norm(p.name).includes(norm(l.model)) &&
                        p.name !== l.model,
                    )
                    .slice(0, 6)
                    .map((p) => (
                      <button
                        key={p.name}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          change(i, {
                            model: p.name,
                            embroidery: p.embroidered,
                          });
                          setFocus(-1);
                        }}
                      >
                        {p.name}
                      </button>
                    ))}
                </div>
              )}
              <div className={css.grid}>
                <label>
                  Pares
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={l.qty || ""}
                    onChange={(e) =>
                      change(i, {
                        qty: Math.max(
                          0,
                          Math.min(120, Math.floor(+e.target.value)),
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  Talla o medida
                  <input
                    placeholder="38, bebé…"
                    value={l.size}
                    onChange={(e) => change(i, { size: e.target.value })}
                  />
                </label>
              </div>
              <label className={css.task}>
                <input
                  type="checkbox"
                  checked={l.embroidery}
                  onChange={() => change(i, { embroidery: !l.embroidery })}
                />
                Lleva bordado de Asun
              </label>
              <label>
                Hilo, color o notas
                <input
                  value={l.note}
                  onChange={(e) => change(i, { note: e.target.value })}
                />
              </label>
              {l.qty > 1 && (
                <button
                  onClick={() =>
                    setLines(
                      lines.flatMap((x, j) =>
                        i === j
                          ? [
                              { ...x, qty: x.qty - 1 },
                              { ...x, qty: 1, due: x.due || due },
                            ]
                          : [x],
                      ),
                    )
                  }
                >
                  Separar 1 par para otra fecha
                </button>
              )}
              {(lines.length > 1 || l.due) && (
                <label>
                  Fecha de esta parte {l.due ? "" : "· usa la general"}
                  <input
                    type="date"
                    min={now}
                    value={l.due}
                    onChange={(e) => change(i, { due: e.target.value })}
                  />
                </label>
              )}
            </section>
          ))}
          <button onClick={() => setLines([...lines, blank()])}>
            + Añadir otro modelo
          </button>
          <section aria-live="polite">
            <h2>Fecha sugerida</h2>
            {!pairs.length && (
              <p>
                {error ||
                  "Indica el modelo y la cantidad de cada línea. Máximo 120 pares."}
              </p>
            )}
            {groups.map((g) => {
              const p = g[0],
                bad = p.due && p.arrival > p.due;
              return (
                <div key={p.due} className={bad ? css.warn : css.result}>
                  <strong>
                    {g.length} {g.length === 1 ? "par" : "pares"} ·{" "}
                    {bad ? "No llegamos" : p.due ? "Encaja" : "Primer hueco"}
                  </strong>
                  {p.due && <p>Para el {pretty(p.due)}</p>}
                  <p>
                    {p.ship && <>Enviar · {pretty(p.ship)}</>}
                    <br />
                    Llegada prevista · {pretty(p.arrival)}
                  </p>
                  {bad && (
                    <button
                      onClick={() =>
                        setLines(
                          lines.map((x) =>
                            (x.due || due) === p.due
                              ? { ...x, due: p.arrival }
                              : x,
                          ),
                        )
                      }
                    >
                      Usar la fecha sugerida
                    </button>
                  )}
                </div>
              );
            })}
            <small>
              Estimación con 3 días laborables de transporte. Confirma los
              festivos, el hilo y los modelos difíciles. Se envían juntos los
              pares con la misma fecha.
            </small>
            <button
              className={css.main}
              disabled={!client.trim() || !pairs.length || conflicts || busy}
              onClick={reserve}
            >
              <Check /> {edit ? "Guardar cambios" : "Reservar pedido"}
            </button>
            <button
              onClick={() => {
                reset();
                go("Hoy");
              }}
            >
              Cancelar
            </button>
          </section>
        </>
      )}
      {view === "Pedidos" && (
        <>
          <h2>Pedidos de la agenda</h2>
          {demo && (
            <details>
              <summary>Abrir listas del taller</summary>
              <p>
                Selecciona el archivo de reservas sin nombres. Se lee solo en
                este navegador. Carga las listas antes de hacer pruebas.
              </p>
              {book.orders.length ? (
                <p>
                  Ya hay reservas. Para evitar solapamientos, usa una ventana
                  privada nueva.
                </p>
              ) : (
                <input
                  type="file"
                  accept=".json"
                  aria-label="Archivo de reservas"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    try {
                      if (file.size > 500000) throw Error();
                      const data: Book = JSON.parse(await file.text());
                      const validDay = (v: string) =>
                        /^\d{4}-\d{2}-\d{2}$/.test(v) &&
                        Number.isFinite(+date(v));
                      if (
                        !data.orders.length ||
                        data.orders.length > 500 ||
                        !data.orders.every(
                          (o) =>
                            typeof o.client === "string" &&
                            typeof o.id === "string" &&
                            Array.isArray(o.done) &&
                            o.pairs.length === 1 &&
                            o.pairs.every(
                              (p) =>
                                ["Loli", "Asun"].includes(p.stage || "") &&
                                validDay(p.knit || p.stitch) &&
                                (!p.review || validDay(p.review)) &&
                                (!p.due || validDay(p.due)) &&
                                [
                                  p.model,
                                  p.note,
                                  p.size,
                                  p.knit,
                                  p.stitch,
                                  p.due,
                                ].every((x) => typeof x === "string"),
                            ),
                        )
                      )
                        throw Error();
                      if (await save({ orders: data.orders, closed: [] })) {
                        open(now);
                        message(
                          "Listas abiertas. Comprueba las fechas con el taller.",
                        );
                      }
                    } catch {
                      message("No se pudo leer la lista de reservas.");
                    }
                  }}
                />
              )}
            </details>
          )}
          {!book.orders.length && <p>Aún no has reservado ningún pedido.</p>}
          {book.orders.map((o) => (
            <section key={o.id}>
              <h2>
                {o.client} · {o.pairs.length}{" "}
                {o.pairs.length === 1 ? "par" : "pares"}
              </h2>
              {o.pairs.map((p, i) => (
                <p key={i}>
                  <b>
                    {p.model} {p.size}
                  </b>{" "}
                  {p.note}
                  <br />
                  {p.knit && <>Loli · {pretty(p.knit)}</>}
                  {p.stitch && (
                    <>
                      <br />
                      Asun · {pretty(p.stitch)}
                    </>
                  )}
                  <br />
                  {p.ship && <>Enviar · {pretty(p.ship)}</>}
                  {p.due && (
                    <>
                      <br />
                      Para el {pretty(p.due)}
                    </>
                  )}
                </p>
              ))}
              <button
                onClick={() =>
                  open(
                    tasks(o).find((t) => !t.done)?.day ||
                      o.pairs[0].ship ||
                      tasks(o)[0].day,
                  )
                }
              >
                Ver tareas
              </button>
              {!o.pairs[0].stage && !o.done.length && (
                <button
                  onClick={() => {
                    setEdit(o.id);
                    setClient(o.client);
                    setDue(o.pairs[0].due);
                    setLines(
                      o.pairs.map((p) => ({
                        ...p,
                        due: p.due === o.pairs[0].due ? "" : p.due,
                      })),
                    );
                    go("Nuevo pedido");
                  }}
                >
                  Modificar
                </button>
              )}
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "¿Cancelar el pedido de " +
                        o.client +
                        " y liberar sus huecos?",
                    )
                  ) {
                    if (edit === o.id) reset();
                    save({
                      ...book,
                      orders: book.orders.filter((j) => j.id !== o.id),
                    });
                  }
                }}
              >
                Cancelar pedido
              </button>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
