"use server";
import { salesAccess } from "@/lib/salesAccess";
import { createSupabaseServerClient } from "@/lib/supabaseClient";
import { salesNumbers } from "./references";
import { referenceNumber, type Book } from "./plan";
export async function saveBook(body: Book, version: number) {
  if (
    !(await salesAccess()) ||
    !Array.isArray(body.orders) ||
    !Array.isArray(body.closed) ||
    !Number.isInteger(version)
  )
    return false;
  const db = createSupabaseServerClient();
  const { data: current } = await db
    .from("workshop_book")
    .select("body")
    .eq("id", 1)
    .eq("version", version)
    .maybeSingle();
  if (!current) return false;
  const previous = new Map(
    (current.body as Book).orders.map((o) => [o.id, o.reference]),
  );
  const refs = body.orders.filter((o) => !o.pairs[0]?.stage && o.reference);
  if (
    new Set(refs.map((o) => referenceNumber(o.reference))).size !== refs.length
  )
    return false;
  const changed = refs.filter((o) => previous.get(o.id) !== o.reference);
  if (changed.length) {
    const used = await salesNumbers(db);
    if (
      !used ||
      changed.some((o) => used.includes(referenceNumber(o.reference)))
    )
      return false;
  }
  const { data } = await db
    .from("workshop_book")
    .update({ body, version: version + 1 })
    .eq("id", 1)
    .eq("version", version)
    .select("version")
    .maybeSingle();
  return data?.version === version + 1;
}
