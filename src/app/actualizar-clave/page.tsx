import { redirect } from "next/navigation";
import { UpdatePasswordForm } from "@/components/update-password-form";
import { getCurrentUser } from "@/lib/auth";

export default async function UpdatePasswordPage() {
  if (!(await getCurrentUser())) redirect("/iniciar-sesion");

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <section className="card w-full max-w-md p-7">
        <h1 className="text-2xl font-extrabold">Crear nueva contraseña</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Escribe una contraseña de al menos ocho caracteres.
        </p>
        <UpdatePasswordForm />
      </section>
    </main>
  );
}
