import type { Order, Pair } from "./plan";

export type Codes = NonNullable<Order["factu"]>;

export function shipments(order: Order) {
  const groups = new Map<string, Pair[]>();
  for (const pair of order.pairs) {
    if (!pair.sentOn) continue;
    const key = JSON.stringify([
      pair.sentOn,
      pair.parcel?.trim() || pair.tracking?.trim() || "",
    ]);
    const group = groups.get(key) ?? [];
    group.push(pair);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) =>
    a[0].sentOn!.localeCompare(b[0].sentOn!),
  );
}

function cents(value?: number) {
  if (value == null || value < 0) return null;
  const amount = Math.round(value * 100);
  return Number.isSafeInteger(amount) &&
    Math.abs(value * 100 - amount) < 0.000001
    ? amount
    : null;
}

export function receiptTotal(order: Order) {
  if (!order.paidOn || !order.pairs.length) return null;
  let total = cents(order.shipping);
  if (total === null) return null;
  for (const pair of order.pairs) {
    const price = cents(pair.price);
    if (price === null) return null;
    total += price;
  }
  return Number.isSafeInteger(total) ? total / 100 : null;
}

export const articleKey = (p: Pair) =>
  JSON.stringify([p.model, p.size, p.embroidery]);
export const description = (p: Pair) =>
  [p.model, p.size && "talla " + p.size, p.embroidery && "con bordado"]
    .filter(Boolean)
    .join(", ");

function formatDate(value?: string) {
  if (
    !value ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw new Error(
      "Revisa la fecha de alta y el plazo solicitado de cada par.",
    );
  return value.split("-").reverse().join("/");
}

// Bytes 0x80–0x9f that differ from Latin-1. Reject unrepresentable characters.
const extras = "€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ";
function encode(rows: string[][]) {
  const csv = rows
    .map(
      (row) =>
        row
          .map((field) => {
            if (!field?.trim() || /[\p{Cc}]/u.test(field))
              throw new Error(
                "Completa la referencia, la serie y todos los códigos sin saltos de línea.",
              );
            return '"' + field.trim().replace(/"/g, '""') + '"';
          })
          .join(";") + "\r\n",
    )
    .join("");
  return Uint8Array.from(
    Array.from(csv.normalize("NFC"), (char) => {
      const n = char.charCodeAt(0);
      if (n <= 127 || (n >= 160 && n <= 255)) return n;
      const index = extras.indexOf(char);
      if (index < 0)
        throw new Error("Carácter incompatible con Windows-1252: " + char);
      return 128 + index;
    }),
  );
}

export function trialFiles(order: Order, codes: Codes) {
  if (!/^\d+$/.test(codes.number.trim()) || !/[1-9]/.test(codes.number))
    throw new Error("Indica el número de pedido de ensayo.");
  if (!order.pairs.length) throw new Error("Faltan los pares del pedido.");
  const prefix = [
    "V",
    "P",
    codes.series,
    codes.number,
    formatDate(order.created),
  ];
  const lines = new Map<string, string[]>();
  for (const pair of order.pairs) {
    const key = articleKey(pair);
    const group = JSON.stringify([key, pair.due]);
    const line = lines.get(group);
    if (line) line[6] = String(Number(line[6]) + 1);
    else
      lines.set(group, [
        ...prefix,
        codes.articles[key],
        "1",
        description(pair),
        formatDate(pair.due),
      ]);
  }
  return {
    header: encode([[...prefix, codes.customer, order.reference ?? ""]]),
    lines: encode([...lines.values()]),
  };
}
