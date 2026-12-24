import { ChevronLeft, ChevronRight } from "lucide-react";
import { add, date, monday, pretty, tasks } from "./plan";
import css from "./agenda.module.css";

type Task = ReturnType<typeof tasks>[number];
export function monthStart(day: string, offset = 0) {
  const d = date(day.slice(0, 7) + "-01");
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 10);
}
export function monthCells(day: string) {
  const first = monthStart(day),
    start = monday(first),
    end = add(monday(add(monthStart(day, 1), -1)), 7);
  return Array.from(
    { length: (+date(end) - +date(start)) / 86400000 },
    (_, i) => add(start, i),
  );
}
export function Calendar({
  day,
  now,
  all,
  closed,
  select,
}: {
  day: string;
  now: string;
  all: Task[];
  closed: string[];
  select: (d: string) => void;
}) {
  const month = day.slice(0, 7);
  const label = date(day).toLocaleDateString("es-ES", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const byDay = new Map<string, Task[]>();
  for (const task of all) {
    if (!byDay.has(task.day)) byDay.set(task.day, []);
    byDay.get(task.day)!.push(task);
  }
  function choose(d: string) {
    select(d);
    if (window.matchMedia("(max-width: 760px)").matches)
      requestAnimationFrame(() =>
        document
          .getElementById("detalle-dia")
          ?.scrollIntoView({ block: "start" }),
      );
  }
  return (
    <section className={css.calendar} aria-label="Calendario mensual">
      <div className={css.row}>
        <button
          aria-label="Mes anterior"
          onClick={() => select(monthStart(day, -1))}
        >
          <ChevronLeft />
        </button>
        <h2 aria-live="polite">{label.replace(" de ", " ")}</h2>
        <button
          aria-label="Mes siguiente"
          onClick={() => select(monthStart(day, 1))}
        >
          <ChevronRight />
        </button>
      </div>
      <div className={css.days}>
        {["L", "M", "X", "J", "V", "S", "D"].map((d) => (
          <b key={d}>{d}</b>
        ))}
        {monthCells(day).map((d) => {
          if (!d.startsWith(month)) return <span key={d} />;
          const list = byDay.get(d) || [],
            pending = list.filter((t) => !t.done);
          const rest = closed.includes(monday(d));
          const dispatch = pending.filter(
            (t) => t.label === "Enviar al cliente",
          ).length;
          const urgent =
            pending.some(
              (t) =>
                t.label === "Revisar pedido" ||
                t.label === "Enviar al cliente" ||
                t.label === "Revisar fecha anotada",
            ) ||
            (d < now && pending.length > 0);
          const state = rest
            ? "Descanso"
            : dispatch
              ? "Envíos al cliente"
              : urgent
                ? "Revisar"
                : pending.length
                  ? "Pendiente"
                  : list.length
                    ? "Hecho"
                    : "Libre";
          return (
            <button
              key={d}
              data-state={state}
              aria-current={d === now ? "date" : undefined}
              aria-pressed={day === d}
              aria-label={
                pretty(d) +
                " · " +
                state +
                " · " +
                pending.length +
                " pendientes"
              }
              onClick={() => choose(d)}
            >
              <strong>{date(d).getUTCDate()}</strong>
              <span>
                {rest
                  ? "—"
                  : pending.length
                    ? dispatch
                      ? "✉" + dispatch
                      : (urgent ? "! " : "") + pending.length
                    : list.length
                      ? "✓"
                      : " "}
              </span>
            </button>
          );
        })}
      </div>
      <div className={css.legend}>
        <span>N.º pendientes</span>
        <span>! Revisar</span>
        <span>✉ Envíos</span>
        <span>✓ Hecho</span>
        <span>— Descanso</span>
      </div>
      <div className={css.row}>
        <button onClick={() => choose(now)}>Hoy</button>
        <input
          type="date"
          aria-label="Ir a fecha"
          value={day}
          onChange={(e) => e.target.value && select(e.target.value)}
        />
      </div>
    </section>
  );
}
