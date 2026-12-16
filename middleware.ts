import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_HEADER,
  AUTH_NOT_CONFIGURED,
  AUTH_PREFIX,
  canAccess,
  CRON_PATHS,
  devSession,
  homePath,
  htmlPage,
  INTERNAL_ACCESS_PATH,
  isPublicShare,
  PAGES_HEADER,
  readAuthSettings,
  requiredAccess,
  SESSION_COOKIE,
  USER_HEADER,
  verifyCookie,
  type Session,
} from "@/lib/auth";
import { MENSAJE_SIN_VERIFICAR, mensajeSinAcceso } from "@/lib/accesoCore";
import { porLaRuta, resolverAcceso } from "@/lib/accesoPuente";
import { UsersError } from "@/lib/users";

/**
 * Login con SSO y permisos por página para TODO Pulso — pantallas y /api/* —
 * salvo las rutas de cron (CRON_PATHS; se protegen con CRON_SECRET), la ruta
 * interna (INTERNAL_ACCESS_PATH; se protege con una firma) y /auth/* (el login
 * mismo). Reglas en lib/auth.ts, usuarios en lib/users.ts.
 *
 * - Sin sesión: las pantallas van al login de Cloudflare; /api/* responde 401.
 * - Con sesión pero sin acceso: aviso "sin acceso" / 403.
 * - Sin permiso para esa página: lleva a la primera página que sí tiene; /api/* 403.
 *
 * Quién tiene acceso y a qué páginas lo decide el registro de usuarios de Pulso
 * o, cuando los accesos se administran desde Taquion Gluon, la base central
 * «equipo»: la tabla completa está en decidirAcceso (lib/accesoCore.ts). Sin
 * EQUIPO_DATABASE_URL es el registro de Pulso, como siempre.
 */

// Los archivos de build (_next/static, _next/image) quedan fuera: son código del
// front, no datos, y verificarlos en cada pedido solo suma latencia.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

const LOGOUT_LINK = { href: "/auth/logout", label: "Cerrar sesión y entrar con otra cuenta" };

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (CRON_PATHS.includes(pathname)) return NextResponse.next();
  // La pregunta de este mismo middleware a la base «equipo»: llega sin sesión y la ruta exige su firma (ver lib/accesoPuente.ts).
  if (pathname === INTERNAL_ACCESS_PATH) return NextResponse.next();
  // Links para clientes: sin login, cada ruta valida su propio código (ver isPublicShare en lib/access.ts).
  if (isPublicShare(pathname)) return NextResponse.next();
  const isApi = pathname.startsWith("/api/");

  // Un solo dominio: la cookie de sesión vive en él y es el que figura como
  // URL de vuelta del login en Cloudflare (p. ej. *.vercel.app → pulso.taquion.com.ar).
  const publicUrl = process.env.PULSO_PUBLIC_URL?.trim();
  if (publicUrl && !isApi && request.method === "GET" && new URL(publicUrl).host !== request.nextUrl.host) {
    return NextResponse.redirect(new URL(pathname + search, publicUrl));
  }
  if (pathname.startsWith(AUTH_PREFIX)) return NextResponse.next();

  // CSRF: los cambios (POST, PUT, PATCH, DELETE) solo desde el propio Pulso.
  if (isApi && request.method !== "GET" && request.method !== "HEAD") {
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    if ((origin && origin !== request.nextUrl.origin) || (site && site !== "same-origin" && site !== "none")) {
      return json(403, "Origen no permitido.");
    }
  }

  let session: Session;
  const settings = readAuthSettings();
  if (!settings) {
    const dev = devSession();
    if (!dev) return deny(isApi, 503, "Pulso no está disponible", AUTH_NOT_CONFIGURED);
    session = dev;
  } else {
    const cookie = await verifyCookie<{ email?: unknown; iat?: unknown }>(request.cookies.get(SESSION_COOKIE)?.value, settings.sessionSecret);
    const email = typeof cookie?.email === "string" ? cookie.email : "";
    if (!email) {
      if (isApi || request.method !== "GET") return json(401, "No iniciaste sesión o la sesión venció. Recargá la página para volver a ingresar.");
      return NextResponse.redirect(new URL(`/auth/login?next=${encodeURIComponent(pathname + search)}`, request.url));
    }
    let decision;
    try {
      decision = await resolverAcceso(email, {
        preguntar: porLaRuta(request.nextUrl.origin),
        // Cuándo se emitió la cookie: con la central caída, lo último que dijo vale solo para una sesión que ya existía.
        sesionDesde: typeof cookie?.iat === "number" ? cookie.iat * 1000 : undefined,
      });
    } catch (err: any) {
      return deny(isApi, err instanceof UsersError ? err.status : 503, "Pulso no está disponible", String(err?.message || err));
    }
    if (!decision.entra) {
      if (decision.motivo === "sin-verificar") {
        // Un href vacío es «esta misma dirección»: recarga sin copiar al aviso la ruta que escribió quien hizo el pedido.
        return deny(isApi, 503, "Pulso no está disponible", MENSAJE_SIN_VERIFICAR, [{ href: "", label: "Reintentar" }]);
      }
      return deny(isApi, 403, "Sin acceso a Pulso", mensajeSinAcceso(email, decision.manda), [LOGOUT_LINK]);
    }
    session = { email, pages: decision.pages, admin: decision.admin };
  }

  const needed = requiredAccess(pathname);
  if (!canAccess(session, needed)) {
    if (isApi) return json(403, "Tu usuario no tiene acceso a este recurso.");
    const home = homePath(session);
    if (home && home !== pathname) return NextResponse.redirect(new URL(home, request.url));
    return htmlPage(403, "Sin acceso", "Tu usuario no tiene acceso a esta pantalla.", [LOGOUT_LINK]);
  }

  // Identidad y permisos verificados para páginas y rutas (lib/auth.ts →
  // readSession). Se pisan siempre: lo que mande el navegador nunca pasa.
  const headers = new Headers(request.headers);
  headers.set(USER_HEADER, session.email);
  headers.set(PAGES_HEADER, session.pages.join(","));
  headers.set(ADMIN_HEADER, session.admin ? "1" : "0");
  return NextResponse.next({ request: { headers } });
}

function json(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function deny(isApi: boolean, status: number, title: string, detail: string, links?: { href: string; label: string }[]) {
  return isApi ? json(status, detail) : htmlPage(status, title, detail, links);
}
