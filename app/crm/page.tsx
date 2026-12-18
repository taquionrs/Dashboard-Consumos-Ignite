import { headers } from "next/headers";
import CrmVistaGeneralView from "../components/CrmVistaGeneralView";
import { readSession } from "@/lib/access";

export default function CrmPage() {
  return <CrmVistaGeneralView session={readSession(headers())} />;
}
