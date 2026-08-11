import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function loginError(origin: string, code: "auth" | "access") {
  return NextResponse.redirect(
    new URL(`/iniciar-sesion?error=${code}`, origin),
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const destination =
    url.searchParams.get("next") === "/actualizar-clave"
      ? "/actualizar-clave"
      : "/panel";
  const supabase = await createServerSupabaseClient();
  if (!code || !supabase) return loginError(url.origin, "auth");

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return loginError(url.origin, "auth");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return loginError(url.origin, "auth");

  const { data: profile } = await supabase
    .from("profiles")
    .select("active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.active) {
    await supabase.auth.signOut();
    return loginError(url.origin, "access");
  }

  return NextResponse.redirect(new URL(destination, url.origin));
}
