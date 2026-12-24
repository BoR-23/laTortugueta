import type { createSupabaseServerClient } from "@/lib/supabaseClient";
import { referenceNumber } from "./plan";
export async function salesNumbers(
  db: ReturnType<typeof createSupabaseServerClient>,
) {
  const numbers = new Set<number>();
  for (let start = 0; ; start += 500) {
    const { data, error } = await db
      .from("sales")
      .select("order_id")
      .order("id")
      .range(start, start + 499);
    if (error || !data) return null;
    for (const row of data) {
      const n = referenceNumber(row.order_id);
      if (n >= 1 && n <= 9999999) numbers.add(n);
    }
    if (data.length < 500) return [...numbers];
  }
}
