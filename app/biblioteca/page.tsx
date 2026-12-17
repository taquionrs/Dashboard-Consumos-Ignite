import { headers } from "next/headers";
import BibliotecaView from "../components/BibliotecaView";
import { readSession } from "@/lib/access";

export default function BibliotecaPage() {
  return <BibliotecaView session={readSession(headers())} />;
}
