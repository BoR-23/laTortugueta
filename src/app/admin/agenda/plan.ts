export type Line = {
  price?: number;
  model: string;
  availableFrom?: string;
  effort?: number;
  stitchEffort?: number;
  yarn?: string;
  grams?: number;
  checked?: boolean;
  size: string;
  qty: number;
  embroidery: boolean;
  due: string;
  note: string;
};
export type Pair = Line & {
  line?: number;
  sentOn?: string;
  deliveredOn?: string;
  parcel?: string;
  tracking?: string;
  stitchStart?: string;
  firstShare?: number;
  ready?: string;
  original?: string;
  stage?: "Loli" | "Asun";
  review?: string;
  knit: string;
  stitch: string;
  ship: string;
  arrival: string;
};
export type Order = {
  phone?: string;
  address?: string;
  created?: string;
  paidOn?: string;
  shipping?: number;
  materialConfirmed?: boolean;
  factu?: {
    series: string;
    number: string;
    customer: string;
    articles: Record<string, string>;
  };
  reference?: string;
  id: string;
  client: string;
  pairs: Pair[];
  done: string[];
};
export type Inquiry = {
  id: string;
  client: string;
  lines: Line[];
  due: string;
  created: string;
};
export type Book = {
  inquiries?: Inquiry[];
  lastNumber?: number;
  stock?: Record<string, number>;
  orders: Order[];
  closed: string[];
};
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
export const effort = (l: Line) =>
  [1, 1.5, 2].includes(l.effort || 0)
    ? l.effort!
    : /cigrons|garbanzos/.test(norm(l.model))
      ? 1.5
      : 1;
