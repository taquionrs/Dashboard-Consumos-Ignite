import { headers } from "next/headers";
import ConfiguracionView from "../components/ConfiguracionView";
import { readSession } from "@/lib/access";

export default function ConfiguracionPage() {
  return <ConfiguracionView session={readSession(headers())} />;
}
