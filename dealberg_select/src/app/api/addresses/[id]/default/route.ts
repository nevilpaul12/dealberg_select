// POST /api/addresses/:id/default    make this my default address (unsets the old one)
import { requireUser } from "@/server/auth/guards";
import { ok, parseId, route } from "@/server/http";
import { setDefaultAddress } from "@/server/services/address";

export const POST = route(async (_req, ctx: RouteContext<"/api/addresses/[id]/default">) => {
  const user = await requireUser();
  return ok(await setDefaultAddress(user.id, parseId((await ctx.params).id, "Address")));
});
