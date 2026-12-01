import { iconImage } from "@/lib/icon-image";

// Install icons for the web app manifest: /icons/192 and /icons/512.
export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const size = Number((await ctx.params).size);
  if (size !== 192 && size !== 512) return new Response("Not found", { status: 404 });
  return iconImage(size);
}
