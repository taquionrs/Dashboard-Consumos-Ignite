import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buscarLink } from "@/lib/compartir";
import CompartidoView from "@/app/components/CompartidoView";

export const dynamic = "force-dynamic";

// Es una página para un cliente puntual: que no la indexe ningún buscador ni se filtre el código por el encabezado Referer.
export const metadata: Metadata = {
  title: "Creatividades · Taquión",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function CompartidoPage({ params }: { params: { token: string } }) {
  let link = null;
  try {
    link = await buscarLink(params.token);
  } catch {
    // Redis no responde: se muestra igual la página, que vuelve a intentar al cargar los datos.
    return <CompartidoView token={params.token} etiqueta="" />;
  }
  if (!link) notFound();
  return <CompartidoView token={link.token} etiqueta={link.etiqueta} />;
}
