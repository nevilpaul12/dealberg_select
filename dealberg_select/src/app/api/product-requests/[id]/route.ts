// /api/product-requests/:id
//   GET   — one request (same visibility as the list)
//   PATCH — { status?, adminNote? }   SUPER_ADMIN. DECLINED needs an adminNote saying why.
import { requireRole, requireUser } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { getProductRequest, updateProductRequest } from "@/server/services/support";
import { updateProductRequestSchema } from "@/server/validators/support";

type Ctx = RouteContext<"/api/product-requests/[id]">;

export const GET = route(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  return ok(await getProductRequest(user, parseId((await ctx.params).id, "Product request")));
});

export const PATCH = route(async (req, ctx: Ctx) => {
  const admin = await requireRole("SUPER_ADMIN");
  const id = parseId((await ctx.params).id, "Product request");
  return ok(await updateProductRequest(admin, id, await parseBody(req, updateProductRequestSchema)));
});
