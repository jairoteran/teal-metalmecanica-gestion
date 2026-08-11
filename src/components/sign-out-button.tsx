"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export function SignOutButton() {
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    const supabase = createBrowserSupabaseClient();
    if (supabase) await supabase.auth.signOut();
    window.location.href = "/iniciar-sesion";
  }

  return (
    <button
      type="button"
      className="btn-secondary mt-5"
      disabled={busy}
      onClick={signOut}
    >
      <LogOut size={18} />
      {busy ? "Cerrando…" : "Cerrar sesión"}
    </button>
  );
}
