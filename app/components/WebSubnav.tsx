/** Pestañas de la sección Web. */
const TABS = [
  { href: "/web/resumen", label: "Resumen" },
  { href: "/web/origen", label: "Origen del tráfico" },
  { href: "/web/embudo", label: "Embudo" },
  { href: "/web/eventos", label: "Eventos en vivo" },
  { href: "/web/ga4", label: "GA4 y Clarity" },
  { href: "/web/links", label: "Generador de links" },
  { href: "/web/tests", label: "Tests A/B" },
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
