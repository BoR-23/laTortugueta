import { expect, it } from "vitest";
import { type Order, type Pair } from "./plan";
import { weeklyMessage, workshopRows, type Artisan } from "./workshopMessages";

const pair: Pair = {
  model: "Fonteta",
  size: "38",
  yarn: "100 del 12",
  qty: 1,
  embroidery: true,
  knit: "2026-09-14",
  stitch: "2026-09-21",
  ship: "2026-09-24",
  arrival: "2026-09-29",
  due: "2026-10-12",
  note: "Privado, llamar a María",
};
const order: Order = {
  id: "interno",
  reference: "0099",
  client: "María",
  pairs: [pair],
  done: [],
};
function proposal(who: Artisan, ...orders: Order[]) {
  const { groups } = workshopRows({ orders, closed: [] }, who);
  return weeklyMessage(who, who === "Loli" ? pair.knit : pair.stitch, groups);
}

it("agrupa solo pares verificados de la semana sin incluir datos privados", () => {
  const result = proposal(
    "Loli",
    {
      ...order,
      materialConfirmed: true,
      pairs: [
        pair,
        pair,
        { ...pair, size: " " },
        { ...pair, stage: "Loli" },
        { ...pair, knit: "2026-09-28" },
        pair,
      ],
      done: ["5-Avisada Loli"],
    },
    { ...order, id: "otro", done: ["0-Confirmar hilo y talla"] },
  );
  expect(result.message).toContain("3 × Fonteta · talla 38 · hilo 100 del 12");
  expect(result.message).not.toMatch(/María|0099|interno|Privado|llamar/);
  expect(result.items).toEqual([
    { id: order.id, keys: ["0-Avisada Loli", "1-Avisada Loli"] },
    { id: "otro", keys: ["0-Avisada Loli"] },
  ]);
});

it("mantiene separados los pares idénticos cuando solo uno está listo", () => {
  const two = {
    ...order,
    pairs: [pair, pair],
    done: ["1-Confirmar hilo y talla"],
  };
  expect(proposal("Loli", two).items).toEqual([
    { id: order.id, keys: ["1-Avisada Loli"] },
  ]);
  expect(proposal("Asun", two).message).toBe("");
  expect(
    proposal("Asun", { ...two, done: [...two.done, "0-Recibir y revisar"] })
      .count,
  ).toBe(0);
  expect(
    proposal("Asun", { ...two, done: [...two.done, "1-Recibir y revisar"] })
      .items,
  ).toEqual([{ id: order.id, keys: ["1-Avisada Asun"] }]);
});

it("retira el aviso de la vista al comenzar la etapa siguiente", () => {
  for (const [who, step] of [
    ["Loli", "Confirmar salida de Loli"],
    ["Loli", "Recibir y revisar"],
    ["Loli", "Avisada Asun"],
    ["Asun", "Recoger de Asun"],
    ["Asun", "Enviar al cliente"],
  ] as const) {
    const sent = { ...order, done: ["0-Avisada " + who, "0-" + step] };
    expect(workshopRows({ orders: [sent], closed: [] }, who).rows).toHaveLength(
      0,
    );
  }
});
