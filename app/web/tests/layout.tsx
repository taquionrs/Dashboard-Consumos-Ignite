import "./tests.css";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { readSession } from "@/lib/access";
import { webConfigurado } from "@/lib/web/store";
import { PageHeader } from "../../components/PageChrome";
import WebSubnav from "../../components/WebSubnav";

export default function TestsLayout({ children }: { children: ReactNode }) {
  const session = readSession(headers());
  return (
    <>
      <PageHeader title="Pulso Ignite — Web" sub="Tests A/B · probá dos versiones de un texto y mirá cuál funciona mejor" session={session} current="web" />
      <WebSubnav current="/web/tests" />
      <main style={{ padding: "20px 28px" }}>
        {webConfigurado() ? (
          <div className="web-tests">{children}</div>
        ) : (
          <div className="card"><h2>Falta conectar Pulso a la base de las páginas</h2><p className="card-sub">Hay que cargar SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en las variables de entorno del proyecto de Pulso.</p></div>
        )}
      </main>
    </>
  );
}
