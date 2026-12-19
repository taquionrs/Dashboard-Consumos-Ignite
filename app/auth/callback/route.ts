import { NextResponse, type NextRequest } from "next/server";
import {
  allowedDomains,
  AUTH_NOT_CONFIGURED,
  cookieOptions,
  CRM_PATH,
  htmlPage,
  isAllowedEmail,
  isValidEmail,
  LOGIN_COOKIE,
  normalizeEmail,
  readAuthSettings,
  SESSION_COOKIE,
  signCookie,
  verifyCookie,
} from "@/lib/auth";
import { MENSAJE_SIN_VERIFICAR, mensajeSinAcceso } from "@/lib/accesoCore";
import { ingresoDeAfuera } from "@/lib/accesoPuente";
import { consultarCentral } from "@/lib/equipo";
import { callbackUrl, exchangeCode, LoginError } from "@/lib/oidc";

export const dynamic = "force-dynamic";

interface LoginTx {
  state: string;
  nonce: string;
  verifier: string;
  next: string;
}

/**
 * GET /auth/callback?code&state → vuelta del login de Cloudflare Access.
 * Valida state, cambia el código por el ID token (lib/oidc.ts) y emite la
 * cookie de sesión de Pulso. Qué páginas ve la persona lo decide después el
 * middleware en cada pedido: sin acceso, ve el aviso "sin acceso".
 *
 * Solo entran cuentas de los dominios de Taquion (ALLOWED_EMAIL_DOMAINS), salvo
 * cuando los accesos se administran desde Taquion Gluon: ahí una cuenta de
 * afuera (un proveedor) entra si la base central «equipo» la tiene habilitada
 * en este momento (ver ingresoDeAfuera en lib/accesoPuente.ts).
 */
export async function GET(request: NextRequest) {
  const settings = readAuthSettings();
  if (!settings) return htmlPage(503, "Pulso no está disponible", AUTH_NOT_CONFIGURED);

  const fail = (status: number, detail: string, logout = false) => {
    const res = htmlPage(status, "No se pudo iniciar sesión", detail, [
      { href: "/auth/login", label: "Volver a ingresar" },
      ...(logout ? [{ href: "/auth/logout", label: "Cerrar sesión y entrar con otra cuenta" }] : []),
    ]);
    res.cookies.set(LOGIN_COOKIE, "", cookieOptions(0));
    return res;
  };

  const params = request.nextUrl.searchParams;
  const providerError = params.get("error");
  if (providerError) return fail(403, `Cloudflare Access no autorizó el ingreso (${providerError.slice(0, 60)}).`, true);

  const tx = await verifyCookie<LoginTx>(request.cookies.get(LOGIN_COOKIE)?.value, settings.sessionSecret);
  const state = params.get("state");
  const code = params.get("code");
  if (!tx || !state || state !== tx.state || !code) {
    return fail(400, "El intento de ingreso venció o no es válido. Volvé a entrar a Pulso.");
  }

  let claims;
  try {
    claims = await exchangeCode(settings, { code, redirectUri: callbackUrl(request.url), verifier: tx.verifier, nonce: tx.nonce });
  } catch (err: any) {
    return fail(err instanceof LoginError ? err.status : 502, String(err?.message || err));
  }

  const email = normalizeEmail(claims.email);
  if (!email || claims.email_verified === false) return fail(403, "Cloudflare Access no informó un email verificado.", true);
  if (!isAllowedEmail(email)) {
    // Si no se puede saber quién manda (Upstash caído), no se le dice «solo cuentas de Taquion» a quien quizá sí está habilitado.
    const ingreso = isValidEmail(email) ? await ingresoDeAfuera(email, consultarCentral).catch(() => "sin-verificar" as const) : "dominio";
    if (ingreso === "dominio") return fail(403, `Solo pueden entrar cuentas ${allowedDomains().map((d) => "@" + d).join(" o ")}.`, true);
    if (ingreso === "sin-acceso") return fail(403, mensajeSinAcceso(email, "central"), true);
    if (ingreso === "sin-verificar") return fail(503, MENSAJE_SIN_VERIFICAR, true);
  }

  const maxAge = settings.sessionHours * 3600;
  // Sin una dirección puntual, se entra por la Vista general (pantalla de inicio); si la persona no la ve (perfil Finanzas), el middleware la lleva a su panel.
  const destino = !tx.next || tx.next === "/" ? CRM_PATH : tx.next;
  const res = NextResponse.redirect(new URL(destino, request.url));
  res.cookies.set(SESSION_COOKIE, await signCookie({ email }, settings.sessionSecret, maxAge), cookieOptions(maxAge));
  res.cookies.set(LOGIN_COOKIE, "", cookieOptions(0));
  return res;
}