// Conservative estimates from repeated workshop records. Never infer hours or
// increase throughput for lower-priced designs. Macu can override each line.
export function embroideryCost(l: Pick<Line, "model" | "stitchEffort">) {
  if ([1, 1.5, 2].includes(l.stitchEffort ?? 0)) return l.stitchEffort!;
  const model = norm(l.model).replace(/[^a-z0-9]/g, "");
  if (model === "santabarbara") return 2;
  return /^(fonteta|castelar|barx|elcanyar|canyar|camelia|liles|calderona|lacalderona|datilera|elsmillars|pasdelsbandolers)$/.test(
    model,
  )
    ? 1.5
    : 1;
}
// A difficult design can use one full slot now and the balance next week.
// Both booking and forecasting must reserve exactly the same shares.
function canSplit(cost: number, free: number, next: number) {
  return cost > 1 && free >= 1 && next >= cost - 1;
}
export function load(book: Book, week: string) {
  const used = [0, 0];
  for (const o of book.orders)
    for (const p of o.pairs) {
      if (p.knit === week) used[0] += effort(p);
      if (p.stitch === week) used[1] += embroideryCost(p) - (p.firstShare || 0);
      if (p.stitchStart === week) used[1] += p.firstShare || 0;
    }
  return used;
}
// Monday handoff, following Monday for embroidery, dispatch on Thursday.
// Keep three business days for transport. A closure blocks the full week.
export function plan(book: Book, lines: Line[], common: string, now: string) {
  const regular = allocate(book, lines, common, now);
  const limits = [...new Set(regular.map((p) => p.due).filter(Boolean))].sort();
  if (limits.length < 2 || regular.some((p) => p.due && p.arrival > p.due))
    return regular;
  // Try bringing nearby deadlines forward. Do not advance distant orders by months.
  const targets = new Map<string, string>();
  let anchor = limits[0];
  for (const d of limits) {
    if (d > add(anchor, 14)) anchor = d;
    targets.set(d, anchor);
  }
  let joined: Pair[];
  try {
    joined = allocate(book, lines, common, now, targets);
  } catch {
    return regular;
  }
  if (joined.some((p) => p.due && p.arrival > p.due)) return regular;
  return new Set(joined.map((p) => p.ship)).size <
    new Set(regular.map((p) => p.ship)).size
    ? joined
    : regular;
}
function allocate(
  book: Book,
  lines: Line[],
  common: string,
  now: string,
  targets = new Map<string, string>(),
) {
  const first = add(
    monday(now),
    date(now).getUTCDay() === 0 || date(now).getUTCDay() > 4 ? 14 : 7,
  );
  const weeks = Array.from({ length: 104 }, (_, i) => add(first, i * 7));
  const slots = weeks.map((w) =>
    cap(w).map((n, j) => (book.closed.includes(w) ? 0 : n - load(book, w)[j])),
  );
  const pairs: Pair[] = [];
  const work = lines.flatMap((l, line) =>
    Array.from({ length: l.qty }, () => ({
      ...l,
      line,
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
      if (slots[i][0] < effort(l) || book.closed.includes(add(weeks[i], -7)))
        continue;
      let j = i,
        firstShare = 0;
      if (l.embroidery) {
        j++;
        const required = embroideryCost(l);
        while (j < weeks.length && slots[j][1] < required) {
          if (
            j + 1 < weeks.length &&
            canSplit(required, slots[j][1], slots[j + 1][1]) &&
            !book.closed.includes(add(weeks[j + 1], 7))
          ) {
            firstShare = 1;
            j++;
            break;
          }
          j++;
        }
      }
      if (j >= weeks.length) break;
      if (book.closed.includes(add(weeks[j], 7))) continue;
      const ship = add(weeks[j], 3),
        arrival = add(ship, 5);
      if (l.availableFrom && ship < l.availableFrom) continue;
      const target = targets.get(l.due) || l.due;
      const late = target && arrival > target;
      // Prefer a quiet week in the final month before the deadline.
      const spare = l.due ? (+date(target) - +date(arrival)) / 86400000 : 0;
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
          stitchStart: firstShare ? weeks[j - 1] : undefined,
          firstShare: firstShare || undefined,
          stitch: l.embroidery ? weeks[j] : "",
          ready: ship,
          ship,
          arrival,
        };
      }
      if (late || !l.due) break;
    }
    if (!best) throw Error("No quedan huecos en los próximos dos años.");
    slots[ki][0] -= effort(l);
    if (best.stitch) {
      slots[si][1] -= embroideryCost(l) - (best.firstShare || 0);
      if (best.firstShare) slots[si - 1][1] -= best.firstShare;
    }
    pairs.push(best);
  }
  combine(pairs);
  return pairs;
}
// Each group can be dispatched between its last ready day and its deadline.
// The earliest deadline fixes the next batch. Never delay a feasible group
// for another that is already late.
export function combine(pairs: Pair[]) {
  const groups = [...new Set(pairs.map((p) => p.due))]
    .map((due) => {
      const items = pairs.filter((p) => p.due === due);
      const ready = items
        .map((p) => p.ready || p.ship)
        .sort()
        .at(-1)!;
      return { items, ready, limit: due ? add(due, -5) : "9999-12-31" };
    })
    .sort((a, b) => a.limit.localeCompare(b.limit));
  while (groups.length) {
    const first = groups.shift()!;
    const batch = [first];
    for (let i = groups.length - 1; i >= 0; i--) {
      const g = groups[i];
      if (
        g.ready <= first.limit &&
        first.ready <= g.limit &&
        first.ready <= first.limit
      )
        batch.push(...groups.splice(i, 1));
    }
    const ship = batch
      .map((g) => g.ready)
      .sort()
      .at(-1)!;
    for (const g of batch)
      for (const p of g.items) {
        p.ship = ship;
        p.arrival = add(ship, 5);
      }
  }
}
export function stockCheck(book: Book, lines: Line[]) {
  const needs = new Map<string, number>();
  for (const l of lines)
    if (l.model.trim() && l.yarn?.trim() && l.grams)
      needs.set(norm(l.yarn), (needs.get(norm(l.yarn)) || 0) + l.grams * l.qty);
  return [...needs].map(([key, grams]) => {
    const reserved = book.orders
      .flatMap((o) => o.pairs)
      .filter((p) => norm(p.yarn || "") === key)
      .reduce((n, p) => n + (p.grams || 0), 0);
    const total = book.stock?.[key];
    return {
      key,
      grams,
      available: typeof total === "number" ? total - reserved : null,
    };
  });
}
// Project unfinished work chronologically. Original tasks remain unchanged in
// storage so correcting a check mark can restore the old plan.
export function forecast(source: Book, now: string) {
  const current = monday(now);
  const book = {
    ...source,
    orders: source.orders.map((o) => ({
      ...o,
      pairs: o.pairs.map((p) => ({ ...p })),
    })),
  };
  const shipped = (o: Order, i: number) =>
    Boolean(
      o.pairs[i].sentOn ||
      o.pairs[i].deliveredOn ||
      o.done.includes(i + "-Enviar al cliente") ||
      o.done.includes(i + "-Comprobar llegada"),
    );
  const work = book.orders.flatMap((o) =>
    o.pairs.map((p, i) => {
      const done = (label: string) => o.done.includes(i + "-" + label);
      const stitched =
        shipped(o, i) ||
        done("Recoger de Asun") ||
        done("Revisar recogida de Asun") ||
        (!!p.stitchStart &&
          p.stitchStart < current &&
          current <= p.stitch &&
          done("Avisada Asun") &&
          !book.closed.includes(p.stitch));
      const knitted =
        stitched ||
        done("Avisada Asun") ||
        done("Recibir y revisar") ||
        done("Confirmar salida de Loli");
      return { p, knit: knitted, stitch: stitched };
    }),
  );
  const moved = new Set<Pair>();
  for (const stage of ["knit", "stitch"] as const) {
    const index = stage === "knit" ? 0 : 1;
    const used = new Map<string, number>();
    const reserve = (w: string, cost: number) =>
      used.set(w, (used.get(w) || 0) + cost);
    const free = (w: string) =>
      book.closed.includes(w) ? 0 : cap(w)[index] - (used.get(w) || 0);
    const start = (p: Pair) => (index ? p.stitchStart || p.stitch : p.knit);
    const queue = work
      .filter(({ p }) => p[stage])
      .sort(
        (a, b) =>
          start(a.p).localeCompare(start(b.p)) ||
          (a.p.due || "9999").localeCompare(b.p.due || "9999"),
      );
    // Book all completed work first, even when it comes later in the queue.
    for (const item of queue) {
      if (!item[stage]) continue;
      const { p } = item;
      reserve(
        p[stage],
        index ? embroideryCost(p) - (p.firstShare || 0) : effort(p),
      );
      if (index && p.stitchStart) reserve(p.stitchStart, p.firstShare || 0);
    }
    for (const item of queue) {
      if (item[stage]) continue;
      const { p } = item;
      const cost = index ? embroideryCost(p) : effort(p);
      const originalStart = start(p);
      let w = originalStart < current ? current : originalStart;
      if (index && p.knit && w <= p.knit) w = add(p.knit, 7);
      // Keep an existing two-week reservation intact when it still fits.
      const keepSplit =
        index &&
        p.stitchStart === w &&
        p.stitch === add(w, 7) &&
        canSplit(cost, free(w), free(p.stitch));
      if (keepSplit) {
        reserve(w, 1);
        reserve(p.stitch, cost - 1);
        continue;
      }
      if (index) {
        delete p.stitchStart;
        delete p.firstShare;
      }
      while (free(w) < cost) {
        if (index && canSplit(cost, free(w), free(add(w, 7)))) {
          p.stitchStart = w;
          p.firstShare = 1;
          reserve(w, 1);
          w = add(w, 7);
          break;
        }
        w = add(w, 7);
      }
      reserve(w, cost - (index ? p.firstShare || 0 : 0));
      if (w !== p[stage]) {
        p.original = p.original || p[stage];
        p[stage] = w;
        moved.add(p);
      }
    }
  }
  for (const o of book.orders) {
    const pending = o.pairs.filter((p, i) => !p.stage && !shipped(o, i));
    if (!pending.some((p) => moved.has(p))) continue;
    for (const p of pending) {
      if (!moved.has(p)) continue;
      let w = p.stitch || p.knit;
      while (book.closed.includes(w) || book.closed.includes(add(w, 7)))
        w = add(w, 7);
      p.ready = add(w, 3);
      if (p.availableFrom && p.ready < p.availableFrom)
        p.ready = p.availableFrom;
    }
    combine(pending);
  }
  return book;
}
export const parcelKey = (p: Pair) =>
  p.parcel ? "sent:" + p.parcel : "plan:" + p.ship;
