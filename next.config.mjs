/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // La Biblioteca lee sus PDF del disco (carpeta biblioteca/): hay que incluirlos en el paquete de la ruta.
  experimental: { outputFileTracingIncludes: { "/api/biblioteca/[id]": ["./biblioteca/**/*"] } },
};

export default nextConfig;
