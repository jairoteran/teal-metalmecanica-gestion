import Image from "next/image";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/auth";

const messages: Record<string, string> = {
  auth: "No se pudo comprobar el acceso. Solicita un nuevo enlace.",
  access: "Esta cuenta todavía no tiene permiso para entrar.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getCurrentUser()) redirect("/panel");
  const { error } = await searchParams;

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden bg-[#06141B] p-12 text-[#CCD0CF] lg:grid lg:grid-rows-[1fr_auto_1fr]">
        <div className="flex items-center justify-center">
          <Image
            src="/brand/teal-logo.png"
            alt="Logo de TEAL Metalmecanica"
            width={474}
            height={562}
            priority
            className="h-auto w-64 brightness-0 invert xl:w-72"
          />
        </div>
        <blockquote className="max-w-lg text-3xl font-extrabold leading-tight">
          “Cada trabajo, pago, gasto y fecha en su lugar.”
        </blockquote>
        <small className="self-end text-white/50">
          Administración segura para la metalmecánica familiar
        </small>
      </section>
      <section className="grid place-items-center bg-[var(--paper)]/60 p-6">
        <div className="card w-full max-w-md p-7">
          <div className="mb-6 lg:hidden">
            <Image
              src="/brand/teal-logo.png"
              alt="Logo de TEAL Metalmecanica"
              width={474}
              height={562}
              priority
              className="h-auto w-28"
            />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            Bienvenida, Margarita
          </h1>
          <p className="mb-7 mt-2 text-sm text-[var(--muted)]">
            Ingresa una vez y mantendremos tu sesión guardada.
          </p>
          <LoginForm initialError={error ? messages[error] ?? messages.auth : ""} />
          <p className="mt-6 rounded-xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)]">
            Tus datos se protegen con autenticación y políticas de acceso.
          </p>
        </div>
      </section>
    </main>
  );
}
