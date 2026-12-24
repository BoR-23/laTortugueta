"use client";
import { Journey } from "./Journey";
import { Backup } from "./Backup";
import { amount as totalOrder, euros } from "./flow";
import previewCatalog from "./previewCatalog.json";
import { Workshop } from "./Workshop";
import { ReviewDate } from "./ReviewDate";
import { deliveries, groupOrders, reviseSlip } from "./plan";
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
  ClipboardList,
  Scissors,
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
const pendingLabel = (label: string) => label.replace(/^Avisada /, "Avisar a ");
const storage = "tortugueta-ensayo-v1";
type Model = { price?: number; name: string; embroidered: boolean };
export default function Agenda({
  demo,
  initial,
  version,
  models: catalog,
  salesNumbers = [],
}: {
  demo: boolean;
  initial: Book;
  version: number;
  models: Model[];
  salesNumbers?: number[];
}) {
  const models: Model[] = demo
    ? [
        ...previewCatalog,
        ...catalog.filter(
          (m) => !previewCatalog.some((c) => norm(c.name) === norm(m.name)),
        ),
      ]
    : catalog;
  const [phone, setPhone] = useState(""),
    [address, setAddress] = useState("");
  const [work, setWork] = useState<{ who: "Loli" | "Asun"; week: string }>();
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
  const [snapshot, snapshotOf] = useState("");
  const [edit, setEdit] = useState("");
  const [now, setNow] = useState(today);
  const book = forecast(raw, now);
  const [verified, verify] = useState(false);
  const [refCode, setRefCode] = useState(""),
    [amount, setAmount] = useState("");
  const [history, setHistory] = useState<Book | null>(null);

  const [restored, ready] = useState(false),
    [draftWarning, warnDraft] = useState(false);
  const [receipt, showReceipt] = useState<Order | null>(null);
  const [requestId, request] = useState("");
  const [notice, announce] = useState("");
  const [moreRisk, expand] = useState(3);
  const draftKey = storage + (demo ? "-draft" : "-session-draft");
  const dirty = !!(
    edit ||
    client ||
    phone ||
    address ||
    due ||
    ref ||
    lines.some(
      (l) =>
        l.model.trim() ||
        l.qty !== 1 ||
        l.note ||
        l.size ||
        l.due ||
        l.yarn ||
        l.grams,
    )
  );
  useEffect(() => {
    try {
      const d = JSON.parse(
        (demo ? localStorage : sessionStorage).getItem(draftKey) || "null",
      );
      if (
        d &&
        Array.isArray(d.lines) &&
        d.lines.length &&
        d.lines.every(
          (l: Line) =>
            typeof l.model === "string" &&
            Number.isInteger(l.qty) &&
            l.qty >= 0 &&
            l.qty <= 120,
        )
      ) {
        snapshotOf(d.snapshot || "");
        request(d.requestId || "");
        setClient(d.client);
        setPhone(d.phone || "");
        setAddress(d.address || "");
        setDue(d.due);
        setRef(d.ref);
        setEdit(d.edit);
        setLines(d.lines);
        accept(d.accepted);
        setView("Nuevo pedido");
        message(
          "Hemos recuperado tu borrador. Revisa las fechas antes de confirmar.",
        );
      }
    } catch {
      warnDraft(true);
    }
    ready(true);
  }, [demo, draftKey]);
  useEffect(() => {
    if (!restored) return;
    try {
      const store = demo ? localStorage : sessionStorage;
      if (dirty)
        store.setItem(
          draftKey,
          JSON.stringify({
            client,
            phone,
            address,
            due,
            ref,
            lines,
            edit,
            accepted,
            requestId,
            snapshot,
          }),
        );
      else store.removeItem(draftKey);
    } catch {
      warnDraft(true);
    }
  }, [
    restored,
    requestId,
    snapshot,
    demo,
    draftKey,
    client,
    phone,
    address,
    due,
    ref,
    lines,
    edit,
    accepted,
    dirty,
  ]);
  useEffect(() => {
    if (demo) {
      try {
        setBook(JSON.parse(localStorage.getItem(storage) || "null") || empty);
      } catch {
        message("No se pudo abrir la prueba guardada.");
      }
    }
    const requested = new URLSearchParams(location.search).get("pedido");
    if (requested) {
      setSearch(requested);
      setView("Pedidos");
    }
    const changed = (e: StorageEvent) => {
      if (demo && e.key === storage)
        message(
          "La agenda ha cambiado en otra pestaña. Recarga antes de continuar.",
        );
    };
    window.addEventListener("storage", changed);
    const timer = setInterval(() => setNow(today()), 30000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", changed);
    };
  }, [demo]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => announce(""), 4200);
    return () => clearTimeout(timer);
  }, [notice, rev]);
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
      announce("Cambio guardado");
      setBook(next);
      setRev(rev + 1);
      message("");
      return true;
    } catch {
      message(
        "No se ha guardado. Comprueba la conexión y recarga por si alguien ha hecho cambios.",
      );
      requestAnimationFrame(() =>
        document
          .getElementById("agenda-aviso")
          ?.scrollIntoView({ block: "center" }),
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
  const sameWorkshopDate = (x: Line, l: Line) =>
    norm(x.model) === norm(l.model) &&
    x.availableFrom === l.availableFrom &&
    x.due === l.due &&
    x.embroidery === l.embroidery;
  const incomplete = lines.some(
    (l) =>
      l.model.trim() &&
      !l.availableFrom &&
      !models.some((m) => norm(m.name) === norm(l.model)),
  );
  const valid =
    !incomplete &&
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
  const riskGroups = groupOrders(
    book.orders.filter((o) =>
      o.pairs.some(
        (p, i) =>
          p.original &&
          !o.done.some(
            (k) =>
              k.startsWith(i + "-") &&
              [
                "Confirmar salida de Loli",
                "Recibir y revisar",
                "Revisar recogida de Asun",
                "Recoger de Asun",
                "Enviar al cliente",
                "Comprobar llegada",
              ].some(
                (l) =>
                  k === i + "-" + l &&
                  ((l !== "Confirmar salida de Loli" &&
                    l !== "Recibir y revisar") ||
                    !p.stitch),
              ),
          ),
      ),
    ),
  );
  const nearest = (g: Order[]) =>
    g.flatMap((o) => o.pairs.map((p) => p.due || "9999")).sort()[0];
  riskGroups.sort((a, b) => nearest(a).localeCompare(nearest(b)));
  const grouped = groupOrders(book.orders).filter((g) =>
    g.some((o) =>
      norm([orderTitle(o), ...o.pairs.map((p) => p.model)].join(" ")).includes(
        norm(search),
      ),
    ),
  );
  const todayGroups = [...new Set(pending.map((t) => t.label))].map(
    (label) => ({ label, n: pending.filter((t) => t.label === label).length }),
  );
  const slipDate = (o: Order, p: Pair) => (
    <ReviewDate
      busy={busy}
      pair={p}
      apply={async (d, n) => {
        const ok = await save(reviseSlip(raw, o.id, d, n));
        if (ok)
          announce(orderTitle(o) + " · Fecha guardada para el " + pretty(d));
        return ok;
      }}
    />
  );
  function missingSize(o: Order) {
    return o.pairs.some(
      (p, i) =>
        !p.stage &&
        !p.size.trim() &&
        !o.done.includes(i + "-Enviar al cliente"),
    );
  }
  function visit(o: Order) {
    setSearch(o.reference || o.client);
    go("Pedidos");
    requestAnimationFrame(() =>
      document
        .getElementById("order-" + o.id)
        ?.scrollIntoView({ block: "start" }),
    );
  }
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
    request("");
    snapshotOf("");
    setRef("");
    accept(false);
    verify(false);
    setClient("");
    setPhone("");
    setAddress("");
    setDue("");
    setEdit("");
    setLines([blank()]);
  }
  function go(v: string) {
    announce("");
    showReceipt(null);
    setView(v);
    message("");

    window.scrollTo(0, 0);
  }
  function open(d: string) {
    setPeriod("Día");
    setDay(d);
    go("Hoy");
  }
  const suggested = Math.max(
    nextNumber(raw),
    ...salesNumbers.map((n) => n + 1),
  );
  const stale =
    (edit &&
      snapshot !== JSON.stringify(raw.orders.find((o) => o.id === edit))) ||
    (requestId &&
      snapshot !==
        JSON.stringify(raw.inquiries?.find((q) => q.id === requestId)));
  const reference = ref.trim().toUpperCase() || String(suggested);
  const duplicate = raw.orders.some(
    (o) =>
      o.id !== edit &&
      parseInt(
        o.reference ||
          (o.pairs[0]?.stage ? o.client.replace(/^Pedido /, "") : ""),
        10,
      ) === parseInt(reference, 10),
  );
  const refError = stale
    ? "La ficha original ha cambiado. Descarta este borrador y abre la ficha actual."
    : salesNumbers.includes(parseInt(reference, 10))
      ? "Este número ya figura en Ventas. Elige otro."
      : requestId && !raw.inquiries?.some((q) => q.id === requestId)
        ? "Esta consulta ya se cerró. Revisa los pedidos antes de continuar."
        : edit && !raw.orders.some((o) => o.id === edit && !o.done.length)
          ? "Este pedido ha cambiado. Revisa la ficha antes de continuar."
          : !/^\d{4,7}(?: [A-Z]{1,3})?$/.test(reference)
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
    const previous = raw.orders.find((o) => o.id === edit);
    if (edit && (!previous || previous.done.length || previous.paidOn)) {
      message(
        "Este pedido ya ha cambiado. Revisa la ficha antes de continuar.",
      );
      return;
    }
    const order: Order = {
      ...previous,
      created: previous?.created || now,
      phone: phone.trim(),
      address: address.trim(),
      materialConfirmed: true,
      id: edit || crypto.randomUUID(),
      client: client.trim(),
      reference,
      pairs: pairs.map((p) => ({
        ...p,
        price:
          / M/.test(reference) !== / M/.test(previous?.reference || "")
            ? undefined
            : (p.price ??
              (/ M/.test(reference)
                ? undefined
                : models.find((m) => norm(m.name) === norm(p.model))?.price)),
        due: p.due || p.arrival,
      })),
      done: [],
    };
    if (
      await save({
        ...raw,
        inquiries: raw.inquiries?.filter((q) => q.id !== requestId),
        lastNumber: Math.max(raw.lastNumber || 0, parseInt(reference, 10)),
        orders: [order, ...raw.orders.filter((o) => o.id !== edit)],
      })
    ) {
      reset();
      open(now);
      showReceipt(order);
    }
  }
  async function undo() {
    if (
      history &&
      confirm("¿Deshacer el último cambio guardado?") &&
      (await save({
        ...history,
        lastNumber: Math.max(raw.lastNumber || 0, history.lastNumber || 0),
      }))
    ) {
      setHistory(null);
      showReceipt(null);
      announce("");
      message("Cambio deshecho.");
      requestAnimationFrame(() =>
        document
          .getElementById("agenda-aviso")
          ?.scrollIntoView({ block: "center" }),
      );
    }
  }
  async function saveInquiry() {
    if (stale) {
      message("La consulta ha cambiado. Vuelve a abrirla desde Hoy.");
      return;
    }
    if (!client.trim() || busy || edit) return;
    const q = {
      id: requestId || crypto.randomUUID(),
      client: client.trim(),
      lines: lines.filter((l) => l.model.trim()),
      due,
      created: now,
    };
    if (
      await save({
        ...raw,
        inquiries: [q, ...(raw.inquiries || []).filter((x) => x.id !== q.id)],
      })
    ) {
      reset();
      open(now);
      message(
        "Consulta guardada para " +
          q.client +
          ". Sin fecha prometida ni reserva.",
      );
    }
  }
  function renderTask(t: (typeof all)[number]) {
    return (
      <div key={t.id + t.key} className={css.todo}>
        <div className={css.task}>
          <span>
            <strong>{t.client}</strong>
            <br />
            {t.packageItems.length
              ? t.packageItems
                  .map((x) => x.model + (x.size ? " T. " + x.size : ""))
                  .join(" · ")
              : t.p.model + (t.p.size ? " · T. " + t.p.size : "")}{" "}
            {t.p.note && "· " + t.p.note}
            {!t.p.stage &&
              !t.p.size.trim() &&
              t.label === "Confirmar hilo y talla" && (
                <b> · Falta pedir la talla</b>
              )}
            {t.p.due && t.p.due !== t.day && (
              <small>
                {t.p.stage ? "Fecha anotada" : "Para el"} {pretty(t.p.due)}
              </small>
            )}
            <small>
              {pretty(t.day)} · {t.done ? t.label : pendingLabel(t.label)}
            </small>
          </span>
        </div>
        {!t.p.stage ? (
          <button
            onClick={() => visit(book.orders.find((o) => o.id === t.id)!)}
          >
            Ver pedido
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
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
                                  "Revisar pedido",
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
          >
            {t.done
              ? "Volver a pendientes"
              : t.label === "Revisar pedido"
                ? "Ya lo revisé"
                : "Marcar como hecho"}
          </button>
        )}

        {t.p.stage &&
          !t.done &&
          slipDate(
            book.orders.find((o) => o.id === t.id)!,
            t.p,
          )}
      </div>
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
        <p className={css.notice} data-demo="">
          Prueba en este navegador · Usa nombres ficticios.
        </p>
      )}
      <nav className={css.dock} aria-label="Secciones">
        {["Hoy", "Nuevo pedido", "Taller", "Pedidos"].map((v) => (
          <button
            key={v}
            aria-current={
              v === view && (v !== "Hoy" || (day === now && period === "Día"))
                ? "page"
                : undefined
            }
            className={
              v === view && (v !== "Hoy" || (day === now && period === "Día"))
                ? css.main
                : ""
            }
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
            ) : v === "Taller" ? (
              <Scissors />
            ) : (
              <ClipboardList />
            )}
            <span>{v}</span>
          </button>
        ))}
      </nav>
      {dirty && view !== "Nuevo pedido" && (
        <button className={css.main} onClick={() => go("Nuevo pedido")}>
          Continuar pedido pendiente
        </button>
      )}
      {draftWarning && (
        <p className={css.warn}>
          No se pudo guardar el borrador en este navegador. No cierres la
          página.
        </p>
      )}
      {receipt && (
        <section role="status" className={css.result}>
          <h2>Pedido {receipt.reference} guardado</h2>
          <b>{receipt.client}</b>
          {deliveries(receipt.pairs).map((g) => (
            <p key={g.day}>{g.text}</p>
          ))}
          {receipt.pairs.some((p) => !p.size.trim()) && (
            <p>Falta pedir la talla antes de avisar a Loli.</p>
          )}
          <button className={css.main} onClick={() => visit(receipt)}>
            Ver pedido
          </button>
          <button onClick={() => showReceipt(null)}>Volver a hoy</button>
        </section>
      )}
      {msg && (
        <p id="agenda-aviso" role="status" className={css.notice}>
          {msg}
        </p>
      )}
      {view === "Hoy" &&
        period === "Día" &&
        day === now &&
        !receipt &&
        book.orders.some(missingSize) && (
          <details className={css.result}>
            <summary>
              Falta pedir la talla · {book.orders.filter(missingSize).length}{" "}
              {book.orders.filter(missingSize).length === 1
                ? "pedido"
                : "pedidos"}
            </summary>
            {book.orders.filter(missingSize).map((o) => (
              <div key={o.id}>
                {orderTitle(o)}{" "}
                <button onClick={() => visit(o)}>Anotar talla</button>
              </div>
            ))}
          </details>
        )}
      {view === "Hoy" &&
        period === "Día" &&
        day === now &&
        !!raw.inquiries?.length && (
          <details className={css.result}>
            <summary>Consultar con el taller · {raw.inquiries.length}</summary>
            {raw.inquiries.map((q) => (
              <div key={q.id}>
                <b>{q.client}</b> ·{" "}
                {q.lines.map((l) => l.qty + " × " + l.model).join(", ")}
                {q.due ? " · Solicita " + pretty(q.due) : ""}
                <button
                  onClick={() => {
                    if (
                      dirty &&
                      !confirm("¿Descartar el borrador y abrir esta consulta?")
                    )
                      return;
                    reset();
                    request(q.id);
                    snapshotOf(JSON.stringify(q));
                    setLines(q.lines);
                    setClient(q.client);
                    setDue(q.due);
                    go("Nuevo pedido");
                  }}
                >
                  Abrir consulta
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (confirm("¿Cerrar esta consulta sin reservar?"))
                      save({
                        ...raw,
                        inquiries: raw.inquiries?.filter((x) => x.id !== q.id),
                      });
                  }}
                >
                  Cerrar consulta
                </button>
              </div>
            ))}
          </details>
        )}
      {view === "Hoy" && day === now && period === "Día" && !receipt && (
        <div className={css.brief}>
          <h2>{greeting}, Macu</h2>
          {!pending.length ? (
            <p>Hoy no hay tareas pendientes.</p>
          ) : (
            todayGroups.map((g) => (
              <p key={g.label}>
                <strong>
                  {g.label === "Revisar pedido"
                    ? "Hoy hay " +
                      g.n +
                      (g.n === 1 ? " duda que resolver" : " dudas que resolver")
                    : pendingLabel(g.label) + " · " + g.n}
                </strong>
              </p>
            ))
          )}
          {late.length > 0 && (
            <button
              onClick={() => {
                document.getElementById("atrasos")?.setAttribute("open", "");
                document.getElementById("atrasos")?.scrollIntoView();
              }}
            >
              Ver pendientes anteriores ({late.length})
            </button>
          )}
          <small>
            {space.every((n) => n === 0)
              ? "Sin huecos la próxima semana"
              : "Próxima semana · " +
                Math.floor(space[0]) +
                " huecos para tejer y " +
                Math.floor(space[1]) +
                " para bordar"}
          </small>
          {riskGroups.length > 0 && (
            <details>
              <summary>
                Revisar retrasos de {riskGroups.length}{" "}
                {riskGroups.length === 1 ? "pedido" : "pedidos"}
              </summary>
              <small>
                Primero los plazos más cercanos. Comprueba qué se ha terminado.
              </small>
              {riskGroups.slice(0, moreRisk).map((g) => (
                <div key={g[0].id} className={css.todo}>
                  <strong>{orderTitle(g[0])}</strong>
                  {nearest(g) !== "9999" && (
                    <div>Para el {pretty(nearest(g))}</div>
                  )}
                  {g.map((o) => {
                    const task = tasks(o).find(
                      (t) =>
                        !t.done &&
                        t.p.original &&
                        [
                          "Confirmar salida de Loli",
                          "Revisar recogida de Asun",
                          "Recoger de Asun",
                          "Enviar al cliente",
                        ].includes(t.label),
                    );
                    return task ? renderTask(task) : null;
                  })}
                  <button onClick={() => visit(g[0])}>Ver pedido</button>
                </div>
              ))}
              {moreRisk < riskGroups.length && (
                <button onClick={() => expand(moreRisk + 3)}>
                  Ver otros tres
                </button>
              )}
            </details>
          )}
        </div>
      )}
      {view === "Hoy" && (day !== now || period !== "Día") && (
        <button onClick={() => open(now)}>Volver a hoy</button>
      )}
      {history && (
        <div className={notice ? css.undo : undefined} role="status">
          {notice}
          <button disabled={busy} onClick={undo}>
            Deshacer último cambio
          </button>
          {notice && (
            <button aria-label="Ocultar aviso" onClick={() => announce("")}>
              ×
            </button>
          )}
        </div>
      )}
      {view === "Hoy" && (
        <>
          <nav id="periodos" aria-label="Vista de la agenda">
            {["Día", "Semana", "Mes"].map((v) => (
              <button
                key={v}
                aria-pressed={period === v}
                className={period === v ? css.main : ""}
                onClick={() => {
                  setPeriod(v);
                  if (window.innerWidth <= 680)
                    requestAnimationFrame(() =>
                      document.getElementById("periodos")?.scrollIntoView(),
                    );
                }}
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
                          document.getElementById("periodos")?.scrollIntoView(),
                        );
                      }}
                    >
                      <strong>
                        {d === now ? "Hoy · " : ""}
                        {pretty(d)}
                      </strong>
                      <span>
                        {list.length > 0 ? (
                          <>
                            {list.length > 1 && <b>{list.length} tareas</b>}
                            {[...new Set(list.map((t) => t.label))].map((l) => (
                              <span key={l}>
                                {list.filter((t) => t.label === l).length} ×{" "}
                                {pendingLabel(l)}
                              </span>
                            ))}
                          </>
                        ) : closed ? (
                          "Descanso"
                        ) : (
                          "Sin tareas pendientes"
                        )}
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
                {period === "Mes" && (
                  <button
                    className={css.backMonth}
                    onClick={() =>
                      document.getElementById("periodos")?.scrollIntoView()
                    }
                  >
                    Volver al mes
                  </button>
                )}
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
                {daily.length ? (
                  <>
                    {!daily.some((t) => !t.done) && <p>Todo hecho por hoy.</p>}
                    {[
                      ...new Set(
                        daily.filter((t) => !t.done).map((t) => t.label),
                      ),
                    ].map((label) => {
                      const group = daily.filter(
                        (t) => !t.done && t.label === label,
                      );
                      return (
                        <div key={label}>
                          <h3>
                            {pendingLabel(label)} · {group.length}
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
                {daily.some((t) => t.done) && (
                  <details>
                    <summary>
                      Hechas · {daily.filter((t) => t.done).length}
                    </summary>
                    {daily.filter((t) => t.done).map(renderTask)}
                  </details>
                )}
                {late.length > 0 && (
                  <details id="atrasos">
                    <summary>
                      {late.length === 1
                        ? "Queda una tarea anterior sin marcar"
                        : "Quedan " +
                          late.length +
                          " tareas anteriores sin marcar"}
                    </summary>
                    {[...new Set(late.map((t) => t.day))].map((d) => {
                      const items = late.filter((t) => t.day === d);
                      return (
                        <details key={d}>
                          <summary>
                            {pretty(d)} · {items.length}{" "}
                            {items.length === 1 ? "pendiente" : "pendientes"}
                          </summary>
                          {groupOrders(
                            book.orders.filter((o) =>
                              items.some((t) => t.id === o.id),
                            ),
                          ).map((g) => (
                            <details key={g[0].id}>
                              <summary>{orderTitle(g[0])}</summary>
                              {items
                                .filter((t) => g.some((o) => o.id === t.id))
                                .map(renderTask)}
                            </details>
                          ))}
                        </details>
                      );
                    })}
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
                <h2>Semana del {pretty(week)}</h2>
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
                            {who} · {used[i].toLocaleString("es-ES")}/{limit}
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
                                  : left.toLocaleString("es-ES") + " huecos"}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
                {!closed &&
                (used.some((n) => n > 0) ||
                  book.orders.some((o) =>
                    tasks(o).some((t) => monday(t.day) === week),
                  )) ? (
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
          <label>
            ¿Lo necesita para un día concreto? (opcional)
            <input
              type="date"
              min={now}
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
          <Quick
            lines={lines}
            setLines={changeLines}
            models={models}
            pairs={pairs}
            now={now}
            due={due}
          />
          {pairs.length > 0 && (
            <div className={css.quote} role="status">
              <b>
                {conflicts
                  ? "No llega todo a tiempo. Fechas posibles"
                  : "Entrega estimada"}
              </b>
              {deliveries(pairs).map((g) => (
                <div key={g.day}>
                  <strong>{g.text}</strong>
                  {!!g.late.length && (
                    <span className={css.warn}>
                      Fuera de plazo ·{" "}
                      {[...new Set(g.late.map((p) => p.model))].join(", ")}
                    </span>
                  )}
                </div>
              ))}
              <div>
                {pairs.length} {pairs.length === 1 ? "par" : "pares"} ·{" "}
                {deliveries(pairs).length === 1
                  ? "Todo en un envío"
                  : deliveries(pairs).length + " envíos"}
              </div>
              {shortage ? (
                <b className={css.warn}>Falta hilo</b>
              ) : unknown && !verified ? (
                <small>Pendiente de comprobar el hilo.</small>
              ) : null}
              <details>
                <summary>Ver qué enviar y cuándo</summary>
                {deliveries(pairs).map((g) => (
                  <p key={g.day}>
                    Enviar {pretty(g.items[0].ship)} ·{" "}
                    {g.items.map((p) => p.model).join(", ")}
                  </p>
                ))}
              </details>
            </div>
          )}
          {(!valid || error) && (
            <p>
              {incomplete
                ? "Elige un modelo de la lista o consulta el plazo con el taller."
                : error ||
                  "Escribe un modelo e indica la cantidad. Máximo 120 pares."}
            </p>
          )}
          {lines.map(
            (l, i) =>
              l.model.trim() &&
              lines.findIndex((x) => sameWorkshopDate(x, l)) === i &&
              !models.some((m) => norm(m.name) === norm(l.model)) && (
                <section key={i} className={css.result}>
                  <b>
                    {lines
                      .filter((x) => sameWorkshopDate(x, l))
                      .reduce((sum, x) => sum + x.qty, 0)}{" "}
                    × {l.model}
                  </b>
                  <details open={!!l.availableFrom || undefined}>
                    <summary>El taller ha confirmado el plazo</summary>
                    <label>
                      ¿Desde qué día se puede enviar este modelo?
                      <input
                        type="date"
                        min={now}
                        value={l.availableFrom || ""}
                        onChange={(e) =>
                          changeLines(
                            lines.map((x) =>
                              sameWorkshopDate(x, l)
                                ? { ...x, availableFrom: e.target.value }
                                : x,
                            ),
                          )
                        }
                      />
                    </label>
                    <label className={css.task}>
                      <input
                        type="checkbox"
                        checked={l.embroidery}
                        onChange={(e) =>
                          changeLines(
                            lines.map((x) =>
                              sameWorkshopDate(x, l)
                                ? { ...x, embroidery: e.target.checked }
                                : x,
                            ),
                          )
                        }
                      />
                      Necesita bordado de Asun
                    </label>
                    <small>
                      Buscamos un jueves con tiempo para prepararlo. La llegada
                      incluye el transporte.
                    </small>
                  </details>
                </section>
              ),
          )}
          {incomplete && !edit && (
            <section>
              <h2>¿Es un modelo especial?</h2>
              <p>
                Guarda la consulta sin prometer fecha. La verás en la agenda
                hasta que la resuelvas.
              </p>
              <label>
                Cliente de la consulta
                <input
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                />
              </label>
              <button
                className={css.main}
                disabled={
                  busy ||
                  !client.trim() ||
                  activeLines.some((l) => l.model.trim() && !l.qty)
                }
                onClick={saveInquiry}
              >
                Guardar consulta sin fecha
              </button>
            </section>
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
                setRef(String(suggested));
                accept(true);
                requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLInputElement>('input[list="clients"]')
                    ?.focus({ preventScroll: true }),
                );
                requestAnimationFrame(() =>
                  document
                    .getElementById("confirmar-titulo")
                    ?.scrollIntoView({ block: "start" }),
                );
              }}
            >
              Le va bien · Añadir datos
            </button>
          )}
          {accepted && pairs.length > 0 && (
            <section>
              <h2 id="confirmar-titulo">Confirmar pedido</h2>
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
              <details open={phone || address ? true : undefined}>
                <summary>Teléfono y entrega (opcional)</summary>
                {book.orders
                  .filter(
                    (o) =>
                      norm(client) &&
                      norm(o.client) === norm(client) &&
                      (o.phone || o.address),
                  )
                  .slice(0, 1)
                  .map((o) => (
                    <button
                      type="button"
                      key={o.id}
                      onClick={() => {
                        setPhone(o.phone || "");
                        setAddress(o.address || "");
                      }}
                    >
                      Usar datos del pedido {o.reference} · {o.address}
                    </button>
                  ))}
                <label>
                  Teléfono
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </label>
                <label>
                  Dirección o recogida en mano
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </label>
              </details>
              <label>
                Número de pedido
                <input
                  value={ref}
                  placeholder={String(suggested)}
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
                Transporte estimado en 3 días laborables. Comprueba los
                festivos.
              </small>
              <div className={css.result}>
                <b>
                  {client.trim() || "Falta el nombre del cliente"} · {reference}
                </b>
                {deliveries(pairs).map((g) => (
                  <div key={g.day}>
                    <strong>{g.text}</strong>
                    {[...new Set(g.items.map((p) => p.line))].map((k) => {
                      const row = g.items.filter((p) => p.line === k);
                      return (
                        <div key={k}>
                          {row.length} × {row[0].model} ·{" "}
                          {row[0].size ? "Talla " + row[0].size : "Sin talla"}{" "}
                          {row[0].note}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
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
              if (
                dirty &&
                !confirm(
                  "¿Descartar este borrador? Los pedidos confirmados seguirán guardados.",
                )
              )
                return;
              reset();
              go("Hoy");
            }}
          >
            Descartar borrador
          </button>
        </>
      )}
      {view === "Taller" && (
        <Workshop
          start={work}
          markBatch={async (items) => {
            if (
              await save({
                ...raw,
                orders: raw.orders.map((o) => {
                  const keys = items
                    .filter((x) => x.id === o.id)
                    .flatMap((x) => x.keys);
                  return keys.length
                    ? { ...o, done: [...new Set([...o.done, ...keys])] }
                    : o;
                }),
              })
            )
              announce("Avisos guardados");
          }}
          book={book}
          busy={busy}
          visit={visit}
          toggle={async (id, keys, sent) => {
            if (
              await save({
                ...raw,
                orders: raw.orders.map((o) =>
                  o.id !== id
                    ? o
                    : {
                        ...o,
                        done: sent
                          ? o.done.filter((k) => !keys.includes(k))
                          : [...new Set([...o.done, ...keys])],
                      },
                ),
              })
            )
              announce(
                sent ? "Vuelve a estar pendiente" : "Anotado como pedido",
              );
          }}
        />
      )}
      {view === "Pedidos" && (
        <>
          <h2>Pedidos de la agenda</h2>
          <Backup
            busy={busy}
            book={raw}
            restore={(next) =>
              save({
                ...next,
                lastNumber: Math.max(next.lastNumber || 0, raw.lastNumber || 0),
              })
            }
          />
          {book.orders.some((o) => !o.pairs[0].stage) && (
            <details>
              <summary>
                Ventas del taller ·{" "}
                {
                  book.orders.filter((o) => !o.pairs[0].stage && !o.paidOn)
                    .length
                }{" "}
                sin cobrar
              </summary>
              {book.orders
                .filter((o) => !o.pairs[0].stage)
                .map((o) => (
                  <div key={o.id}>
                    <button onClick={() => visit(o)}>
                      {orderTitle(o)} · {o.paidOn ? "Cobrado" : "Por cobrar"} ·{" "}
                      {totalOrder(o) === null
                        ? "Falta importe"
                        : euros(totalOrder(o)!)}
                    </button>
                  </div>
                ))}
            </details>
          )}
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
          {!!book.orders.length && !grouped.length && (
            <p>No hay pedidos con ese nombre, número o modelo.</p>
          )}
          {search && <button onClick={() => setSearch("")}>Ver todos</button>}
          {grouped.map((members) => {
            const o = members[0],
              imported = !!o.pairs[0].stage,
              ids = members.map((x) => x.id);
            return (
              <section id={"order-" + o.id} key={o.id}>
                <h2>
                  {orderTitle(o)} ·{" "}
                  {imported
                    ? members.length +
                      (members.length === 1
                        ? " apunte de taller"
                        : " apuntes de taller")
                    : o.pairs.length +
                      (o.pairs.length === 1 ? " par" : " pares")}
                </h2>
                {missingSize(o) && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      if (
                        !Array.from(fd.values()).some((v) => String(v).trim())
                      ) {
                        announce("Escribe al menos una talla.");
                        message("Escribe al menos una talla.");
                        return;
                      }
                      const entries = raw.orders.map((x) =>
                        x.id !== o.id
                          ? x
                          : {
                              ...x,
                              pairs: x.pairs.map((p, i) => ({
                                ...p,
                                size:
                                  String(fd.get("t" + i) || "").trim() ||
                                  p.size,
                              })),
                            },
                      );
                      if (await save({ ...raw, orders: entries }))
                        announce("Tallas guardadas");
                    }}
                  >
                    <b>Falta pedir la talla</b>
                    {o.pairs.filter((p) => !p.size.trim()).length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          const fields = Array.from(
                            e.currentTarget.form!.querySelectorAll("input"),
                          );
                          if (!fields[0].value.trim()) {
                            fields[0].focus();
                            fields[0].setCustomValidity(
                              "Escribe primero una talla.",
                            );
                            fields[0].reportValidity();
                            fields[0].oninput = () =>
                              fields[0].setCustomValidity("");
                            return;
                          }
                          fields.forEach((x) => {
                            if (!x.value.trim()) x.value = fields[0].value;
                          });
                        }}
                      >
                        Copiar la primera talla a las vacías
                      </button>
                    )}
                    {o.pairs.map(
                      (p, i) =>
                        !p.size.trim() && (
                          <label key={i}>
                            {p.model} · Par {i + 1}
                            <input
                              name={"t" + i}
                              placeholder="Talla o medida"
                            />
                          </label>
                        ),
                    )}
                    <button disabled={busy} type="submit">
                      Guardar tallas
                    </button>
                  </form>
                )}
                {!imported && (
                  <Journey
                    order={o}
                    now={now}
                    busy={busy}
                    save={(next) =>
                      save({
                        ...raw,
                        orders: raw.orders.map((x) =>
                          x.id === o.id ? next : x,
                        ),
                      })
                    }
                    workshop={(who, week) => {
                      setWork({ who, week });
                      go("Taller");
                    }}
                  />
                )}
                {imported && (
                  <small>
                    Solo trabajos de las listas del taller. Puede haber más
                    artículos en el encargo original.
                  </small>
                )}
                <details open={imported || undefined}>
                  <summary>Fechas de cada par</summary>
                  {members.map((member) =>
                    member.pairs.map((p, i) => (
                      <div className={css.todo} key={member.id + ":" + i}>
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
                              {p.stage ? "Fecha anotada" : "Para el"}{" "}
                              {pretty(p.due)}
                            </>
                          )}
                        </p>
                        {imported && slipDate(member, p)}
                      </div>
                    )),
                  )}
                </details>
                <button
                  onClick={() =>
                    open(
                      members
                        .flatMap(tasks)
                        .filter((t) => !t.done)
                        .map((t) => t.day)
                        .sort()[0] ||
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
                {!o.pairs[0].stage && !o.done.length && !o.paidOn && (
                  <button
                    onClick={() => {
                      if (
                        dirty &&
                        !confirm(
                          "¿Descartar el borrador anterior y editar este pedido?",
                        )
                      )
                        return;
                      verify(false);
                      accept(true);
                      request("");
                      setRef(o.reference || "");
                      setEdit(o.id);
                      snapshotOf(
                        JSON.stringify(raw.orders.find((x) => x.id === o.id)),
                      );
                      setClient(o.client);
                      setPhone(o.phone || "");
                      setAddress(o.address || "");
                      setDue(o.pairs[0].due);
                      setLines(
                        o.pairs.map((p) => ({
                          model: p.model,
                          price: p.price,
                          availableFrom: p.availableFrom,
                          size: p.size,
                          note: p.note,
                          qty: 1,
                          embroidery: p.embroidery,
                          effort: p.effort,
                          stitchEffort: p.stitchEffort,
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
                {(imported || (!o.done.length && !o.paidOn)) && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          imported
                            ? "¿Retirar " +
                                (members.length === 1
                                  ? "el apunte"
                                  : "los " + members.length + " apuntes") +
                                " del " +
                                o.client.toLowerCase() +
                                " de la agenda? Comandes y Visual Factu seguirán igual."
                            : "¿Cancelar " +
                                orderTitle(o) +
                                " y liberar todos sus huecos?",
                        )
                      ) {
                        if (edit === o.id) reset();
                        save({
                          ...raw,
                          orders: raw.orders.filter((j) => !ids.includes(j.id)),
                        });
                      }
                    }}
                  >
                    {imported
                      ? "Retirar grupo de la agenda"
                      : "Cancelar pedido"}
                  </button>
                )}
              </section>
            );
          })}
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
