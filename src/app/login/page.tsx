import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { isSignedIn } from "@/lib/auth";

export const metadata = { title: "Sign in · PrayBud" };

export default async function Login() {
  if (await isSignedIn()) redirect("/");
  return (
    <div className="login">
      <LoginForm />
    </div>
  );
}
