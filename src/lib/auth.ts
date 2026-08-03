import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type AppRole = "admin" | "operator";
export type CurrentUser = { id: string; name: string; role: AppRole; demo: boolean };

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    if (process.env.NEXT_PUBLIC_DEMO_MODE === "false") return null;
    return { id: "00000000-0000-0000-0000-000000000001", name: "Rosa Administradora", role: "admin", demo: true };
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("full_name, role").eq("id", user.id).single();
  return { id: user.id, name: data?.full_name ?? user.email ?? "Usuario", role: data?.role === "operator" ? "operator" : "admin", demo: false };
}

export async function requireUser(role?: AppRole) {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion");
  if (role && user.role !== role) redirect("/sin-permiso");
  return user;
}
