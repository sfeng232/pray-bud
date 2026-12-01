import { z } from "zod";
import { body, handler, HttpError } from "@/lib/api";
import { passwordMatches, signIn } from "@/lib/auth";

export const POST = handler(
  async (req: Request) => {
    const { password } = await body(req, z.object({ password: z.string().max(200) }));
    if (!passwordMatches(password)) {
      await new Promise((r) => setTimeout(r, 800)); // slows down guessing
      throw new HttpError(401, "That password isn't right.");
    }
    await signIn();
    return Response.json({ ok: true });
  },
  { auth: false },
);
