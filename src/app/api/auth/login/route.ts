import { NextResponse } from "next/server";
import { z } from "zod";
import { usernameToAuthEmail } from "@/domain/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  username: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(200),
});

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  const configuredEmail = process.env.ADMIN_LOGIN_EMAIL;
  const supabase = await createServerSupabaseClient();
  if (!parsed.success || !configuredEmail || !supabase) {
    return NextResponse.json(
      { error: "El inicio de sesión no está configurado." },
      { status: 503 },
    );
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: usernameToAuthEmail(parsed.data.username, configuredEmail),
    password: parsed.data.password,
  });
  if (error) {
    return NextResponse.json(
      { error: "Usuario o contraseña incorrectos." },
      { status: 401 },
    );
  }

  return NextResponse.json({ ok: true });
}
