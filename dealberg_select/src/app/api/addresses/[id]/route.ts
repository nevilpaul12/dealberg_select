// /api/addresses/:id                 own addresses only (anyone else's → 404)
//   PATCH  — edit; if an order already shipped here, a new copy is saved and the order keeps the original
//   DELETE — remove from the address book (kept in the DB if an order used it)
import { requireUser } from "@/server/auth/guards";
import { ok, parseBody, parseId, route } from "@/server/http";
import { deleteAddress, updateAddress } from "@/server/services/address";
import { updateAddressSchema } from "@/server/validators/address";

type Ctx = RouteContext<"/api/addresses/[id]">;

export const PATCH = route(async (req, ctx: Ctx) => {
  const user = await requireUser();
  const id = parseId((await ctx.params).id, "Address");
  const input = await parseBody(req, updateAddressSchema);
  return ok(await updateAddress(user.id, id, input));
});

export const DELETE = route(async (_req, ctx: Ctx) => {
  const user = await requireUser();
  await deleteAddress(user.id, parseId((await ctx.params).id, "Address"));
  return ok({ deleted: true });
});
