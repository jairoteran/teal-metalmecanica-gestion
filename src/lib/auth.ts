import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isE2EFixtureMode } from "@/lib/runtime";

export type AppRole = "admin" | "operator";
export type CurrentUser = { id: string; name: string; role: AppRole };

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    if (!isE2EFixtureMode) return null;
    return { id: "00000000-0000-0000-0000-000000000001", name: "Margarita", role: "admin" };
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("full_name, role, active").eq("id", user.id).maybeSingle();
  if (!data?.active) return null;
  return { id: user.id, name: data.full_name ?? user.email ?? "Usuario", role: data.role === "admin" ? "admin" : "operator" };
}

export async function requireUser(role?: AppRole) {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion");
  if (role && user.role !== role) redirect("/sin-permiso");
  return user;
}