export const steps = [
  "Confirmar hilo y talla",
  "Avisada Loli",
  "Confirmar salida de Loli",
  "Recibir y revisar",
  "Avisada Asun",
  "Recoger de Asun",
  "Enviar al cliente",
  "Comprobar llegada",
] as const;

export const referenceNumber = (s?: string | null) =>
  Number(s?.match(/\d+/)?.[0] || 0);
export function completed(o: Order, i: number, label: string) {
  const p = o.pairs[i];
  if (p.stage) return o.done.includes(i + "-" + label);
  const at = steps.findIndex((s) => s === label);
  return (
    at >= 0 &&
    (!!p.deliveredOn ||
      (!!p.sentOn && at <= 6) ||
      steps
        .slice(at)
        .some(
          (step) =>
            !(at === 0 && step === steps[1]) && o.done.includes(i + "-" + step),
        ))
  );
}
export function taskDay(p: Pair, label: string) {
  switch (label) {
    case steps[0]:
    case steps[1]:
      return add(p.knit, -4);
    case steps[2]:
      return p.knit;
    case steps[3]:
    case steps[4]:
      return add(p.knit, 1);
    case steps[5]:
      return p.stitch;
    case steps[6]:
      return p.sentOn || p.ship;
    default:
      return p.deliveredOn || p.arrival;
  }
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
          [add(p.knit, -4), "Avisada Loli"],
          [p.knit, "Confirmar salida de Loli"],
          [add(p.knit, 1), "Recibir y revisar"],
          ...(p.stitch
            ? [
                [add(p.knit, 1), "Avisada Asun"],
                [p.stitch, "Recoger de Asun"],
              ]
            : []),
          [p.sentOn || p.ship, "Enviar al cliente"],
          [p.deliveredOn || p.arrival, "Comprobar llegada"],
        ];
    return steps
      .filter(
        ([, label]) =>
          !["Enviar al cliente", "Comprobar llegada"].includes(label) ||
          o.pairs.findIndex((x) => parcelKey(x) === parcelKey(p)) === i,
      )
      .map(([day, label]) => ({
        keys: ["Enviar al cliente", "Comprobar llegada"].includes(label)
          ? o.pairs.flatMap((x, k) =>
              parcelKey(x) === parcelKey(p) ? [k + "-" + label] : [],
            )
          : [i + "-" + label],
        packageItems: ["Enviar al cliente", "Comprobar llegada"].includes(label)
          ? o.pairs.filter((x) => parcelKey(x) === parcelKey(p))
          : [],
        day: p.stage ? day : taskDay(p, label),
        label: label === "Aclarar fecha" ? "Revisar pedido" : label,
        p,
        id: o.id,
        key: i + "-" + label,
        client: orderTitle(o),
        done: ["Enviar al cliente", "Comprobar llegada"].includes(label)
          ? o.pairs.every(
              (x, k) => parcelKey(x) !== parcelKey(p) || completed(o, k, label),
            )
          : (label === "Confirmar hilo y talla" &&
              !!p.size.trim() &&
              !!o.materialConfirmed) ||
            completed(o, i, label),
      }));
  });
}

