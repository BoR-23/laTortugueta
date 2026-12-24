import { date, referenceNumber, type Book } from "./plan";

const format = "la-tortugueta/agenda";
type BackupFile = {
  format: typeof format;
  version: 1;
  savedAt: string;
  book: Book;
};
export const maxBackupBytes = 16 * 1024 * 1024;

export function makeBackup(book: Book) {
  return JSON.stringify({
    format,
    version: 1,
    savedAt: new Date().toISOString(),
    book,
  });
}

type Check = (value: unknown) => boolean;
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const shape = (fields: Record<string, Check>) => (v: unknown) =>
  record(v) &&
  Object.keys(v).every((k) =>
    Object.prototype.hasOwnProperty.call(fields, k),
  ) &&
  Object.entries(fields).every(([k, check]) => check(v[k]));
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v);
const text = (v: unknown): v is string => typeof v === "string";
const filled = (v: unknown) => text(v) && !!v.trim();
const amount = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;
const count = (v: unknown) => amount(v) && Number.isSafeInteger(v);
const day = (v: unknown) =>
  text(v) &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(+date(v)) &&
  date(v).toISOString().slice(0, 10) === v;
const blankDay: Check = (v) => v === "" || day(v);
const workload: Check = (v) => v === 1 || v === 1.5 || v === 2;
const dictionary =
  (check: Check): Check =>
  (v) =>
    record(v) &&
    Object.entries(v).every(
      ([k, value]) =>
        filled(k) &&
        !["__proto__", "constructor", "prototype"].includes(k) &&
        check(value),
    );
const line = {
  price: optional(amount),
  model: filled,
  size: text,
  note: text,
  due: blankDay,
  qty: (v: unknown) => amount(v) && count(v) && v > 0 && v <= 120,
  embroidery: (v: unknown) => typeof v === "boolean",
  effort: optional(workload),
  stitchEffort: optional(workload),
  yarn: optional(text),
  grams: optional(amount),
  availableFrom: optional(blankDay),
  checked: optional((v) => typeof v === "boolean"),
};
const pairFields = shape({
  ...line,
  qty: (v) => v === 1,
  line: optional(count),
  knit: blankDay,
  stitch: blankDay,
  ship: blankDay,
  arrival: blankDay,
  stage: optional((v) => v === "Loli" || v === "Asun"),
  ready: optional(blankDay),
  original: optional(blankDay),
  review: optional(blankDay),
  stitchStart: optional(day),
  firstShare: optional((v) => v === 1),
  sentOn: optional(blankDay),
  deliveredOn: optional(blankDay),
  tracking: optional(text),
  parcel: optional(text),
});
function pair(v: unknown) {
  if (!record(v) || !pairFields(v)) return false;
  if (!!v.stitchStart !== !!v.firstShare || (v.stitchStart && !v.stitch))
    return false;
  // Historical slips only record the date at one workshop.
  if (v.stage) return day(v.stage === "Loli" ? v.knit : v.stitch);
  return (
    day(v.knit) &&
    day(v.ship) &&
    day(v.arrival) &&
    (!v.embroidery || day(v.stitch))
  );
}
const orderFields = shape({
  id: filled,
  client: filled,
  reference: optional(text),
  phone: optional(text),
  address: optional(text),
  created: optional(blankDay),
  paidOn: optional(blankDay),
  shipping: optional(amount),
  factu: optional(
    shape({
      series: text,
      number: text,
      customer: text,
      articles: dictionary(text),
    }),
  ),
  materialConfirmed: optional((v) => typeof v === "boolean"),
  pairs: (v) =>
    Array.isArray(v) && v.length > 0 && v.length <= 120 && v.every(pair),
  done: (v) =>
    Array.isArray(v) && new Set(v).size === v.length && v.every(filled),
});
function order(v: unknown) {
  if (!record(v) || !orderFields(v)) return false;
  const pairs = v.pairs as unknown[];
  return (v.done as string[]).every((key) => {
    const match =
      /^(0|[1-9]\d*)-(Avisada Loli|Avisada Asun|Confirmar hilo y talla|Confirmar salida de Loli|Recibir y revisar|Recoger de Asun|Revisar recogida de Asun|Revisar fecha anotada|Aclarar fecha|Enviar al cliente|Comprobar llegada)$/.exec(
        key,
      );
    return match && Number(match[1]) < pairs.length;
  });
}
const inquiry = shape({
  id: filled,
  client: filled,
  due: blankDay,
  created: day,
  lines: (v) => Array.isArray(v) && v.length > 0 && v.every(shape(line)),
});
const uniqueRecords =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) &&
    v.every(check) &&
    new Set(v.map((x) => x.id)).size === v.length;
const valid = shape({
  format: (v) => v === format,
  version: (v) => v === 1,
  savedAt: (v) =>
    text(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString() === v,
  book: shape({
    orders: uniqueRecords(order),
    inquiries: optional(uniqueRecords(inquiry)),
    lastNumber: optional(count),
    closed: (v) =>
      Array.isArray(v) &&
      new Set(v).size === v.length &&
      v.every((w) => day(w) && date(w).getUTCDay() === 1),
    stock: optional(dictionary(amount)),
  }),
});

export function readBackup(source: string): BackupFile {
  const data: unknown = JSON.parse(source);
  if (!valid(data)) throw Error("Copia de agenda incorrecta o incompatible.");
  const refs = (data as BackupFile).book.orders
    .filter((o) => !o.pairs[0].stage && o.reference)
    .map((o) => referenceNumber(o.reference));
  if (new Set(refs).size !== refs.length)
    throw Error("La copia contiene números de pedido repetidos.");
  return data as BackupFile;
}
