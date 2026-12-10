// Gráfico de barras por día, en SVG (sin librerías): visitantes y clics.
export default function BarChart({ data }: { data: { day: string; visitors: number; clicks: number }[] }) {
  const W = 720, H = 190, padL = 34, padB = 22, padT = 8;
  const max = Math.max(5, ...data.map((d) => Math.max(d.visitors, d.clicks)));
  const nice = Math.ceil(max / 5) * 5;
  const bw = (W - padL) / Math.max(1, data.length);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice);
  const labelEvery = Math.ceil(data.length / 8);
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Visitantes y clics por día">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(nice * t)} y2={y(nice * t)} stroke="var(--line)" />
            <text x={padL - 6} y={y(nice * t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{Math.round(nice * t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = padL + i * bw;
          return (
            <g key={d.day}>
              <title>{`${d.day}: ${d.visitors} visitantes, ${d.clicks} clics`}</title>
              <rect x={x + bw * 0.12} y={y(d.visitors)} width={bw * 0.76} height={H - padB - y(d.visitors)} rx="2" fill="var(--accent)" opacity=".85" />
              <rect x={x + bw * 0.12} y={y(d.clicks)} width={bw * 0.76} height={H - padB - y(d.clicks)} rx="2" fill="var(--good)" />
              {i % labelEvery === 0 && (
                <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fill="var(--muted)">{d.day.slice(8)}/{d.day.slice(5, 7)}</text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="legend">
        <span><i style={{ background: "var(--accent)" }} />Visitantes</span>
        <span><i style={{ background: "var(--good)" }} />Clics</span>
      </div>
    </div>
  );
}
