/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  serverExternalPackages: ['pg'],
  poweredByHeader: false,
  ...(process.env.OPD_SAMPLE_PREVIEW === '1' ? { devIndicators: false } : {}),
};
export default nextConfig;
