"use client";
import { useEffect, useState } from "react";

type P = { status: string; endsAt?: string | null; pausedAt?: string | null; endedAt?: string | null; durationDays?: number | null; grande?: boolean };
const pad = (n: number) => String(n).padStart(2, "0");
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long" });

/** Cuenta regresiva de un test: corre cada segundo mientras el test está en curso. */
export default function Cuenta({ status, endsAt, pausedAt, endedAt, durationDays, grande }: P) {
  const [ahora, setAhora] = useState<number | null>(null);
  useEffect(() => {
    setAhora(Date.now());
    if (status !== "running") return;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [status]);

  const cls = `cuenta${grande ? " cuenta-g" : ""}`;
  if (status === "ended") return <span className={`${cls} cuenta-off`}>{endedAt ? `Terminó el ${fecha(endedAt)}` : "Terminó"}</span>;
  if (status === "draft") {
    if (durationDays) return <span className={`${cls} cuenta-off`}>Dura {durationDays} días desde que se inicia</span>;
    if (endsAt) return <span className={`${cls} cuenta-off`}>Termina el {fecha(endsAt)}</span>;
    return <span className={`${cls} cuenta-off`}>Sin fecha de fin</span>;
  }
  if (!endsAt) return <span className={`${cls} cuenta-off`}>Sin fecha de fin</span>;

  const medir = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
  };
  if (status === "paused") {
    const quedan = new Date(endsAt).getTime() - (pausedAt ? new Date(pausedAt).getTime() : Date.now());
    const t = medir(quedan);
    return <span className={`${cls} cuenta-off`} title="La cuenta regresiva está congelada mientras el test está pausado.">Pausado · quedan {t.d} d {pad(t.h)}:{pad(t.m)}:{pad(t.s)}</span>;
  }
  if (ahora === null) return <span className={`${cls} cuenta-off`}>…</span>;
  const quedan = new Date(endsAt).getTime() - ahora;
  if (quedan <= 0) return <span className={`${cls} cuenta-lista`}>Listo para decidir</span>;
  const t = medir(quedan);
  const poco = quedan < 86400000;
  return (
    <span className={`${cls}${poco ? " cuenta-poco" : ""}`} role="timer" aria-label={`Quedan ${t.d} días, ${t.h} horas y ${t.m} minutos`}>
      <b>{t.d} d {pad(t.h)}:{pad(t.m)}:{pad(t.s)}</b>
      <small>Termina el {fecha(endsAt)}</small>
    </span>
  );
}
