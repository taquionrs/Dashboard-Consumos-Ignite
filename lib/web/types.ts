export type EventRow = {
  created_at: string;
  client: string;
  event: string;
  target?: string | null;
  visitor_id?: string | null;
  session_id?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  referrer?: string | null;
  device?: string | null;
  country?: string | null;
  experiment?: string | null;
  variant?: string | null;
};

export type Variant = { name: string; value: string; weight: number };
export type Status = "draft" | "running" | "paused" | "ended";

/** Resultado final de un test, guardado al terminarlo: así el historial no depende de que los eventos crudos sigan estando. */
export type ResultadoFinal = {
  version: 1;
  guardado_en: string;
  dias: number;
  /** Nombre de la meta, tal como se muestra (por ejemplo "Clic en WhatsApp (cualquier barrio)"). */
  meta: string;
  /** Qué se probó (el nombre del lugar editable). */
  lugar: string;
  ganador: string | null;
  decision: "original" | "nueva";
  veredicto: string;
  visitasRecomendadas: number;
  totalVisitantes: number;
  filas: { name: string; value: string; visitantes: number; lograron: number; conversion: number | null; diferencia: number | null; probabilidad: number | null; perdida: number | null; esOriginal: boolean }[];
};

export type Experiment = {
  id: string;
  key: string;
  name: string;
  landing: string;
  slot: string;
  hypothesis?: string | null;
  goal_event: string;
  goal_target?: string | null;
  variants: Variant[];
  status: Status;
  winner?: string | null;
  created_at: string;
  started_at?: string | null;
  ended_at?: string | null;
  /** Duración elegida al crear el test, en días (o vacía si se eligió una fecha). */
  duration_days?: number | null;
  /** Cuándo termina el tiempo del test: se calcula al iniciarlo, o es la fecha elegida. */
  ends_at?: string | null;
  /** Desde cuándo está pausado: mientras tanto la cuenta regresiva queda congelada. */
  paused_at?: string | null;
  /** Resultado final guardado al terminar el test (vacío en tests terminados antes de esta función). */
  resultado?: ResultadoFinal | null;
};

export type NewExperiment = Omit<Experiment, "id" | "created_at" | "status" | "winner" | "started_at" | "ended_at" | "paused_at" | "resultado">;

export type UtmStatus = "pending" | "active" | "paused" | "ended";

export type UtmLink = {
  id: string;
  created_at: string;
  landing: string;
  placement: string;
  source: string;
  medium: string;
  campaign: string;
  content: string;
  link: string;
  status: UtmStatus;
  start_date?: string | null;
  end_date?: string | null;
  owner?: string | null;
  notes?: string | null;
};

export type NewUtmLink = Omit<UtmLink, "id" | "created_at" | "status"> & { status?: UtmStatus };

export type ContentVersion = {
  id: string;
  created_at: string;
  landing: string;
  note?: string | null;
  author?: string | null;
  /** Solo lo que difiere del texto original: { "<lugar>": "<valor>" }. */
  state: Record<string, unknown>;
};
