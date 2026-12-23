"use client";
import { Quick } from "./Quick";
import {
  forecast,
  stockCheck,
  nextNumber,
  orderTitle,
  type Order,
} from "./plan";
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
  const [raw, setBook] = useState(initial),
    [rev, setRev] = useState(version),
    [busy, setBusy] = useState(false);
  const [day, setDay] = useState(today),
    [view, setView] = useState("Hoy"),
    [msg, message] = useState("");
  const [client, setClient] = useState(""),
    [due, setDue] = useState(""),
    [lines, setLines] = useState([blank()]);
  const [period, setPeriod] = useState("Día");
  const [search, setSearch] = useState("");
  const [ref, setRef] = useState("");
  const [sheet, setSheet] = useState<Order | null>(null);
  const [accepted, accept] = useState(false);
  const [edit, setEdit] = useState("");
  const [now, setNow] = useState(today);
  const book = forecast(raw, now);
  const [verified, verify] = useState(false);
  const [refCode, setRefCode] = useState(""),
    [amount, setAmount] = useState("");
  const [history, setHistory] = useState<Book | null>(null);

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
      if (demo) {
        const prior = localStorage.getItem(storage);
        if (prior && JSON.stringify(raw) !== prior) throw Error();
        if (prior) localStorage.setItem(storage + "-backup", prior);
        localStorage.setItem(storage, JSON.stringify(next));
      } else if (!(await saveBook(next, rev))) throw Error();
      setHistory(raw);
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
  const activeLines = lines.map((l) => (l.model.trim() ? l : { ...l, qty: 0 }));
  const valid =
    activeLines.some((l) => l.qty > 0) &&
    lines.every((l) => !l.model.trim() || l.qty >= 1) &&
    activeLines.reduce((n, l) => n + l.qty, 0) <= 120;
  let pairs: Pair[] = [],
    error = "";
  if (valid && view === "Nuevo pedido")
    try {
      pairs = plan(base, activeLines, due, now);
    } catch {
      error = "No hay huecos suficientes en los próximos dos años.";
    }
  const conflicts = pairs.some((p) => p.due && p.arrival > p.due);
  const materials = stockCheck(base, activeLines);
  const shortage = materials.some(
    (m) => m.available !== null && m.available < m.grams,
  );
  const unknown =
    activeLines.some((l) => l.qty && (!l.yarn?.trim() || !l.grams)) ||
    materials.some((m) => m.available === null);
  const next = add(monday(now), 7);
  const space = cap(next).map((limit, i) =>
    book.closed.includes(next) ? 0 : Math.max(0, limit - load(book, next)[i]),
  );
  const pending = all.filter((t) => !t.done && t.day === now);
  const count = (label: string) =>
    pending.filter((t) => t.label === label).length;
  const risky = book.orders.filter((o) =>
    o.pairs.some(
      (p) => p.original && p.due && (p.arrival || p.stitch || p.knit) > p.due,
    ),
  );
  const moved = book.orders.flatMap((o) => o.pairs).filter((p) => p.original);
  const greeting =
    Number(
      new Intl.DateTimeFormat("es-ES", {
        hour: "numeric",
        hourCycle: "h23",
        timeZone: "Europe/Madrid",
      }).format(new Date()),
    ) < 14
      ? "Buenos días"
      : "Buenas tardes";
  const changeLines = (v: Line[]) => {
    verify(false);
    setLines(v);
  };
  function reset() {
    setRef("");
    accept(false);
    verify(false);
    setClient("");
    setDue("");
    setEdit("");
    setLines([blank()]);
  }
  function go(v: string) {
    setView(v);
    message("");

    window.scrollTo(0, 0);
  }
  function open(d: string) {
    setPeriod("Día");
    setDay(d);
    go("Hoy");
  }
  const reference = ref.trim().toUpperCase() || String(nextNumber(raw));
  const duplicate = raw.orders.some(
    (o) =>
      o.id !== edit &&
      parseInt(
        o.reference ||
          (o.pairs[0]?.stage ? o.client.replace(/^Pedido /, "") : ""),
        10,
      ) === parseInt(reference, 10),
  );
  const refError = !/^\d{4,7}(?: [A-Z]{1,3})?$/.test(reference)
    ? "Escribe el número y, si corresponde, sus letras."
    : duplicate
      ? "Ese pedido ya está en la agenda. Búscalo en Pedidos."
      : "";
  async function reserve() {
    if (refError) return;
    if (
      !client.trim() ||
      !pairs.length ||
      conflicts ||
      busy ||
      shortage ||
      (unknown && !verified)
    )
      return;
    if (today() !== now) {
      setNow(today());
      message("Ha cambiado el día. Revisa las fechas.");
      return;
    }
    const order = {
      id: edit || crypto.randomUUID(),
      client: client.trim(),
      reference,
      pairs: pairs.map((p) => ({ ...p, due: p.due || p.arrival })),
      done: [],
    };
    if (
      await save({
        ...raw,
        lastNumber: Math.max(raw.lastNumber || 0, parseInt(reference, 10)),
        orders: [order, ...raw.orders.filter((o) => o.id !== edit)],
      })
    ) {
      reset();
      open(add(pairs.map((p) => p.knit).sort()[0], -4));
      message("Pedido " + reference + " guardado. Esta es la primera tarea.");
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
              ...raw,
              orders: raw.orders.map((o) =>
                o.id !== t.id
                  ? o
                  : {
                      ...o,
                      pairs: t.done
                        ? o.pairs
                        : o.pairs.map((p, i) => {
                            const projected = book.orders.find(
                              (x) => x.id === o.id,
                            )!.pairs[i];
                            return projected.original &&
                              t.keys.includes(i + "-" + t.label) &&
                              ![
                                "Confirmar hilo y talla",
                                "Revisar fecha anotada",
                                "Aclarar fecha",
                              ].includes(t.label)
                              ? projected
                              : p;
                          }),
                      done: t.done
                        ? o.done.filter((k) => !t.keys.includes(k))
                        : [...new Set([...o.done, ...t.keys])],
                    },
              ),
            })
          }
        />
        <span>
          <strong>{t.client}</strong>
          <br />
          {t.packageItems.length
            ? t.packageItems
                .map((x) => x.model + (x.size ? " T. " + x.size : ""))
                .join(" · ")
            : t.p.model + (t.p.size ? " · T. " + t.p.size : "")}{" "}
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
              if (v === "Hoy") {
                setDay(now);
                setPeriod("Día");
              }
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
        <div className={css.brief}>
          <h2>{greeting}, Macu</h2>
          <p>
            {pending.length
              ? pending.length + " tareas para hoy"
              : "Hoy no hay tareas pendientes"}{" "}
            ·{" "}
            <button
              onClick={() => {
                setDay(now);
                document.getElementById("detalle-dia")?.scrollIntoView();
              }}
            >
              Ver hoy
            </button>
          </p>
          {pending.length > 0 && (
            <p>
              Envíos a clientes · {count("Enviar al cliente")}
              <br />
              Bordados para recoger ·{" "}
              {count("Recoger de Asun") + count("Revisar recogida de Asun")}
              <br />
              Pares por recibir de Loli · {count("Recibir y revisar")}
            </p>
          )}
          <p>
            Próxima semana · {space[0]} huecos de tejido y {space[1]} de
            bordado.
          </p>
          {moved.length > 0 && (
            <details>
              <summary>
                {moved.length} trabajos desplazados · {risky.length} pedidos en
                riesgo
              </summary>
              <p>
                Los trabajos de semanas anteriores sin marcar siguen ocupando
                sitio. Marca lo ya hecho para recalcular.
              </p>
              {book.orders.map((o) =>
                o.pairs
                  .filter((p) => p.original)
                  .map((p, i) => (
                    <p key={o.id + i}>
                      {o.client} · {p.model} · Antes {pretty(p.original!)} ·
                      Nueva previsión {pretty(p.arrival || p.stitch || p.knit)}{" "}
                      {p.due && " · Solicitado " + pretty(p.due)}
                    </p>
                  )),
              )}
            </details>
          )}
        </div>
      )}
      {history && (
        <button
          disabled={busy}
          onClick={async () => {
            if (
              confirm("¿Deshacer el último cambio guardado?") &&
              (await save({ ...history, lastNumber: raw.lastNumber }))
            )
              setHistory(null);
          }}
        >
          Deshacer último cambio
        </button>
      )}
      {view === "Hoy" && (
        <>
          <nav aria-label="Vista de la agenda">
            {["Día", "Semana", "Mes"].map((v) => (
              <button
                key={v}
                aria-pressed={period === v}
                className={period === v ? css.main : ""}
                onClick={() => setPeriod(v)}
              >
                {v}
              </button>
            ))}
          </nav>
          <div className={period === "Día" ? css.single : css.layout}>
            {period === "Semana" && (
              <section aria-label="Vista semanal">
                <div className={css.row}>
                  <button
                    aria-label="Semana anterior"
                    onClick={() => setDay(add(day, -7))}
                  >
                    <ChevronLeft />
                  </button>
                  <b>
                    {pretty(week)} – {pretty(add(week, 6))}
                  </b>
                  <button
                    aria-label="Semana siguiente"
                    onClick={() => setDay(add(day, 7))}
                  >
                    <ChevronRight />
                  </button>
                </div>
                {Array.from({ length: 7 }, (_, i) => {
                  const d = add(week, i),
                    list = all.filter((t) => t.day === d && !t.done);
                  return (
                    <button
                      key={d}
                      className={css.weekday}
                      onClick={() => {
                        setDay(d);
                        setPeriod("Día");
                        requestAnimationFrame(() =>
                          document
                            .getElementById("detalle-dia")
                            ?.scrollIntoView(),
                        );
                      }}
                    >
                      <strong>
                        {d === now ? "Hoy · " : ""}
                        {pretty(d)}
                      </strong>
                      <span>
                        {[...new Set(list.map((t) => t.label))]
                          .map(
                            (l) =>
                              list.filter((t) => t.label === l).length +
                              " × " +
                              l,
                          )
                          .join(" · ") ||
                          (closed ? "Descanso" : "Sin tareas pendientes")}
                      </span>
                    </button>
                  );
                })}
              </section>
            )}
            {period === "Mes" && (
              <Calendar
                day={day}
                now={now}
                all={all}
                closed={book.closed}
                select={setDay}
              />
            )}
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
                  onClick={() => {
                    setPeriod("Mes");
                    requestAnimationFrame(() =>
                      document
                        .querySelector('[aria-label="Calendario mensual"]')
                        ?.scrollIntoView({ block: "start" }),
                    );
                  }}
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
                    {closed
                      ? "Semana de descanso."
                      : "Sin tareas para este día."}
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
                  Loli · {used[0]} de {cap(week)[0]} huecos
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
                        ...raw,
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
        </>
      )}
      {view === "Nuevo pedido" && (
        <>
          <h2>{edit ? "Cambiar pedido" : "¿Qué modelos quiere?"}</h2>
          {pairs.length > 0 && (
            <div className={css.quote} role="status">
              <strong>
                {conflicts
                  ? "No llega a tiempo. Alternativa"
                  : "Entrega estimada"}{" "}
                ·{" "}
                {pretty(
                  pairs
                    .map((p) => p.arrival)
                    .sort()
                    .at(-1)!,
                )}
              </strong>
              <div>
                {pairs.length} {pairs.length === 1 ? "par" : "pares"} ·{" "}
                {new Set(pairs.map((p) => p.ship)).size === 1
                  ? "Todo en un envío"
                  : "En varios envíos, ver detalle"}
              </div>
              {shortage ? (
                <b className={css.warn}>Falta hilo</b>
              ) : unknown && !verified ? (
                <small>Pendiente de comprobar el hilo.</small>
              ) : null}
            </div>
          )}
          <Quick
            lines={lines}
            setLines={changeLines}
            models={models}
            pairs={pairs}
            now={now}
            due={due}
          />
          <label>
            ¿Lo necesita para un día concreto? (opcional)
            <input
              type="date"
              min={now}
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
          {(!valid || error) && (
            <p>
              {error ||
                "Escribe un modelo e indica la cantidad. Máximo 120 pares."}
            </p>
          )}
          {conflicts && (
            <p className={css.warn}>
              Hay fechas que no encajan. Revisa las filas marcadas antes de
              reservar.
            </p>
          )}
          {!accepted && pairs.length > 0 && (
            <button
              className={css.main}
              disabled={conflicts}
              onClick={() => {
                setRef(String(nextNumber(raw)));
                accept(true);
                requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLInputElement>('input[list="clients"]')
                    ?.focus(),
                );
              }}
            >
              Le va bien · Añadir datos
            </button>
          )}
          {accepted && pairs.length > 0 && (
            <section>
              <h2>Confirmar pedido</h2>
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
                Número de pedido
                <input
                  value={ref}
                  placeholder={String(nextNumber(raw))}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setRef(e.target.value.toUpperCase())}
                />
              </label>
              <small>
                Propuesta de la agenda. Comprueba el número en Comandes y añade
                las letras si corresponde. No se crea ninguna factura.
              </small>
              {refError && <p className={css.warn}>{refError}</p>}
              <small>Las tallas y los colores se anotan en cada modelo.</small>
              {materials.map((m) => (
                <p
                  key={m.key}
                  className={
                    m.available === null || m.available < m.grams
                      ? css.warn
                      : css.result
                  }
                >
                  {m.key} · Necesitas {m.grams} g.{" "}
                  {m.available === null
                    ? "Sin inventario."
                    : m.available < m.grams
                      ? "Faltan " + (m.grams - m.available) + " g."
                      : "Disponibles " + m.available + " g."}
                </p>
              ))}
              {unknown && (
                <label className={css.task}>
                  <input
                    type="checkbox"
                    checked={verified}
                    onChange={() => verify(!verified)}
                  />
                  He comprobado el hilo que falta por registrar.
                </label>
              )}
              <small>
                Transporte estimado en 3 días laborables. Confirma los festivos.
                Cigrons cuenta provisionalmente como 1,5 huecos. Puedes
                cambiarlo en detalles.
              </small>
              <button
                className={css.main}
                disabled={
                  !!refError ||
                  !client.trim() ||
                  !pairs.length ||
                  conflicts ||
                  busy ||
                  shortage ||
                  (unknown && !verified)
                }
                onClick={reserve}
              >
                <Check />
                {edit ? "Guardar cambios" : "Confirmar pedido"}
              </button>
            </section>
          )}
          <button
            onClick={() => {
              reset();
              go("Hoy");
            }}
          >
            Cancelar
          </button>
        </>
      )}
      {view === "Pedidos" && (
        <>
          <h2>Pedidos de la agenda</h2>
          <label>
            Buscar por número, cliente o modelo
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <details>
            <summary>Hilo y existencias</summary>
            <p>
              Introduce los gramos disponibles más los reservados en esta
              agenda. Mantén separadas las referencias del 8 y del 12. Al
              reponer, actualiza el total acumulado.
            </p>
            <label>
              Referencia y grosor
              <input
                placeholder="100 del 12"
                value={refCode}
                onChange={(e) => setRefCode(e.target.value)}
              />
            </label>
            <label>
              Gramos totales
              <input
                type="number"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <button
              disabled={busy || !norm(refCode) || !amount || +amount < 0}
              onClick={async () => {
                if (
                  await save({
                    ...raw,
                    stock: { ...raw.stock, [norm(refCode)]: +amount },
                  })
                ) {
                  setRefCode("");
                  setAmount("");
                  verify(false);
                }
              }}
            >
              Guardar hilo
            </button>
            {Object.keys(book.stock || {}).map((k) => (
              <p key={k}>
                {k} ·{" "}
                {
                  stockCheck(book, [
                    { ...blank(), model: "hilo", yarn: k, grams: 1 },
                  ])[0].available
                }{" "}
                g libres
              </p>
            ))}
          </details>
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
                      if (
                        await save({ ...raw, orders: data.orders, closed: [] })
                      ) {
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
          {book.orders
            .filter((o) =>
              norm(
                [orderTitle(o), ...o.pairs.map((p) => p.model)].join(" "),
              ).includes(norm(search)),
            )
            .map((o) => (
              <section key={o.id}>
                <h2>
                  {orderTitle(o)} · {o.pairs.length}{" "}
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
                    {p.ship && (
                      <>
                        Enviar · {pretty(p.ship)}
                        <br />
                        Llegada estimada · {pretty(p.arrival)}
                      </>
                    )}
                    {p.due && (
                      <>
                        <br />
                        {p.stage ? "Fecha anotada" : "Para el"} {pretty(p.due)}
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
                {!o.pairs[0].stage && (
                  <button
                    onClick={() => {
                      setSheet(o);
                      requestAnimationFrame(() =>
                        document
                          .querySelector<HTMLDialogElement>("#ficha-pedido")
                          ?.showModal(),
                      );
                    }}
                  >
                    Ver hoja de pedido
                  </button>
                )}
                {!o.pairs[0].stage && !o.done.length && (
                  <button
                    onClick={() => {
                      verify(false);
                      accept(true);
                      setRef(o.reference || "");
                      setEdit(o.id);
                      setClient(o.client);
                      setDue(o.pairs[0].due);
                      setLines(
                        o.pairs.map((p) => ({
                          model: p.model,
                          size: p.size,
                          note: p.note,
                          qty: 1,
                          embroidery: p.embroidery,
                          effort: p.effort,
                          yarn: p.yarn,
                          grams: p.grams,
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
                        ...raw,
                        orders: raw.orders.filter((j) => j.id !== o.id),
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
      <dialog id="ficha-pedido" className={css.sheet}>
        {sheet && (
          <>
            <strong>LA TORTUGUETA · Hoja de pedido</strong>
            <h2>{orderTitle(sheet)}</h2>
            {sheet.pairs.map((p, i) => (
              <p key={i}>
                <b>
                  {i + 1}. {p.model} {p.size && " · Talla " + p.size}
                </b>
                <br />
                {p.note && (
                  <>
                    {p.note}
                    <br />
                  </>
                )}
                Llegada estimada · {pretty(p.arrival)}
                {p.due && p.arrival !== p.due && (
                  <>
                    <br />
                    Solicitado · {pretty(p.due)}
                  </>
                )}
              </p>
            ))}
            <small>
              Resumen del encargo. Sin validez como factura ni justificante de
              pago.
            </small>
            <div>
              <button className={css.main} onClick={() => window.print()}>
                Imprimir o guardar PDF
              </button>
              <button
                onClick={() =>
                  document
                    .querySelector<HTMLDialogElement>("#ficha-pedido")
                    ?.close()
                }
              >
                Cerrar
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
