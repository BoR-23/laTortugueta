"use server";
import { salesAccess } from "@/lib/salesAccess";
import { createSupabaseServerClient } from "@/lib/supabaseClient";
import type { Book } from "./plan";
export async function saveBook(body: Book, version: number) {
  if (
    !(await salesAccess()) ||
    !Array.isArray(body.orders) ||
    !Array.isArray(body.closed) ||
    !Number.isInteger(version)
  )
    return false;
  const { data } = await createSupabaseServerClient()
    .from("workshop_book")
    .update({ body, version: version + 1 })
    .eq("id", 1)
    .eq("version", version)
    .select("version")
    .maybeSingle();
  return data?.version === version + 1;
}
