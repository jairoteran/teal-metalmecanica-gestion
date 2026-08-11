"use client";

import { useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type BusyMethod = "password" | "passkey" | null;

export function LoginForm({ initialError = "" }: { initialError?: string }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [busyMethod, setBusyMethod] = useState<BusyMethod>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusyMethod("password");
    setError("");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(result.error ?? "Usuario o contraseña incorrectos.");
      setBusyMethod(null);
      return;
    }
    window.location.href = "/panel";
  }

  async function continueWithPasskey() {
    setBusyMethod("passkey");
    setError("");
    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setError("El inicio de sesión todavía no está configurado.");
      setBusyMethod(null);
      return;
    }
    if (!("PublicKeyCredential" in window)) {
      setError("Este dispositivo no permite entrar con huella o Face ID.");
      setBusyMethod(null);
      return;
    }
    const { error: signInError } = await supabase.auth.signInWithPasskey();
    if (signInError) {
      setError("No encontramos una huella o Face ID registrado. Entra con tu usuario y actívalo en Configuración.");
      setBusyMethod(null);
      return;
    }
    window.location.href = "/panel";
  }

  async function recoverPassword() {
    if (!username) {
      setError("Escribe tu usuario para continuar.");
      return;
    }
    const response = await fetch("/api/auth/recover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username }),
    });
    const result = (await response.json()) as { error?: string };
    setError(response.ok ? "Revisa el correo registrado para continuar." : result.error ?? "No se pudo enviar el correo de recuperación.");
  }

  const busy = busyMethod !== null;

  return (
    <div className="space-y-5">
      <button
        type="button"
        className="btn-secondary flex w-full justify-center md:hidden"
        disabled={busy}
        onClick={continueWithPasskey}
      >
        <span className="text-xl" aria-hidden="true">◉</span>
        {busyMethod === "passkey" ? "Comprobando…" : "Entrar con huella o Face ID"}
      </button>

      <div className="flex items-center gap-3 text-xs font-bold text-[var(--muted)] md:hidden">
        <span className="h-px flex-1 bg-[var(--line)]" />
        O usa tu usuario y contraseña
        <span className="h-px flex-1 bg-[var(--line)]" />
      </div>

      <form className="space-y-4" onSubmit={submit}>
        <label className="block">
          <span className="label mb-1 block">Usuario</span>
          <input
            suppressHydrationWarning
            className="field"
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Margarita68"
          />
        </label>
        <label className="block">
          <span className="label mb-1 block">Contraseña</span>
          <input
            suppressHydrationWarning
            className="field"
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-sm"
          >
            {error}
          </p>
        )}
        <button className="btn-primary w-full justify-center" disabled={busy}>
          {busyMethod === "password" ? "Ingresando…" : "Iniciar sesión"}
        </button>
        <button
          type="button"
          className="w-full text-sm font-bold text-[var(--brand)]"
          onClick={recoverPassword}
        >
          Cambiar o recuperar contraseña
        </button>
      </form>

      <p className="text-center text-xs text-[var(--muted)]">
        La sesión queda guardada en este dispositivo hasta que cierres sesión.
      </p>
    </div>
  );
}
