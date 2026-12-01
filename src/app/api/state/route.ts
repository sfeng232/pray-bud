import { handler } from "@/lib/api";
import { pushAvailable } from "@/lib/push";
import { claudeAvailable } from "@/lib/scripture";
import { getStore } from "@/lib/store";

export const GET = handler(async () => {
  const state = await getStore().getState();
  return Response.json({ ...state, features: { claude: claudeAvailable(), push: pushAvailable() } });
});
