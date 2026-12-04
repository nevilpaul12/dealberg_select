// GET /api/wallet — my wallet balance and its last 50 movements.
import { requireUser } from "@/server/auth/guards";
import { ok, route } from "@/server/http";
import { getWallet } from "@/server/services/wallet";

export const GET = route(async () => ok(await getWallet(await requireUser())));
