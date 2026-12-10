/** Pestañas de la sección Web (por ahora: Origen y Eventos en vivo; luego Links, Tests A/B y Resumen). */
const TABS = [
  { href: "/web/origen", label: "Origen del tráfico" },
  { href: "/web/eventos", label: "Eventos en vivo" },
  { href: "/web/links", label: "Generador de links" },
];

export default function WebSubnav({ current }: { current: string }) {
  return (
    <nav className="medios-subnav">
      {TABS.map((t) => (
        <a key={t.href} href={t.href} aria-current={t.href === current ? "page" : undefined}>{t.label}</a>
      ))}
    </nav>
  );
}
