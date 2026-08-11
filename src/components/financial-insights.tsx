"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  LoaderCircle,
  Sparkles,
} from "lucide-react";

type Result = {
  summary: string;
  insights: Array<{
    level: "warning" | "attention" | "good";
    title: string;
    detail: string;
  }>;
  source: "ai" | "local";
};

const styles = {
  warning: "border-[#7A3D44] bg-[#3A2025]",
  attention: "border-[var(--line)] bg-[var(--surface-muted)]",
  good: "border-[var(--line)] bg-[#1A3437]",
};

let pendingAnalysis: Promise<Result> | null = null;

function requestAnalysis() {
  if (!pendingAnalysis) {
    pendingAnalysis = fetch("/api/insights", { method: "POST" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error ?? "No se pudo realizar el análisis.");
        }
        return data as Result;
      })
      .finally(() => {
        pendingAnalysis = null;
      });
  }

  return pendingAnalysis;
}

export function FinancialInsights() {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    requestAnalysis()
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "No se pudo realizar el análisis.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card mt-5 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--surface-muted)] text-[var(--brand)]">
          <Sparkles size={21} />
        </span>
        <div>
          <h2 className="text-lg font-extrabold">Asistente de control</h2>
          <p className="text-sm text-[var(--muted)]">
            Revisa automáticamente gastos, cobros, ganancias estimadas y datos que podrían faltar.
          </p>
        </div>
      </div>

      {!result && !error && (
        <div className="mt-5 rounded-xl bg-[var(--surface-muted)] p-4">
          <p className="flex items-center gap-2 font-bold" role="status">
            <LoaderCircle className="animate-spin" size={18} />
            Revisando las cuentas automáticamente…
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            No necesitas presionar ningún botón.
          </p>
        </div>
      )}

      {error && (
        <p
          className="mt-4 rounded-xl border border-[#7A3D44] bg-[#3A2025] p-3 text-sm font-bold"
          role="alert"
        >
          {error}
        </p>
      )}

      {result && (
        <div className="mt-5">
          <div className="rounded-xl bg-[var(--surface-muted)] p-4">
            <p className="font-bold">{result.summary}</p>
            <small className="mt-1 block text-[var(--muted)]">
              {result.source === "ai"
                ? "Análisis automático generado con IA"
                : "Revisión automática local"}
            </small>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {result.insights.map((item, index) => {
              const Icon =
                item.level === "warning"
                  ? AlertTriangle
                  : item.level === "good"
                    ? CheckCircle2
                    : Lightbulb;
              return (
                <article
                  className={`rounded-xl border p-4 ${styles[item.level]}`}
                  key={`${item.title}-${index}`}
                >
                  <div className="flex gap-3">
                    <Icon className="mt-0.5 shrink-0" size={19} />
                    <div>
                      <h3 className="font-extrabold">{item.title}</h3>
                      <p className="mt-1 text-sm text-[var(--muted)]">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-[var(--muted)]">
            Las recomendaciones ayudan a revisar la información; confirma siempre los valores registrados.
          </p>
        </div>
      )}
    </section>
  );
}
