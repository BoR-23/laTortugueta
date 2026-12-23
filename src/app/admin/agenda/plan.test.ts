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
        { ...line, qty: 9 },
        { ...line, qty: 1, due: "2027-02-12" },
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
