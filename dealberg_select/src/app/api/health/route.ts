// GET /api/health — confirms the app can reach the database and the products API.
// A file named route.ts under app/ becomes an API endpoint; the folder path is the URL.
import { getCatalog } from "@/server/catalog";
import { prisma } from "@/server/db";

export async function GET() {
  const [{ now }] = await prisma.$queryRaw<{ now: Date }[]>`SELECT now()`;
  const counts = { organizations: await prisma.organization.count(), users: await prisma.user.count() };
  const catalog = await getCatalog()
    .then((c) => ({ status: "ok", products: c.products.length, snapshotAgeSeconds: Math.round((Date.now() - c.builtAt) / 1000) }))
    .catch(() => ({ status: "unavailable" }));
  return Response.json({ status: "ok", dbTime: now, counts, catalog });
}
