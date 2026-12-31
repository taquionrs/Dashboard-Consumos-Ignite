"use server";
import { revalidatePath } from "next/cache";
import { LANDINGS } from "@/lib/web/catalog";
import { createManyUtm, createUtm, deleteUtm, updateUtm } from "@/lib/web/store";
import type { NewUtmLink, UtmLink } from "@/lib/web/types";
import { CONTENTS, MEDIUMS, PRESETS, SOURCES, LANDING_NETWORKS, META_CAMPAIGN, TIKTOK_CAMPAIGN, aamm, buildLink, buildLinkFromUrl, buildMetaLink, buildTikTokLink, landingOf, parseUrl, reviewOf } from "@/lib/web/utm";

type Result = { ok: true; message?: string } | { ok: false; error: string };
const fail = (e: unknown): Result => ({ ok: false, error: e instanceof Error ? e.message : "No se pudo completar la acción." });

/** Guarda un link armado sobre cualquier dirección https. La landing se reconoce por la dirección; si no es nuestra, queda el dominio. */
export async function guardarLink(input: Omit<NewUtmLink, "link" | "landing"> & { url: string }): Promise<Result> {
  try {
    const parsed = parseUrl(input.url);
    if (!parsed) return { ok: false, error: "Pegá un link que empiece con https://." };
    if (!(SOURCES as readonly string[]).includes(input.source)) return { ok: false, error: "La fuente no está en la lista." };
    if (!(MEDIUMS as readonly string[]).includes(input.medium)) return { ok: false, error: "El medio no está en la lista." };
    if (input.content && !(CONTENTS as readonly string[]).includes(input.content)) return { ok: false, error: "El contenido no está en la lista." };
    const problems = reviewOf(input.campaign, input.content);
    if (problems.length) return { ok: false, error: problems[0] };
    const { url, ...rest } = input;
    const landing = landingOf(parsed.toString(), LANDINGS);
    const esMeta = input.source === "meta" && input.campaign === META_CAMPAIGN;
    const esTikTok = input.source === "tiktok" && input.campaign === TIKTOK_CAMPAIGN;
    const link = esTikTok ? buildTikTokLink(parsed.toString()) : esMeta ? buildMetaLink(parsed.toString()) : buildLinkFromUrl(parsed.toString(), input);
    void url;
    await createUtm({ ...rest, landing, link }); // el link se arma acá, no se confía en el del navegador
    revalidatePath("/web/links");
    return { ok: true, message: "Guardado en el registro." };
  } catch (e) {
    return fail(e);
  }
}

export async function actualizarLink(id: string, patch: Partial<Pick<UtmLink, "status" | "start_date" | "end_date" | "owner" | "notes">>): Promise<Result> {
  try {
    await updateUtm(id, patch);
    revalidatePath("/web/links");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function eliminarLink(id: string): Promise<Result> {
  try {
    await deleteUtm(id);
    revalidatePath("/web/links");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Borra varios links del historial de una vez (hasta 200). */
export async function eliminarLinks(ids: string[]): Promise<Result> {
  try {
    if (!Array.isArray(ids) || ids.length === 0) return { ok: false, error: "No hay links seleccionados." };
    if (ids.length > 200) return { ok: false, error: "Se pueden borrar hasta 200 links por vez." };
    if (!ids.every((id) => typeof id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(id))) return { ok: false, error: "Hay un link que no se pudo identificar." };
    for (const id of ids) await deleteUtm(id);
    revalidatePath("/web/links");
    return { ok: true, message: ids.length === 1 ? "Se borró 1 link del historial." : `Se borraron ${ids.length} links del historial.` };
  } catch (e) {
    return fail(e);
  }
}

/** Carga los links permanentes de cada perfil (bio, descripciones, páginas) de las 4 landings, sin duplicar. */
export async function cargarPermanentes(): Promise<Result> {
  try {
    const rows: NewUtmLink[] = [];
    for (const L of LANDINGS) {
      for (const p of PRESETS.filter((x) => x.permanent && (LANDING_NETWORKS[L.slug] ?? []).includes(x.source))) {
        const campaign = p.campaign.replace("{aamm}", aamm());
        rows.push({ landing: L.slug, placement: p.label, source: p.source, medium: p.medium, campaign, content: p.content, link: buildLink(L.url, { source: p.source, medium: p.medium, campaign, content: p.content }) });
      }
    }
    const n = await createManyUtm(rows);
    revalidatePath("/web/links");
    return { ok: true, message: n ? `Se cargaron ${n} links permanentes.` : "Ya estaban todos cargados." };
  } catch (e) {
    return fail(e);
  }
}
