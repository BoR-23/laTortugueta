export type Line = {
  model: string;
  size: string;
  qty: number;
  embroidery: boolean;
  due: string;
  note: string;
};
export type Pair = Line & {
  stage?: "Loli" | "Asun";
  review?: string;
  knit: string;
  stitch: string;
  ship: string;
  arrival: string;
};
export type Order = {
  id: string;
  client: string;
  pairs: Pair[];
  done: string[];
};
export type Book = { orders: Order[]; closed: string[] };
export const empty: Book = { orders: [], closed: [] };
export const date = (s: string) => new Date(s + "T12:00:00Z");
export const add = (s: string, days: number) =>
  new Date(+date(s) + days * 86400000).toISOString().slice(0, 10);
export const monday = (s: string) => add(s, -((date(s).getUTCDay() + 6) % 7));
export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
export const pretty = (s: string) =>
  date(s).toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
export const cap = (week: string) =>
  [3, 4].includes(date(add(week, 3)).getUTCMonth() + 1) ? [8, 1] : [12, 3];
export function load(book: Book, week: string) {
  const used = [0, 0];
  for (const o of book.orders)
    for (const p of o.pairs) {
      if (p.knit === week) used[0]++;
      if (p.stitch === week) used[1]++;
    }
  return used;
}
// Monday handoff, following Monday for embroidery, dispatch on Thursday.
// Keep three business days for transport. A closure blocks the full week.
export function plan(book: Book, lines: Line[], common: string, now: string) {
  const first = add(
    monday(now),
    date(now).getUTCDay() === 0 || date(now).getUTCDay() > 4 ? 14 : 7,
  );
  const weeks = Array.from({ length: 104 }, (_, i) => add(first, i * 7));
  const slots = weeks.map((w) =>
    cap(w).map((n, j) => (book.closed.includes(w) ? 0 : n - load(book, w)[j])),
  );
  const pairs: Pair[] = [];
  const work = lines.flatMap((l) =>
    Array.from({ length: l.qty }, () => ({
      ...l,
      qty: 1,
      due: l.due || common,
    })),
  );
  work.sort(
    (a, b) =>
      (a.due || "9999").localeCompare(b.due || "9999") ||
      Number(b.embroidery) - Number(a.embroidery),
  );
  for (const l of work) {
    let best: Pair | undefined,
      score = Infinity,
      ki = -1,
      si = -1;
    for (let i = 0; i < weeks.length; i++) {
      if (slots[i][0] <= 0 || book.closed.includes(add(weeks[i], -7))) continue;
      let j = i;
      if (l.embroidery) {
        j++;
        while (j < weeks.length && slots[j][1] <= 0) j++;
      }
      if (j >= weeks.length) break;
      if (book.closed.includes(add(weeks[j], 7))) continue;
      const ship = add(weeks[j], 3),
        arrival = add(ship, 5);
      const late = l.due && arrival > l.due;
      // Prefer a quiet week in the final month before the deadline.
      const spare = l.due ? (+date(l.due) - +date(arrival)) / 86400000 : 0;
      const weight = late
        ? 100000 + j * 100
        : !l.due
          ? j * 100
          : Math.max(0, spare - 28) * 10 + spare / 7;
      const value =
        weight +
        (1 - slots[i][0] / cap(weeks[i])[0]) * 6 +
        (l.embroidery ? (1 - slots[j][1] / cap(weeks[j])[1]) * 6 : 0) +
        (j - i) * 0.1;
      if (value < score) {
        score = value;
        ki = i;
        si = j;
        best = {
          ...l,
          knit: weeks[i],
          stitch: l.embroidery ? weeks[j] : "",
          ship,
          arrival,
        };
      }
      if (late || !l.due) break;
    }
    if (!best) throw Error("No quedan huecos en los próximos dos años.");
    slots[ki][0]--;
    if (best.stitch) slots[si][1]--;
    pairs.push(best);
  }
  // Send together when the customer requested the same date.
  const last = new Map<string, string>();
  for (const p of pairs)
    if (p.ship > (last.get(p.due) || "")) last.set(p.due, p.ship);
  for (const p of pairs) {
    p.ship = last.get(p.due)!;
    p.arrival = add(p.ship, 5);
  }
  return pairs;
}
export function tasks(o: Order) {
  return o.pairs.flatMap((p, i) => {
    const steps = p.stage
      ? [
          [
            p.knit || p.stitch,
            p.stage === "Loli"
              ? "Confirmar salida de Loli"
              : "Revisar recogida de Asun",
          ],
          ...(p.due ? [[p.due, "Revisar fecha anotada"]] : []),
          ...(p.review ? [[p.review, "Aclarar fecha"]] : []),
        ]
      : [
          [add(p.knit, -4), "Confirmar hilo y talla"],
          [p.knit, "Confirmar salida de Loli"],
          [add(p.knit, 1), "Recibir y revisar"],
          ...(p.stitch ? [[p.stitch, "Recoger de Asun"]] : []),
          [p.ship, "Enviar al cliente"],
          [p.arrival, "Comprobar llegada"],
        ];
    return steps.map(([day, label]) => ({
      day,
      label,
      p,
      id: o.id,
      key: i + "-" + label,
      client: o.client,
      done: o.done.includes(i + "-" + label),
    }));
  });
}
