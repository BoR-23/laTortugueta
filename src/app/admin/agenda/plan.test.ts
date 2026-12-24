import { describe, it, expect } from "vitest";
import { plan, empty, tasks, cap, add, monday } from "./plan";
const line = {
  model: "Santa Bàrbara",
  qty: 10,
  size: "38",
  embroidery: true,
  due: "",
  note: "",
};
const now = "2026-12-24";
describe("Taller", () => {
  it("separa una excepción y mantiene juntos los nueve pares", () => {
    const p = plan(
      empty,
      [
        { ...line, qty: 9, stitchEffort: 1 },
        { ...line, qty: 1, due: "2027-02-12", stitchEffort: 1 },
      ],
      "2027-04-12",
      now,
    );
    expect(new Set(p.slice(1).map((x) => x.ship)).size).toBe(1);
    expect(p[0].ship < p[1].ship).toBe(true);
    expect(p.every((x) => x.arrival <= x.due && x.stitch > x.knit)).toBe(true);
  });
  it("no vende dos veces los mismos huecos", () => {
    const pairs = plan(empty, [{ ...line, qty: 36 }], "", now);
    const more = plan(
      { closed: [], orders: [{ pairs, id: "1", client: "A", done: [] }] },
      [line],
      "",
      now,
    );
    for (const key of ["knit", "stitch"] as const) {
      const all = [...pairs, ...more];
      for (const p of all)
        expect(all.filter((x) => x[key] === p[key]).length).toBeLessThanOrEqual(
          cap(p[key])[key === "knit" ? 0 : 1],
        );
    }
  });
  it("avisa cuando no llega y protege los descansos", () => {
    const closed = ["2026-12-28"];
    const pairs = plan({ orders: [], closed }, [line], add(now, 1), now);
    expect(pairs.every((p) => p.arrival > p.due)).toBe(true);
    expect(
      tasks({ pairs, id: "1", client: "A", done: [] }).every(
        (t) => !closed.includes(monday(t.day)) && t.day >= now,
      ),
    ).toBe(true);
  });
});
import { forecast, stockCheck, load } from "./plan";
it("una sola tarea de envío para siete pares y dos plazos compatibles", () => {
  const pairs = plan(
    empty,
    [
      { ...line, qty: 6, embroidery: false },
      { ...line, qty: 1, due: "2027-04-06" },
    ],
    "2027-04-12",
    now,
  );
  expect(new Set(pairs.map((p) => p.ship)).size).toBe(1);
  const out = tasks({ pairs, id: "7", client: "Ensayo", done: [] }).filter(
    (t) => t.label === "Enviar al cliente",
  );
  expect(out).toHaveLength(1);
  expect(out[0].keys).toHaveLength(7);
  expect(pairs.every((p) => p.arrival <= p.due && p.ready! <= p.ship)).toBe(
    true,
  );
});
it("arrastra seis pendientes sin borrar los plazos del cliente", () => {
  const pairs = plan(empty, [{ ...line, qty: 24, embroidery: false }], "", now);
  const o = {
    id: "a",
    client: "test",
    pairs,
    done: Array.from({ length: 6 }, (_, i) => i + "-Confirmar salida de Loli"),
  };
  const data = forecast({ orders: [o], closed: [] }, "2027-01-04");
  expect(load(data, "2027-01-04")[0]).toBe(12);
  expect(load(data, "2027-01-11")[0]).toBe(6);
  expect(pairs[6].knit).toBe("2026-12-28");
  expect(data.orders[0].pairs[6].knit).toBe("2027-01-04");
});
it("reserva hilo por grosor y distingue inventario desconocido", () => {
  const l = { ...line, qty: 2, yarn: "100 del 12", grams: 60 };
  const pairs = plan(empty, [l], "", now);
  const data = {
    orders: [{ id: "a", client: "test", pairs, done: [] }],
    closed: [],
    stock: { "100 del 12": 200 },
  };
  expect(stockCheck(data, [l, l])[0]).toEqual({
    key: l.yarn,
    available: 80,
    grams: 240,
  });
  expect(
    stockCheck(data, [{ ...l, yarn: "100 del 8" }])[0].available,
  ).toBeNull();
});
it("reserva más trabajo para Cigrons y permite corregir el peso", () => {
  const pairs = plan(
    empty,
    [{ ...line, model: "Cigrons", embroidery: false, qty: 9 }],
    "",
    now,
  );
  expect(pairs[8].knit > pairs[0].knit).toBe(true);
});
import { nextNumber } from "./plan";
it("no confunde el teléfono del cliente con un pedido ni reutiliza el último número", () => {
  expect(
    nextNumber({
      ...empty,
      orders: [{ id: "a", client: "600123456", pairs: [], done: [] }],
    }),
  ).toBe(2239);
  expect(
    nextNumber({
      ...empty,
      orders: [
        { id: "b", client: "Ana", reference: "2242 MW", pairs: [], done: [] },
      ],
    }),
  ).toBe(2243);
  expect(nextNumber({ ...empty, lastNumber: 2245 })).toBe(2246);
});
import { deliveries, groupOrders, reviseSlip } from "./plan";
it("separa la alternativa urgente de la fecha del resto", () => {
  const pairs = plan(
    empty,
    [
      { ...line, qty: 6, embroidery: false },
      { ...line, qty: 1, embroidery: false, due: "2026-12-25" },
    ],
    "2027-04-12",
    now,
  );
  const groups = deliveries(pairs);
  expect(groups.map((g) => [g.items.length, g.late.length])).toEqual([
    [1, 1],
    [6, 0],
  ]);
  expect(groups[0].day < groups[1].day).toBe(true);
});
it("agrupa apuntes por referencia sin mezclar etapas ni clientes homónimos", () => {
  const [p] = plan(empty, [{ ...line, qty: 1 }], "", now);
  const slip = {
    id: "a",
    client: "Pedido 2220",
    pairs: [{ ...p, stage: "Loli" as const, review: now }],
    done: ["0-Confirmar salida de Loli"],
  };
  const second = { ...slip, id: "b" };
  const single = { ...slip, pairs: [p], id: "c" };
  expect(groupOrders([slip, second, single]).map((x) => x.length)).toEqual([
    2, 1,
  ]);
  const b = reviseSlip(
    { ...empty, orders: [slip, second] },
    "a",
    "2027-01-21",
    "Nueva fecha",
  );
  expect(b.orders[0].pairs[0].due).toBe("2027-01-21");
  expect(b.orders[0].done).toEqual(slip.done);
  expect(b.orders[1]).toBe(second);
  expect(tasks(b.orders[0]).some((t) => t.label === "Revisar pedido")).toBe(
    false,
  );
});
it("nunca envía un diseño especial antes de la fecha confirmada por el taller", () => {
  const p = plan(
    empty,
    [{ ...line, qty: 1, availableFrom: "2027-02-05", embroidery: false }],
    "2027-01-20",
    now,
  )[0];
  expect(p.ship).toBe("2027-02-11");
  expect(p.arrival > p.due).toBe(true);
});
import { embroideryCost } from "./plan";
it("pondera el bordado sin cambiar el tejido y deja corregirlo", () => {
  expect(embroideryCost(line)).toBe(2);
  expect(embroideryCost({ model: "Fonteta" })).toBe(1.5);
  expect(embroideryCost({ ...line, stitchEffort: 1 })).toBe(1);
  const pairs = plan(empty, [{ ...line, qty: 2 }], "", now);
  expect(pairs[1].stitch).not.toBe(pairs[0].stitch);
  const book = {
    ...empty,
    orders: [{ pairs, id: "t", client: "T", done: [] }],
  };
  expect(load(book, pairs[0].stitch)[1]).toBe(2);
  const late = forecast(book, "2027-03-08").orders[0].pairs;
  expect(late.every((p) => cap(p.stitch)[1] >= 2)).toBe(true);
  expect(late[0].stitch).not.toBe(late[1].stitch);
});
it("avisa si diez Santa Bárbara ya no caben antes de abril", () => {
  const pairs = plan(
    empty,
    [
      { ...line, qty: 9 },
      { ...line, qty: 1, due: "2027-02-12" },
    ],
    "2027-04-12",
    now,
  );
  expect(pairs.some((p) => p.arrival > p.due)).toBe(true);
  expect(pairs[0].arrival <= pairs[0].due).toBe(true);
});
