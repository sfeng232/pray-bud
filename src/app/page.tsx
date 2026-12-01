import { redirect } from "next/navigation";
import { App } from "@/components/App";
import { isSignedIn } from "@/lib/auth";

export default async function Home() {
  if (!(await isSignedIn())) redirect("/login");
  return <App vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />;
}
