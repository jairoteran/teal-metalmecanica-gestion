import { PageFrame } from "@/components/page-frame";
import { PasskeySettings } from "@/components/passkey-settings";
import { SignOutButton } from "@/components/sign-out-button";

export default function SettingsPage() {
  return (
    <PageFrame
      title="Configuración"
      description="Preferencias generales de la aplicación."
    >
      <div className="card mx-auto w-full max-w-2xl p-5">
        <h2 className="font-extrabold">Zona y moneda</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          USD · America/Guayaquil · español (Ecuador)
        </p>
        <PasskeySettings />
        <div className="mt-5 border-t border-[var(--line)] pt-5">
          <h2 className="font-extrabold">Sesión en este dispositivo</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            La sesión permanece guardada para que no tengas que ingresar cada vez.
          </p>
          <SignOutButton />
        </div>
      </div>
    </PageFrame>
  );
}
