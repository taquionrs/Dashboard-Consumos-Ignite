"use server";
import { redirect } from "next/navigation";
import { landingBySlug, slotOf } from "@/lib/web/catalog";
import { createExperiment, deleteDraft, getExperiment, setStatus, updateExperiment } from "@/lib/web/store";
import { calcularResultado } from "@/lib/web/resultados";
import type { ResultadoFinal, Status } from "@/lib/web/types";

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const fail = (path: string, msg: string): never => redirect(`${path}?error=${encodeURIComponent(msg)}`);

export async function crearTest(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const landing = String(formData.get("landing") || "");
  const slotKey = String(formData.get("slot") || "");
  const valueB = String(formData.get("valueB") || "").replace(/\r/g, "").trim();
  const hypothesis = String(formData.get("hypothesis") || "").trim();
  const [goalEvent, goalTarget] = String(formData.get("goal") || "").split("|");
  const shareB = Math.min(90, Math.max(10, Number(formData.get("shareB")) || 50));
  const duracion = String(formData.get("duracion") || "14");
  const fechaFin = String(formData.get("fechaFin") || "");

  const L = landingBySlug(landing);
  const S = slotOf(landing, slotKey);
  if (!name) fail("/web/tests/nuevo", "Poné un nombre al test.");
  if (!L || !S) fail("/web/tests/nuevo", "Elegí la landing y qué querés probar.");
  if (!valueB) fail("/web/tests/nuevo", "Escribí cómo se vería la versión B.");
  if (!goalEvent) fail("/web/tests/nuevo", "Elegí qué querés mejorar.");
  if (valueB === S!.default) fail("/web/tests/nuevo", "La versión B es igual a la original. Cambiala para que haya algo que comparar.");

  // Duración: 7, 14, 21 o 28 días desde que se inicia, o una fecha de fin elegida.
  let duration_days: number | null = null;
  let ends_at: string | null = null;
  if (duracion === "fecha") {
    if (fechaFin.length !== 10 || fechaFin[4] !== "-" || fechaFin[7] !== "-") fail("/web/tests/nuevo", "Elegí la fecha en la que tiene que terminar el test.");
    const fin = new Date(fechaFin + "T23:59:59-03:00");
    if (Number.isNaN(fin.getTime()) || fin.getTime() <= Date.now() + 3600000) fail("/web/tests/nuevo", "La fecha de fin tiene que ser posterior a hoy.");
    ends_at = fin.toISOString();
  } else {
    duration_days = [7, 14, 21, 28].includes(Number(duracion)) ? Number(duracion) : 14;
  }

  let id = "";
  try {
    const e = await createExperiment({
      key: `${slug(name) || "test"}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      landing,
      slot: slotKey,
      hypothesis: hypothesis || null,
      goal_event: goalEvent,
      goal_target: goalTarget || null,
      duration_days,
      ends_at,
      variants: [
        { name: "A", value: S!.default, weight: 100 - shareB },
        { name: "B", value: valueB, weight: shareB },
      ],
    });
    id = e.id;
  } catch (err) {
    fail("/web/tests/nuevo", (err as Error).message);
  }
  redirect(`/web/tests/${id}`);
}

export async function cambiarEstado(formData: FormData) {
  const id = String(formData.get("id"));
  const status = String(formData.get("status")) as Status;
  const winner = String(formData.get("winner") || "") || null;
  try {
    // Al terminar, se guarda el resultado final tal como se ve en ese momento. Si el cálculo falla, el test igual termina (se puede guardar después).
    let resultado: ResultadoFinal | undefined;
    if (status === "ended") {
      const exp = await getExperiment(id);
      if (exp?.started_at) {
        try { resultado = await calcularResultado({ ...exp, ended_at: new Date().toISOString() }, winner); } catch { resultado = undefined; }
      }
    }
    await setStatus(id, status, winner, resultado ? { resultado } : {});
  } catch (err) {
    fail(`/web/tests/${id}`, (err as Error).message);
  }
  redirect(`/web/tests/${id}`);
}

/** Para tests terminados antes de que existiera el guardado: calcula el resultado con los eventos y lo deja guardado. */
export async function guardarResultado(formData: FormData) {
  const id = String(formData.get("id"));
  const volver = String(formData.get("volver") || "") === "historial" ? "/web/tests/historial" : `/web/tests/${id}`;
  try {
    const exp = await getExperiment(id);
    if (!exp || exp.status !== "ended") throw new Error("Solo se guarda el resultado de un test terminado.");
    if (!exp.started_at) throw new Error("Este test nunca se inició: no hay resultado para guardar.");
    const resultado = await calcularResultado(exp, exp.winner ?? null);
    await updateExperiment(id, { resultado });
  } catch (err) {
    fail(volver, (err as Error).message);
  }
  redirect(volver);
}

export async function eliminarBorrador(formData: FormData) {
  const id = String(formData.get("id"));
  const e = await getExperiment(id);
  if (e && e.status === "draft") await deleteDraft(id);
  redirect("/web/tests");
}
