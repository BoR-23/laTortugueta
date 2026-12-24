import { it, expect } from "vitest";
import { advance, amount, combineSales, readyGroups, steps } from "./flow";
import { tasks, plan, forecast, empty, type Order } from "./plan";
import { makeBackup, readBackup } from "./backupData";
import { weeklyMessage, workshopRows } from "./workshopMessages";
const base = {
  model: "Santa Bárbara",
  qty: 1,
  size: "38",
  due: "",
  embroidery: true,
  note: "",
  price: 375,
};
function order(embroidery = true, qty = 1): Order {
  return {
    id: "x",
    client: "Caso",
    reference: "2240",
    materialConfirmed: true,
    address: "En mano",
    shipping: 0,
    pairs: plan(empty, [{ ...base, qty, embroidery }], "", "2027-02-18"),
    done: [],
  };
}
it("avisa en el día del calendario y mantiene la segunda semana ya comenzada", () => {
  let o = order();
  for (const step of steps.slice(1, 5)) {
    const g = readyGroups(o)[0];
    expect(g.step).toBe(step);
    expect(g.day).toBe(tasks(o).find((t) => t.label === step)?.day);
    if (step === steps[4])
      expect(
        weeklyMessage(
          "Asun",
          "2027-03-01",
          workshopRows({ ...empty, orders: [o] }, "Asun").groups,
        ).message,
      ).toContain("8 mar");
    o = advance(o, step, [0], g.day);
  }
  expect(
    forecast({ ...empty, orders: [o] }, "2027-03-08").orders[0].pairs[0].stitch,
  ).toBe("2027-03-08");
  expect(
    readBackup(makeBackup({ ...empty, orders: [o] })).book.orders[0],
  ).toEqual(o);
});
it("separa dos paquetes, conserva importes y bloquea saltos de fase", () => {
  let o = order(false, 2);
  expect(() => advance(o, steps[6], [0], "2027-03-04")).toThrow();
  for (const step of steps.slice(1, 4))
    o = advance(o, step, [0, 1], "2027-03-02");
  o = advance(o, steps[6], [0], "2027-03-04", "A");
  o = advance(o, steps[6], [1], "2027-03-05", "B");
  expect(o.pairs.map((p) => p.arrival)).toEqual(["2027-03-09", "2027-03-10"]);
  o = advance(o, steps[7], [0], "2027-03-09");
  expect(readyGroups(o).map((g) => g.indices)).toEqual([[1]]);
  expect(amount(o)).toBe(750);
  expect(amount({ ...o, shipping: undefined })).toBeNull();
});
it("no repite encargos antiguos ni admite dos números equivalentes", () => {
  const o = { ...order(), done: ["0-Comprobar llegada"] };
  expect(readyGroups(o)).toEqual([]);
  expect(tasks(o).every((t) => t.done)).toBe(true);
  expect(
    combineSales([{ order_id: ".02240 M" }], { ...empty, orders: [o] }),
  ).toHaveLength(1);
  expect(() =>
    readBackup(
      makeBackup({
        ...empty,
        orders: [o, { ...o, id: "y", reference: "02240 M" }],
      }),
    ),
  ).toThrow(/repetidos/);
});
