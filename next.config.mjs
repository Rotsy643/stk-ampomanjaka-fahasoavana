/** @type {import('next').NextConfig} */
const nextConfig = {
  // Modules natifs de la base de données : chargés tels quels côté serveur
  serverExternalPackages: ["@libsql/client", "libsql"],
  experimental: { serverActions: { bodySizeLimit: '50mb' } }
};
export default nextConfig;