export function orderTitle(o: Order) {
  return o.reference ? "Pedido " + o.reference + " · " + o.client : o.client;
}
export function nextNumber(book: Book) {
  return (
    1 +
    Math.max(
      2238,
      book.lastNumber || 0,
      ...book.orders.map((o) =>
        Number(
          (o.reference || (o.pairs[0]?.stage ? o.client : "")).match(
            /^(?:Pedido )?(\d{4,7})\b/,
          )?.[1] || 0,
        ),
      ),
    )
  );
}

// Group old work slips visually, while keeping each stage's ID and completion state.
export function groupOrders(orders: Order[]) {
  const groups = new Map<string, Order[]>();
  for (const o of orders) {
    const k =
      o.pairs[0]?.stage && /^Pedido \d+$/.test(o.client)
        ? "ref:" + o.client
        : "id:" + o.id;
    const list = groups.get(k) || [];
    list.push(o);
    groups.set(k, list);
  }
  return [...groups.values()];
}
export function deliveries(pairs: Pair[]) {
  return [...new Set(pairs.map((p) => p.arrival))].sort().map((day) => {
    const items = pairs.filter((p) => p.arrival === day);
    return {
      day,
      items,
      late: items.filter((p) => p.due && day > p.due),
      text:
        items.length +
        (items.length === 1 ? " par" : " pares") +
        " el " +
        date(day).toLocaleDateString("es-ES", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }),
    };
  });
}
export function reviseSlip(book: Book, id: string, day: string, note: string) {
  return {
    ...book,
    orders: book.orders.map((o) =>
      o.id !== id || !o.pairs[0].stage
        ? o
        : {
            ...o,
            done: o.done.filter(
              (k) =>
                !k.endsWith("-Aclarar fecha") &&
                !k.endsWith("-Revisar fecha anotada"),
            ),
            pairs: o.pairs.map((p) => ({
              ...p,
              review: undefined,
              due: day,
              note: note.trim() || p.note,
            })),
          },
    ),
  };
}
