import { headers } from "next/headers";
import ProyectadoView from "../components/ProyectadoView";
import { readSession } from "@/lib/access";

export default function ProyectadoPage() {
  return <ProyectadoView session={readSession(headers())} />;
}
