import { it, expect } from "vitest";
import { shipments, receiptTotal, trialFiles, articleKey } from "./documentData";
import type { Order, Pair } from "./plan";

const pair: Pair = {
  model: 'Ensayo; "Ñ" €',
  size: "38",
  qty: 1,
  embroidery: false,
  note: "Interno",
  due: "2027-04-12",
  knit: "",
  stitch: "",
  ship: "2027-04-08",
  arrival: "",
  price: 10.1,
};
const order: Order = {
  id: "ejemplo",
  client: "Ficticio",
  reference: "2222",
  created: "2026-12-24",
  pairs: [...Array<Pair>(6).fill(pair), { ...pair, due: "2027-04-06" }],
  done: [],
};
const codes = {
  series: "PRUEBA",
  number: "1",
  customer: "TEST",
  articles: { [articleKey(pair)]: "TEST1" },
};

it("agrupa por salida real y paquete sin incluir lo previsto", () => {
  const sent = { ...pair, sentOn: "2027-04-05", parcel: "1" };
  expect(
    shipments({
      ...order,
      pairs: [
        pair,
        sent,
        { ...sent, parcel: "2" },
        sent,
        { ...sent, sentOn: "2027-04-06" },
      ],
    }).map((g) => g.length),
  ).toEqual([2, 1, 1]);
});

it("solo emite recibo con pago, portes y precios completos en céntimos", () => {
  expect(receiptTotal({ ...order, shipping: 0 })).toBeNull();
  const paid = { ...order, paidOn: "2027-04-05" };
  expect(receiptTotal(paid)).toBeNull();
  expect(receiptTotal({ ...paid, shipping: 0 })).toBe(70.7);
  expect(receiptTotal({ ...paid, shipping: 1.55 })).toBe(72.25);
  for (const price of [undefined, NaN, -1, 0.001])
    expect(
      receiptTotal({ ...paid, shipping: 1, pairs: [{ ...pair, price }] }),
    ).toBeNull();
});

it("conserva siete pares, sus dos plazos y las comillas en Windows-1252 y CRLF", () => {
  const files = trialFiles(order, codes);
  const prefix = '"V";"P";"PRUEBA";"1";"24/12/2026";';
  expect(Buffer.from(files.header).toString("latin1")).toBe(
    prefix + '"TEST";"2222"\r\n',
  );
  expect(Buffer.from(files.lines).toString("latin1")).toBe(
    prefix +
      '"TEST1";"6";"Ensayo; ""Ñ"" \x80, talla 38";"12/04/2027"\r\n' +
      prefix +
      '"TEST1";"1";"Ensayo; ""Ñ"" \x80, talla 38";"06/04/2027"\r\n',
  );
  expect(trialFiles(order, codes)).toEqual(files);
});

it("bloquea códigos vacíos, fechas imposibles y caracteres sin representación", () => {
  for (const invalid of [
    { articles: {} },
    { customer: " " },
    { series: "" },
    { number: "0" },
    { customer: "🐢" },
    { series: "A\nB" },
  ]) {
    expect(() => trialFiles(order, { ...codes, ...invalid })).toThrow();
  }
  expect(() =>
    trialFiles({ ...order, created: "2026-02-29" }, codes),
  ).toThrow();
  expect(() =>
    trialFiles({ ...order, pairs: [{ ...pair, due: "" }] }, codes),
  ).toThrow();
});
