import { getServerSession } from "next-auth";
import { authOptions } from "./auth";

// Preview builds must never read or write the live sales ledger.
export const isPreview = () =>
  ["deploy-preview", "branch-deploy"].includes(process.env.CONTEXT ?? "") ||
  process.env.TALLER_BUILD_DEMO === "1" || process.env.TALLER_DEMO === "1";

export async function salesAccess() {
  if (isPreview()) return false;
  const session = await getServerSession(authOptions);
  return session?.user?.role === "admin";
}
