import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Backup } from "./Backup";
import { makeBackup, readBackup } from "./backupData";
import { empty } from "./plan";

const line = {
  model: "Prueba",
  price: 42,
  qty: 1,
  size: "",
  embroidery: false,
  due: "",
  note: "",
};
const pair = {
  ...line,
  embroidery: true,
  stitchEffort: 2,
  knit: "2028-02-14",
  stitchStart: "2028-02-21",
  firstShare: 1,
  stitch: "2028-02-28",
  ship: "2028-03-02",
  arrival: "2028-03-07",
  price: 42,
  sentOn: "2028-03-02",
  tracking: "ABC",
  parcel: "1",
  deliveredOn: "2028-03-06",
};
const order = {
  id: "a",
  client: "Ejemplo",
  pairs: [pair],
  done: ["0-Enviar al cliente"],
  created: "2028-02-01",
  materialConfirmed: true,
  phone: "",
  address: "",
  factu: { series: "A", number: "2", customer: "3", articles: { "0": "P" } },
  shipping: 4.5,
  paidOn: "2028-02-29",
};
const book = {
  orders: [order],
  closed: ["2028-04-03"],
  lastNumber: 1234,
  stock: { lana: 80 },
  inquiries: [
    {
      id: "b",
      client: "Ejemplo",
      lines: [line],
      due: "",
      created: "2028-02-29",
    },
  ],
};
it("conserva todos los datos y las fechas de los apuntes antiguos", () => {
  const slip = {
    ...line,
    stage: "Asun" as const,
    knit: "",
    stitch: "2028-02-28",
    ship: "",
    arrival: "",
    review: "2028-02-29",
  };
  const source = {
    ...book,
    orders: [order, { id: "c", client: "Prueba", done: [], pairs: [slip] }],
  };
  expect(readBackup(makeBackup(source)).book).toEqual(source);
  expect(readBackup(makeBackup(empty)).book).toEqual(empty);
});
it("rechaza otras versiones, JSON incompleto y listas sin versión", () => {
  for (const data of [
    "{",
    JSON.stringify(book),
    makeBackup(book).replace('"version":1', '"version":2'),
  ])
    expect(() => readBackup(data)).toThrow();
});
it.each([
  { orders: [{ ...order, factu: { ...order.factu, articles: { a: 3 } } }] },
  { orders: [order, order] },
  { orders: [{ ...order, pairs: [] }] },
  { orders: [{ ...order, done: ["1-Enviar al cliente"] }] },
  { orders: [{ ...order, shipping: -2 }] },
  { orders: [{ ...order, pairs: [{ ...pair, ship: "2028-02-30" }] }] },
  { orders: [{ ...order, pairs: [{ ...pair, knit: "", stage: "Loli" }] }] },
  { orders: [{ ...order, pairs: [{ ...pair, price: "4" }] }] },
  { closed: ["2028-04-04"] },
  { stock: { lana: -1 } },
  { extra: 1 },
  { stock: JSON.parse('{"__proto__":42}') },
  { inquiries: [{ ...book.inquiries[0], lines: [null] }] },
])("rechaza una copia dañada (%#)", (change) => {
  const file = JSON.parse(makeBackup(book));
  Object.assign(file.book, change);
  expect(() => readBackup(JSON.stringify(file))).toThrow();
});
it("muestra la revisión y solo guarda si se confirma", async () => {
  const restore = vi.fn().mockResolvedValue(true);
  const confirm = vi
    .spyOn(window, "confirm")
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true);
  const view = render(
    createElement(Backup, { book: empty, busy: false, restore }),
  );
  try {
    fireEvent.change(screen.getByLabelText(/Revisar una copia/), {
      target: { files: [{ size: 1234, text: async () => makeBackup(book) }] },
    });
    const button = await screen.findByText("Restaurar esta copia");
    expect(screen.getByText(/1 pedido/)).toBeTruthy();
    fireEvent.click(button);
    expect(restore).not.toHaveBeenCalled();
    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.getByText(/Copia restaurada/)).toBeTruthy(),
    );
    expect(restore).toHaveBeenCalledExactlyOnceWith(book);
  } finally {
    view.unmount();
    confirm.mockRestore();
  }
});
