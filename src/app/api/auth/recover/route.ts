import { NextResponse } from "next/server";
import { z } from "zod";
import { usernameToAuthEmail } from "@/domain/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const recoverySchema = z.object({ username: z.string().trim().min(2).max(120) });

export async function POST(request: Request) {
  const parsed = recoverySchema.safeParse(await request.json().catch(() => null));
  const configuredEmail = process.env.ADMIN_LOGIN_EMAIL;
  const supabase = await createServerSupabaseClient();
  if (!parsed.success) {
    return NextResponse.json({ error: "Escribe un usuario válido." }, { status: 400 });
  }
  if (!configuredEmail) {
    return NextResponse.json(
      { error: "Falta configurar el usuario del sistema." },
      { status: 503 },
    );
  }
  if (!supabase) {
    return NextResponse.json(
      { error: "Falta configurar la conexión con Supabase." },
      { status: 503 },
    );
  }

  const origin = new URL(request.url).origin;
  const { error } = await supabase.auth.resetPasswordForEmail(
    usernameToAuthEmail(parsed.data.username, configuredEmail),
    { redirectTo: `${origin}/auth/callback?next=/actualizar-clave` },
  );
  if (error) {
    return NextResponse.json(
      { error: "No se pudo enviar el correo de recuperación." },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true });
}
