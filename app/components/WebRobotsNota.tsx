/** Aviso de Resumen, Origen y Embudo: cuántos visitantes que parecen robots quedaron afuera (o adentro), con el botón para cambiarlo. */
export default function WebRobotsNota({ robots, incluidos, params }: { robots: number; incluidos: boolean; params: Record<string, string | undefined> }) {
  if (robots === 0) return null;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && k !== "robots") q.set(k, v);
  if (!incluidos) q.set("robots", "1");
  const href = `?${q.toString()}`;
  return (
    <p className="muted small" style={{ margin: "0 0 14px" }}>
      {incluidos ? (
        <>Se están contando {robots.toLocaleString("es-AR")} visitantes que parecen robots (EE. UU., computadora, sin origen ni etiquetas). <a href={href}>Dejarlos afuera</a></>
      ) : (
        <>Se dejaron afuera {robots.toLocaleString("es-AR")} visitantes que parecen robots (EE. UU., computadora, sin origen ni etiquetas, entran a todas las landings juntas). <a href={href}>Incluirlos</a></>
      )}
    </p>
  );
}
