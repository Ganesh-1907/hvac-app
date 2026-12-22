/** @type {import('next').NextConfig} */
const shared = { images: { unoptimized: true }, poweredByHeader: false }

// BUILD_TARGET=app makes plain files in out/ for the Capacitor app. They call the API at NEXT_PUBLIC_API_URL.
// The website forwards /api to the backend, so the login cookie belongs to this site.
const nextConfig =
  process.env.BUILD_TARGET === 'app'
    ? { ...shared, output: 'export', trailingSlash: true }
    : {
        ...shared,
        rewrites: async () => [{ source: '/api/:path*', destination: `${process.env.API_URL ?? 'http://localhost:4000'}/api/:path*` }],
        headers: async () => [
          {
            source: '/:path*',
            headers: [
              { key: 'X-Content-Type-Options', value: 'nosniff' },
              { key: 'X-Frame-Options', value: 'DENY' },
              { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
            ],
          },
        ],
      }
export default nextConfig
