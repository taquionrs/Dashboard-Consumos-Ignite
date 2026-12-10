import Link from "next/link";
import ExperimentForm from "@/app/components/web-tests/ExperimentForm";
import { LANDINGS } from "@/lib/web/catalog";
import { crearTest } from "../actions";

export default function Nuevo({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <>
      <div className="head">
        <div>
          <h1>Nuevo test A/B</h1>
          <p>Elegí qué parte de la landing probar, escribí la versión B y decidí qué querés mejorar.</p>
        </div>
        <Link href="/web/tests" className="btn">Volver</Link>
      </div>
      <div className="card">
        <ExperimentForm landings={LANDINGS} action={crearTest} error={searchParams.error} />
      </div>
    </>
  );
}
