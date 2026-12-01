import { handler } from "@/lib/api";
import { signOut } from "@/lib/auth";

export const POST = handler(
  async () => {
    await signOut();
    return Response.json({ ok: true });
  },
  { auth: false },
);
