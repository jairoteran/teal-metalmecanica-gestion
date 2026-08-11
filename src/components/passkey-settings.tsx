"use client";

import { useState } from "react";
import { Fingerprint } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export function PasskeySettings() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function register() {
    setBusy(true);
    setMessage("");
    if (!("PublicKeyCredential" in window)) {
      setMessage("Este dispositivo o navegador no admite esta función.");
      setBusy(false);
      return;
    }
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setMessage("El inicio de sesión todavía no está configurado.");
      setBusy(false);
      return;
    }
    const { error } = await supabase.auth.registerPasskey();
    setMessage(
      error
        ? "No se pudo activar. Revisa que Passkeys esté habilitado en Supabase o inténtalo nuevamente."
        : "Listo. Ya puedes entrar usando la huella, Face ID o PIN de este dispositivo.",
    );
    setBusy(false);
  }

  return (
    <div className="mt-5 border-t border-[var(--line)] pt-5 md:hidden">
      <h2 className="flex items-center gap-2 font-extrabold">
        <Fingerprint size={20} /> Huella o Face ID
      </h2>
      <p className="mt-2 text-sm text-[var(--muted)]">
        Actívalo una sola vez para entrar sin escribir la contraseña. También puede usar el PIN del dispositivo.
      </p>
      <button
        type="button"
        className="btn-primary mt-4"
        disabled={busy}
        onClick={register}
      >
        <Fingerprint size={18} />
        {busy ? "Activando…" : "Activar huella o Face ID"}
      </button>
      {message && (
        <p className="mt-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm" role="status">
          {message}
        </p>
      )}
      <p className="mt-3 text-xs text-[var(--muted)]">
        TEAL no recibe ni guarda tu huella o rostro; esa comprobación permanece en el dispositivo.
      </p>
    </div>
  );
}
