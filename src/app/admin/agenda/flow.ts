import {
  type Book,
  type Order,
  type Pair,
  parcelKey,
  pretty,
  add,
} from "./plan";

import { steps, completed, taskDay, referenceNumber } from "./plan";
export { steps };
export type Step = (typeof steps)[number];
export function nextStep(o: Order, i: number) {
  const p = o.pairs[i];
  if (!p || p.stage) return;
  return steps.find((s, k) => {
    if ((k === 4 || k === 5) && !p.stitch) return false;
    if (k === 0 && p.size.trim() && o.materialConfirmed) return false;
    return !completed(o, i, s);
  });
}
export function readyGroups(o: Order) {
  const groups = new Map<
    string,
    { step: Step; indices: number[]; day: string }
  >();
  o.pairs.forEach((p, i) => {
    const step = nextStep(o, i);
    if (!step) return;
    const day = taskDay(p, step);
    const k =
      step +
      "-" +
      (step === steps[7]
        ? parcelKey(p)
        : step === steps[4]
          ? day + "-" + (p.stitchStart || p.stitch)
          : day);
    const g = groups.get(k) ?? { step, day, indices: [] as number[] };
    g.indices.push(i);
    groups.set(k, g);
  });
  return [...groups.values()].sort((a, b) => a.day.localeCompare(b.day));
}
export function amount(o: Order) {
  if (o.shipping == null || o.pairs.some((p) => p.price == null)) return null;
  return (
    (Math.round(o.shipping * 100) +
      o.pairs.reduce((n, p) => n + Math.round(p.price! * 100), 0)) /
    100
  );
}
export function advance(
  o: Order,
  step: Step,
  indices: number[],
  now: string,
  tracking = "",
): Order {
  if (
    !indices.length ||
    indices.some((i) => nextStep(o, i) !== step || !o.pairs[i].size.trim())
  )
    throw Error("Comprueba las tallas y el paso anterior.");
  const selected = new Set(indices);
  const first = o.pairs[indices[0]];
  if (
    step === steps[6] &&
    (!o.address?.trim() || indices.some((i) => o.pairs[i].ship !== first.ship))
  )
    throw Error("Revisa el destino y el paquete.");
  if (
    step === steps[7] &&
    o.pairs.some(
      (p, i) => parcelKey(p) === parcelKey(first) && !selected.has(i),
    )
  )
    throw Error("Comprueba el paquete completo.");
  const parcel = String(
    1 + new Set(o.pairs.map((p) => p.parcel).filter(Boolean)).size,
  );
  const done = new Set(o.done);
  const pairs = o.pairs.map((p, i) => {
    if (!selected.has(i)) return p;
    done.add(i + "-" + step);
    if (step === steps[1]) done.add(i + "-" + steps[0]);
    if (step === steps[6])
      return {
        ...p,
        parcel,
        sentOn: now,
        tracking: tracking.trim(),
        arrival: arrivalAfter(now),
      };
    if (step === steps[7]) return { ...p, deliveredOn: now };
    return p;
  });
  return { ...o, pairs, done: [...done] };
}
export const euros = (n: number) =>
  n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });
export function summary(items: Pair[]) {
  const counts = new Map<string, number>();
  for (const p of items) {
    const k = p.model + (p.size ? " · Talla " + p.size : " · Falta talla");
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return [...counts].map(([k, n]) => n + " × " + k).join(", ");
}
export function customerText(order: Order) {
  const groups = new Map<string, Pair[]>();
  for (const p of order.pairs) {
    const key = parcelKey(p);
    groups.set(key, [...(groups.get(key) || []), p]);
  }
  return [
    "Hola, " +
      order.client +
      ". Te escribo de La Tortugueta por el pedido " +
      order.reference +
      ".",
    ...[...groups.values()].map((g) => {
      const p = g[0];
      return (
        summary(g) +
        ". " +
        (p.deliveredOn
          ? "Entregado el " + pretty(p.deliveredOn)
          : p.sentOn
            ? "Enviado el " +
              pretty(p.sentOn) +
              (p.tracking ? ". Seguimiento " + p.tracking : "")
            : "Llegada prevista el " + pretty(p.arrival)) +
        "."
      );
    }),
    amount(order) != null
      ? "Total con portes incluidos " + euros(amount(order)!) + "."
      : "",
    order.paidOn ? "Pago recibido. ¡Gracias!" : "",
  ]
    .filter(Boolean)
    .join("\n");
}
export function agendaSales(book: Book) {
  return book.orders.flatMap((o) =>
    o.pairs.flatMap((p, i) =>
      p.stage || !o.reference
        ? []
        : [
            {
              id: "agenda-" + o.id + "-" + i,
              agenda: true,
              order_id: o.reference,
              date: o.created || null,
              client: o.client,
              product_name: p.model,
              size: p.size,
              details: p.note,
              product_price: p.price ?? null,
              delivery_date: p.deliveredOn || p.arrival,
              status: p.deliveredOn
                ? "delivered"
                : p.sentOn
                  ? "sent"
                  : "pending",
              paid_on: o.paidOn || null,
              product_id: null,
              is_wholesale: /\sM/.test(o.reference),
            },
          ],
    ),
  );
}
export function combineSales<T extends { order_id?: string | null }>(
  existing: T[],
  book: Book,
) {
  const key = referenceNumber;
  const known = new Set(existing.map((s) => key(s.order_id)).filter(Boolean));
  return [
    ...existing,
    ...agendaSales(book).filter((row) => !known.has(key(row.order_id))),
  ];
}
function arrivalAfter(day: string) {
  let left = 3;
  while (left) {
    day = add(day, 1);
    if (new Date(day).getUTCDay() % 6) left--;
  }
  return day;
}
