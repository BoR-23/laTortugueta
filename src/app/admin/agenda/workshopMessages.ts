import { orderTitle, pretty, add, type Book } from "./plan";

export type Artisan = "Loli" | "Asun";

export function workshopRows(book: Book, who: Artisan) {
  const knit = who === "Loli";
  const rows = book.orders
    .flatMap((o) =>
      o.pairs.flatMap((p, i) => {
        const week = knit ? p.knit : p.stitchStart || p.stitch;
        const done = (s: string) => o.done.includes(i + "-" + s);
        if (
          !week ||
          p.sentOn ||
          p.deliveredOn ||
          [
            "Enviar al cliente",
            "Comprobar llegada",
            "Recoger de Asun",
            "Revisar recogida de Asun",
            ...(knit
              ? [
                  "Confirmar salida de Loli",
                  "Recibir y revisar",
                  "Avisada Asun",
                ]
              : []),
          ].some(done)
        )
          return [];
        const key = i + "-Avisada " + who;
        const sent = done("Avisada " + who);
        const missing: string[] = [];
        if (!p.stage) {
          if (!p.model.trim()) missing.push("Indicar el modelo");
          if (!p.size.trim()) missing.push("Indicar la talla");
          if (!o.materialConfirmed && !done("Confirmar hilo y talla"))
            missing.push("Confirmar hilo y talla");
          if (!knit && !done("Recibir y revisar"))
            missing.push("Recibir y revisar la base de Loli");
        }
        const check = !!p.stage;
        return [{ o, p, week, key, sent, check, missing }];
      }),
    )
    .sort(
      (a, b) =>
        a.week.localeCompare(b.week) ||
        Number(a.sent) - Number(b.sent) ||
        Number(a.check) - Number(b.check) ||
        (a.p.due || "9999").localeCompare(b.p.due || "9999") ||
        orderTitle(a.o).localeCompare(orderTitle(b.o)),
    );
  const grouped = new Map<string, typeof rows>();
  for (const r of rows) {
    const id = JSON.stringify([
      r.o.id,
      r.week,
      r.p.model,
      r.p.stitch,
      r.p.size,
      r.p.note,
      r.p.due,
      r.p.yarn,
      r.sent,
      r.missing,
      r.check,
    ]);
    const group = grouped.get(id);
    if (group) group.push(r);
    else grouped.set(id, [r]);
  }
  const weeks = [...new Set(rows.map((r) => r.week))];
  return { rows, weeks, groups: [...grouped.values()] };
}

export function weeklyMessage(
  who: Artisan,
  week: string,
  groups: ReturnType<typeof workshopRows>["groups"],
) {
  const batch = new Map<string, string[]>();
  const lines = new Map<string, number>();
  let count = 0;
  for (const group of groups) {
    const { o, p, sent, check, missing, week: scheduled } = group[0];
    if (scheduled !== week || sent || check || missing.length) continue;
    const keys = batch.get(o.id) ?? [];
    keys.push(...group.map((r) => r.key));
    batch.set(o.id, keys);
    count += group.length;
    const yarn = p.yarn?.trim();
    const line = [
      p.model.trim(),
      "talla " + p.size.trim(),
      yarn && "hilo " + yarn,
      who === "Asun" &&
        p.stitchStart &&
        "empezar esta semana, recogida el " + pretty(p.stitch),
    ]
      .filter(Boolean)
      .join(" · ");
    lines.set(line, (lines.get(line) ?? 0) + group.length);
  }
  const action = who === "Loli" ? "tejer" : "bordar";
  const message = count
    ? [
        `Hola, ${who}. ¿Puedes ${action} ${count === 1 ? "este par" : "estos pares"} ${who === "Asun" ? "para empezar la" : "para la"} semana del ${pretty(week)} al ${pretty(add(week, 6))}?`,
        ...Array.from(lines, ([line, qty]) => `• ${qty} × ${line}`),
        "¡Gracias!",
      ].join("\n")
    : "";
  return {
    message,
    count,
    items: Array.from(batch, ([id, keys]) => ({ id, keys })),
  };
}
