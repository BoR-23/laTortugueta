"use client";

import { useRef, useState } from "react";
import { orderTitle, pretty, type Order, type Pair } from "./plan";
import {
  articleKey,
  description,
  receiptTotal,
  shipments,
  trialFiles,
  type Codes,
} from "./documentData";
import css from "./agenda.module.css";

type Props = { order: Order; saveCodes: (codes: Codes) => Promise<boolean> };
const money = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
});

function download(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: "application/octet-stream" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function Trial({ order, saveCodes }: Props) {
  const [codes, setCodes] = useState<Codes>(
    order.factu ?? { series: "", number: "", customer: "", articles: {} },
  );
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const articles = new Map(
    order.pairs.map((pair) => [articleKey(pair), description(pair)]),
  );
  let files, error;
  try {
    files = trialFiles(order, codes);
  } catch (e) {
    error = e instanceof Error ? e.message : "Revisa los datos del pedido.";
  }
  async function remember() {
    setSaving(true);
    try {
      setStatus(
        (await saveCodes(codes))
          ? "Códigos guardados."
          : "No se han guardado los códigos.",
      );
    } catch {
      setStatus("No se han guardado los códigos.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <details>
      <summary>Visual Factu · Ensayo de pedido</summary>
      <p className={css.warn}>
        Solo para una empresa de prueba aislada. Comprueba la estructura y los
        duplicados por empresa, ejercicio, clase V, tipo P, serie y número. La
        descarga no envía datos a Visual Factu.
      </p>
      <small>
        Referencia del taller · {order.reference || "Falta la referencia"} ·{" "}
        {order.created ? pretty(order.created) : "Falta la fecha de alta"}
      </small>
      <fieldset disabled={saving} onChange={() => setStatus("")}>
        <div className={css.grid}>
          <label>
            Serie de ensayo
            <input
              value={codes.series}
              onChange={(e) => setCodes({ ...codes, series: e.target.value })}
            />
          </label>
          <label>
            Número de ensayo
            <input
              inputMode="numeric"
              value={codes.number}
              onChange={(e) => setCodes({ ...codes, number: e.target.value })}
            />
          </label>
          <label>
            Código de cliente
            <input
              value={codes.customer}
              onChange={(e) => setCodes({ ...codes, customer: e.target.value })}
            />
          </label>
        </div>
        {[...articles].map(([key, title]) => (
          <label key={key}>
            Código de artículo · {title}
            <input
              value={codes.articles[key] ?? ""}
              onChange={(e) =>
                setCodes({
                  ...codes,
                  articles: { ...codes.articles, [key]: e.target.value },
                })
              }
            />
          </label>
        ))}
        <button type="button" onClick={remember}>
          Recordar códigos en este pedido
        </button>
      </fieldset>
      <small role="status">{status}</small>
      <small>
        Dos ficheros de ensayo en Windows-1252, sin precios, impuestos ni
        descuentos. Confirma los códigos y las tarifas antes de probar la
        importación.
      </small>
      {files ? (
        <Downloads files={files} number={codes.number.trim()} />
      ) : (
        <small>{error}</small>
      )}
    </details>
  );
}

function Downloads({
  files,
  number,
}: {
  files: ReturnType<typeof trialFiles>;
  number: string;
}) {
  return (
    <>
      <button
        type="button"
        onClick={() =>
          download(files.header, "ensayo-" + number + "-cabecera.txt")
        }
      >
        Descargar cabecera
      </button>
      <button
        type="button"
        onClick={() =>
          download(files.lines, "ensayo-" + number + "-lineas.txt")
        }
      >
        Descargar líneas
      </button>
    </>
  );
}

function Sheet({ order, shipment }: { order: Order; shipment?: Pair[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const total = receiptTotal(order);
  if (!shipment && total === null) return null;
  const first = shipment?.[0];
  const title = first
    ? ["Albarán", pretty(first.sentOn!), first.parcel || first.tracking]
        .filter(Boolean)
        .join(" · ")
    : "Recibo de pago";
  const pairs = shipment ?? order.pairs;
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()}>
        {title}
      </button>
      <dialog ref={dialog} className={css.sheet} aria-label={title}>
        <strong>LA TORTUGUETA · {title}</strong>
        <h2>{orderTitle(order)}</h2>
        {first && (
          <>
            <div style={{ whiteSpace: "pre-line" }}>
              {order.address || "Sin dirección anotada"}
            </div>
            {first.tracking && first.parcel && (
              <div>Seguimiento · {first.tracking}</div>
            )}
          </>
        )}
        {pairs.map((pair, i) => (
          <p key={i}>
            {i + 1}. {description(pair)}
            {!shipment && " · " + money.format(pair.price!)}
          </p>
        ))}
        <strong>
          {pairs.length === 1 ? "1 par" : pairs.length + " pares"}
        </strong>
        {!shipment && total !== null && (
          <p>
            Portes · {money.format(order.shipping!)}
            <br />
            <strong>Importe recibido · {money.format(total)}</strong>
            <br />
            Pago registrado el {pretty(order.paidOn!)}
          </p>
        )}
        <small>
          {shipment
            ? "Documento de salida del taller. No acredita pago ni entrega."
            : "Justificante de pago. No sustituye a la factura."}
        </small>
        <button
          type="button"
          className={css.main}
          onClick={() => window.print()}
        >
          Imprimir o guardar PDF
        </button>
        <button type="button" onClick={() => dialog.current?.close()}>
          Cerrar
        </button>
      </dialog>
    </>
  );
}

export function Documents(props: Props) {
  const { order } = props;
  const groups = shipments(order);
  return (
    <details>
      <summary>Albaranes, recibo y Visual Factu</summary>
      {groups.length ? (
        groups.map((group, i) => (
          <Sheet order={order} key={i} shipment={group} />
        ))
      ) : (
        <small>El albarán estará disponible al registrar la salida.</small>
      )}
      {receiptTotal(order) !== null ? (
        <Sheet order={order} />
      ) : (
        <small>
          {order.paidOn
            ? "Para emitir el recibo, completa los precios y los portes (0 si son gratuitos)."
            : "El recibo estará disponible al registrar el pago."}
        </small>
      )}
      <Trial key={order.id} {...props} />
    </details>
  );
}
