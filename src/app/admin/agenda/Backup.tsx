"use client";

import React, { useState } from "react";
import { makeBackup, maxBackupBytes, readBackup } from "./backupData";
import type { Book } from "./plan";
import css from "./agenda.module.css";

function Counts({ book }: { book: Book }) {
  const slips = book.orders.filter((o) => o.pairs[0].stage).length;
  const count = (n: number, label: string) =>
    n + " " + label + (n === 1 ? "" : "s");
  return (
    <p>
      {[
        count(book.orders.length - slips, "pedido"),
        count(slips, "apunte") + " de taller",
        count(book.inquiries?.length ?? 0, "consulta"),
        count(Object.keys(book.stock ?? {}).length, "hilo"),
        count(book.closed.length, "semana") +
          (book.closed.length === 1 ? " cerrada" : " cerradas"),
      ].join(" · ")}
    </p>
  );
}

export function Backup({
  book,
  busy,
  restore,
}: {
  book: Book;
  busy: boolean;
  restore: (next: Book) => Promise<boolean>;
}) {
  const [copy, setCopy] = useState<ReturnType<typeof readBackup>>();
  const [processing, setProcessing] = useState(false);
  const [notice, setNotice] = useState("");
  const disabled = busy || processing;

  function download() {
    const blob = new Blob([makeBackup(book)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download =
      "agenda-tortugueta-" +
      new Date().toISOString().replace(/[:.]/g, "-") +
      ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  async function review(file: File) {
    setCopy(undefined);
    setProcessing(true);
    setNotice("");
    try {
      if (file.size > maxBackupBytes) {
        setNotice("El archivo supera el límite de 16 MB.");
        return;
      }
      setCopy(readBackup(await file.text()));
    } catch {
      setNotice(
        "No se pudo leer la copia. Elige un archivo JSON completo descargado desde esta agenda.",
      );
    } finally {
      setProcessing(false);
    }
  }

  async function replace() {
    if (
      disabled ||
      !copy ||
      !confirm(
        "¿Sustituir toda la agenda actual por esta copia? Se perderán los cambios posteriores a la copia.",
      )
    )
      return;
    setProcessing(true);
    try {
      if (await restore(copy.book)) {
        setCopy(undefined);
        setNotice("Copia restaurada. Puedes deshacer el último cambio.");
      } else {
        setNotice(
          "No se ha podido guardar la copia. Revisa la agenda antes de volver a intentarlo.",
        );
      }
    } catch {
      setNotice("No se pudo confirmar la restauración. Comprueba la agenda.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <details>
      <summary>Copia de seguridad</summary>
      <p>
        La copia incluye los datos de clientes sin cifrar. Guárdala en un lugar
        privado.
      </p>
      <button type="button" disabled={disabled} onClick={download}>
        Descargar copia completa
      </button>
      <label>
        Revisar una copia para restaurarla
        <input
          type="file"
          accept=".json,application/json"
          disabled={disabled}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void review(file);
          }}
        />
      </label>
      {copy && (
        <div className={css.notice} aria-live="polite">
          <strong>Agenda actual</strong>
          <Counts book={book} />
          <strong>
            Copia del {new Date(copy.savedAt).toLocaleString("es-ES")}
          </strong>
          <Counts book={copy.book} />
          <p>
            La copia sustituirá todos los datos. Descarga primero la agenda
            actual si quieres conservarla.
          </p>
          <button type="button" disabled={disabled} onClick={replace}>
            Restaurar esta copia
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setCopy(undefined);
              setNotice("");
            }}
          >
            Cancelar
          </button>
        </div>
      )}
      <p role="status">{notice}</p>
    </details>
  );
}

export default Backup;
