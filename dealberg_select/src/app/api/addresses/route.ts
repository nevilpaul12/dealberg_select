// /api/addresses                     the signed-in user's own address book
//   GET  — list (default first)
//   POST — add { type?, line1, line2?, landmark?, city, state, country?, pincode, isDefault? }
import { requireUser } from "@/server/auth/guards";
import { created, ok, parseBody, route } from "@/server/http";
import { createAddress, listAddresses } from "@/server/services/address";
import { createAddressSchema } from "@/server/validators/address";

export const GET = route(async () => {
  const user = await requireUser();
  return ok(await listAddresses(user.id));
});

export const POST = route(async (req) => {
  const user = await requireUser();
  const input = await parseBody(req, createAddressSchema);
  return created(await createAddress(user.id, input));
});
