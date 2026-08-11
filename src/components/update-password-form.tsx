"use client";

import { useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export function UpdatePasswordForm() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage("");
    if (password !== confirmation) {
      setMessage("Las contraseñas no coinciden.");
      return;
    }
    setBusy(true);
    const supabase = createBrowserSupabaseClient();
    const { error } = supabase
      ? await supabase.auth.updateUser({ password })
      : { error: new Error("Supabase no configurado") };
    if (error) {
      setMessage("No se pudo cambiar la contraseña. Solicita un nuevo enlace.");
      setBusy(false);
      return;
    }
    window.location.href = "/panel";
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={submit}>
      <label className="block">
        <span className="label mb-1 block">Nueva contraseña</span>
        <input
          className="field"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <label className="block">
        <span className="label mb-1 block">Repite la contraseña</span>
        <input
          className="field"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      </label>
      {message && (
        <p className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm" role="alert">
          {message}
        </p>
      )}
      <button className="btn-primary w-full justify-center" disabled={busy}>
        {busy ? "Guardando…" : "Guardar nueva contraseña"}
      </button>
    </form>
  );
}
