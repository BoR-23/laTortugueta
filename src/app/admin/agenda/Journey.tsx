import { useState } from "react";
import { Documents } from "./Documents";
import {
  advance,
  amount,
  customerText,
  euros,
  readyGroups,
  steps,
  summary,
} from "./flow";
import { type Order, pretty, monday } from "./plan";
import css from "./agenda.module.css";
type Props = {
  order: Order;
  now: string;
  busy: boolean;
  save: (o: Order) => Promise<boolean>;
  workshop: (who: "Loli" | "Asun", week: string) => void;
};
const labels = [
  "Hilo y talla comprobados",
  "Ya avisé a Loli",
  "Ya salió de Loli",
  "Recibido y revisado",
  "Ya avisé a Asun",
  "Bordado recogido",
  "Marcar como enviado",
  "Ya ha llegado",
];
function Action({
  order: o,
  now,
  busy,
  save,
  workshop,
  group: g,
}: Props & { group: ReturnType<typeof readyGroups>[number] }) {
  const [picked, pick] = useState(g.indices),
    [tracking, track] = useState("");
  const k = steps.indexOf(g.step),
    who = k === 1 ? "Loli" : k === 4 ? "Asun" : null;
  const send = k === 6,
    missing = picked.some((i) => !o.pairs[i].size.trim());
  const partial =
    send &&
    o.pairs.some(
      (p, i) => !p.sentOn && p.ship === g.day && !picked.includes(i),
    );
  async function mark() {
    if (
      (send || k === 7) &&
      !confirm(
        (send ? "¿Has enviado" : "¿Ha recibido el cliente") +
          " este paquete con " +
          summary(picked.map((i) => o.pairs[i])) +
          "?" +
          (partial ? " Quedarán más pares para otro envío." : ""),
      )
    )
      return;
    await save(advance(o, g.step, picked, now, tracking));
  }
  return (
    <div className={css.action}>
      <strong>
        {
          [
            "Comprobar el material",
            "Avisar a Loli",
            "Salida de Loli",
            "Revisar el tejido",
            "Avisar a Asun",
            "Recoger de Asun",
            "Enviar al cliente",
            "Comprobar la entrega",
          ][k]
        }{" "}
        · {pretty(g.day)}
      </strong>
      <p>{summary(g.indices.map((i) => o.pairs[i]))}</p>
      {g.indices.length > 1 && k !== 7 && (
        <details>
          <summary>
            Elegir pares ({picked.length} de {g.indices.length})
          </summary>
          {g.indices.map((i) => (
            <label key={i}>
              <input
                type="checkbox"
                checked={picked.includes(i)}
                onChange={(e) =>
                  pick(
                    e.target.checked
                      ? [...picked, i]
                      : picked.filter((x) => x !== i),
                  )
                }
              />{" "}
              Par {i + 1} · {o.pairs[i].model} {o.pairs[i].size}{" "}
              {o.pairs[i].note}
            </label>
          ))}
        </details>
      )}
      {missing ? (
        <p>Guarda la talla arriba para continuar.</p>
      ) : (
        <>
          {who && (
            <button
              disabled={busy}
              onClick={() =>
                workshop(
                  who,
                  monday(
                    who === "Loli"
                      ? o.pairs[g.indices[0]].knit
                      : o.pairs[g.indices[0]].stitchStart ||
                          o.pairs[g.indices[0]].stitch,
                  ),
                )
              }
            >
              Preparar mensaje para {who}
            </button>
          )}
          {send && (
            <>
              {partial && (
                <p>
                  Hay más pares previstos en este paquete. Espera para enviarlos
                  juntos o confirma un envío separado.
                </p>
              )}
              {!o.address ? (
                <p>Falta el destino. Anótalo en «Datos de entrega y precio».</p>
              ) : (
                <>
                  <p>Destino · {o.address}</p>
                  <label>
                    Seguimiento (opcional)
                    <input
                      value={tracking}
                      onChange={(e) => track(e.target.value)}
                    />
                  </label>
                </>
              )}
            </>
          )}
          {k === 7 && (
            <p>
              Paquete {o.pairs[picked[0]].parcel} ·{" "}
              {o.pairs[picked[0]].tracking}
            </p>
          )}
          <button
            className={css.main}
            disabled={busy || !picked.length || (send && !o.address)}
            onClick={mark}
          >
            {labels[k]}
            {g.indices.length > 1 ? " · " + picked.length : ""}
          </button>
        </>
      )}
    </div>
  );
}
export function Journey(props: Props) {
  const { order: o, save, busy, now } = props;
  const [editing, change] = useState(false);
  const total = amount(o),
    groups = readyGroups(o),
    [feedback, report] = useState("");
  const key = (p: Order["pairs"][number]) => JSON.stringify([p.model, p.price]);
  const prices = [...new Map(o.pairs.map((p) => [key(p), p])).values()];
  const sent = o.pairs.some((p) => p.sentOn);
  const phone = (o.phone || "").replace(/\D/g, "");
  return (
    <div className={css.journey}>
      <b>
        {groups.length
          ? "Siguiente paso"
          : o.paidOn
            ? "Entregado y cobrado"
            : "Entregado · Pendiente de cobro"}
      </b>
      {groups.map((g) => (
        <Action
          key={g.step + g.day + g.indices.join(",")}
          {...props}
          busy={busy || editing}
          group={g}
        />
      ))}
      <details
        open={
          (groups.some((g) => g.step === steps[6]) && !o.address) || undefined
        }
      >
        <summary>Datos de entrega y precio</summary>
        <form
          onChange={() => change(true)}
          key={JSON.stringify([
            o.phone,
            o.address,
            o.shipping,
            o.pairs.map((p) => p.price),
          ])}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              data = new FormData(form);
            const read = (k: string) => String(data.get(k) || "").trim();
            const number = (k: string) =>
              read(k) === "" ? undefined : Number(read(k));
            const next = {
              ...o,
              phone: read("phone"),
              address: sent ? o.address : read("address"),
              shipping: o.paidOn ? o.shipping : number("shipping"),
              pairs: o.pairs.map((p) => ({
                ...p,
                price: o.paidOn
                  ? p.price
                  : number("p" + prices.findIndex((x) => key(x) === key(p))),
              })),
            };
            if (await save(next)) {
              form.closest("details")?.removeAttribute("open");
              change(false);
              report("Datos guardados.");
            }
          }}
        >
          <label>
            Teléfono
            <input type="tel" name="phone" defaultValue={o.phone} />
          </label>
          <label>
            Dirección o recogida en mano
            <textarea name="address" defaultValue={o.address} readOnly={sent} />
          </label>
          {prices.map((p, i) => (
            <label key={key(p)}>
              Precio por par · {p.model} (€)
              <input
                type="number"
                step=".01"
                min="0"
                name={"p" + i}
                defaultValue={p.price}
                readOnly={!!o.paidOn}
              />
            </label>
          ))}
          <label>
            Portes del pedido (€) · 0 si están incluidos
            <input
              type="number"
              step=".01"
              min="0"
              name="shipping"
              defaultValue={o.shipping}
              readOnly={!!o.paidOn}
            />
          </label>
          <button disabled={busy}>Guardar datos</button>
        </form>
      </details>
      {editing ? (
        <p role="alert">Pulsa «Guardar datos» antes de continuar.</p>
      ) : (
        <>
          {total === null ? (
            <p>Falta indicar el precio o los portes para calcular el total.</p>
          ) : o.paidOn ? (
            <p>
              Cobrado · {euros(total)} · {pretty(o.paidOn)}
            </p>
          ) : (
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "¿Has recibido el pago completo de " +
                      euros(total) +
                      " de " +
                      o.client +
                      "?",
                  )
                )
                  save({ ...o, paidOn: now });
              }}
            >
              Anotar cobro de {euros(total)}
            </button>
          )}
          <details>
            <summary>Mensaje para el cliente</summary>
            <p style={{ whiteSpace: "pre-line" }}>{customerText(o)}</p>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(customerText(o));
                  report("Mensaje copiado.");
                } catch {
                  report("Selecciona el texto para copiarlo.");
                }
              }}
            >
              Copiar mensaje
            </button>
            {phone.length >= 9 && (
              <a
                target="_blank"
                rel="noreferrer"
                href={
                  "https://wa.me/" +
                  (phone.length === 9 ? "34" : "") +
                  phone +
                  "?text=" +
                  encodeURIComponent(customerText(o))
                }
              >
                Abrir en WhatsApp
              </a>
            )}
          </details>
          <div role="status">{feedback}</div>
          <Documents order={o} saveCodes={(factu) => save({ ...o, factu })} />
        </>
      )}
    </div>
  );
}
