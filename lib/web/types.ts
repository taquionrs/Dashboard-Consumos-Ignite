/** Un evento que mandan las landings y las homes (tabla landings.events, de solo lectura para Pulso). */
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
