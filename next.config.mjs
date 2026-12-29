/** @type {import('next').NextConfig} */
// Sitio estático: se publica como archivos (Cloudflare Pages). Sin servidor.
const nextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
