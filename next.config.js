/** @type {import('next').NextConfig} */
const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  importScripts: ['/custom-sw.js'],
  fallbacks: {
    document: '/offline.html',
  },
  runtimeCaching: [
    // Auth and realtime must always hit the network. Letting the service worker
    // sit in front of them delayed every token refresh and socket handshake.
    {
      urlPattern: /^https:\/\/[a-z0-9]+\.supabase\.co\/(auth|realtime)\/v1\/.*/i,
      handler: 'NetworkOnly',
      options: { cacheName: 'supabase-auth-passthrough' },
    },
    // Uploads and writes are never served from a cache.
    {
      urlPattern: /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/(?!public).*/i,
      handler: 'NetworkOnly',
      options: { cacheName: 'supabase-storage-passthrough' },
    },
    // Photos are immutable once uploaded, so serve them from the cache instantly.
    {
      urlPattern: /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'supabase-media',
        expiration: {
          maxEntries: 200,
          maxAgeSeconds: 60 * 60 * 24 * 14,
        },
      },
    },
    {
      urlPattern: /^https:\/\/[a-z0-9]+\.supabase\.co\/rest\/v1\/.*/i,
      handler: 'NetworkFirst',
      options: {
        cacheName: 'supabase-api',
        // Stop a weak site connection from blocking the UI: fall back to the
        // cached response after 3s instead of waiting for a TCP timeout.
        networkTimeoutSeconds: 3,
        expiration: {
          maxEntries: 128,
          maxAgeSeconds: 60 * 60 * 6,
        },
      },
    },
    {
      urlPattern: /\/_next\/static\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'static-assets',
        expiration: {
          maxEntries: 200,
          maxAgeSeconds: 60 * 60 * 24 * 30,
        },
      },
    },
    {
      urlPattern: /\/_next\/image\?.*/i,
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'next-images',
        expiration: {
          maxEntries: 128,
          maxAgeSeconds: 60 * 60 * 24 * 7,
        },
      },
    },
    {
      urlPattern: /\.(?:woff2|woff|ttf|otf)$/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'fonts',
        expiration: {
          maxEntries: 16,
          maxAgeSeconds: 60 * 60 * 24 * 365,
        },
      },
    },
  ],
})

const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  // Ship less JavaScript to the phone: import only the icons actually used
  // rather than pulling in the whole lucide-react barrel file.
  experimental: {
    optimizePackageImports: ['lucide-react', 'date-fns'],
  },
}

module.exports = withPWA(nextConfig)
