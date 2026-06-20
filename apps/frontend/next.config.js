/** @type {import('next').NextConfig} */
const disableSecurityHeaders = process.env.DISABLE_NEXT_SECURITY_HEADERS === 'true';

const securityHeaders = [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  },
];

const storageCdnHost = process.env.NEXT_PUBLIC_STORAGE_CDN_HOST?.trim()

const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  images: {
    minimumCacheTTL: 86400,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 's3.tebi.io',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.s3.*.amazonaws.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.s3.amazonaws.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.r2.cloudflarestorage.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.r2.dev',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'api.qrserver.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cdn.registraae.com',
        pathname: '/**',
      },
      ...(storageCdnHost && storageCdnHost !== 'cdn.registraae.com'
        ? [
            {
              protocol: 'https',
              hostname: storageCdnHost,
              pathname: '/**',
            },
          ]
        : []),
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
  // Configurar para não mostrar erros de autenticação no overlay
  onDemandEntries: {
    maxInactiveAge: 25 * 1000,
    pagesBufferLength: 2,
  },
  async headers() {
    if (disableSecurityHeaders) {
      return [];
    }
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/albuns',
        destination: '/',
        permanent: true,
      },
      {
        source: '/central-de-ajuda',
        destination: '/suporte',
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
