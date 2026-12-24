import { redirect } from "next/navigation";
import { isPreview, salesAccess } from "@/lib/salesAccess";
import { createSupabaseServerClient } from "@/lib/supabaseClient";
import { salesNumbers } from "./references";
import Agenda from "./Agenda";
import { empty } from "./plan";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Agenda del taller",
  robots: { index: false, follow: false },
};
export default async function Page() {
  const demo = isPreview();
  if (!demo && !(await salesAccess())) redirect("/admin");
  if (demo) {
    const dir = path.join(process.cwd(), "data/products");
    const models = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".md"))
      .map((f) => matter(fs.readFileSync(path.join(dir, f), "utf8")).data)
      .map((p) => ({
        name: String(p.name),
        embroidered: /broda|borda/i.test([p.category, p.tags].join(" ")),
      }));
    return <Agenda models={models} initial={empty} version={0} demo />;
  }
  const db = createSupabaseServerClient();
  const [catalog, agenda, numbers] = await Promise.all([
    db.from("products").select("name,tags,price").order("name"),
    db.from("workshop_book").select("body,version").eq("id", 1).single(),
    salesNumbers(db),
  ]);
  if (!numbers || !catalog.data || !agenda.data)
    return (
      <p className="p-8">
        No se pudo abrir la agenda. No reserves hasta recuperar los datos.
      </p>
    );
  return (
    <Agenda
      models={catalog.data.map((p) => ({
        name: p.name,
        price: p.price ?? undefined,
        embroidered: /broda|borda/i.test(String(p.tags)),
      }))}
      initial={agenda.data.body}
      version={agenda.data.version}
      salesNumbers={numbers}
      demo={false}
    />
  );
}
