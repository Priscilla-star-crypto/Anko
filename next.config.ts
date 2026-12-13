import type {NextConfig} from 'next';
import {PHASE_DEVELOPMENT_SERVER} from 'next/constants';
import withSerwistInit from '@serwist/next';

const withSerwist = withSerwistInit({
  swSrc: 'app/sw.ts',
  swDest: 'public/sw.js',
  disable: process.env.NODE_ENV === 'development',
  globPublicPatterns: ['favicon.ico', 'apple-touch-icon.png', 'pwa-*.png'],
});

const isDev = process.env.NODE_ENV !== 'production';

const cspHeader = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com https://www.google.com https://accounts.google.com${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' https: data: blob:",
  "connect-src 'self' https://images.unsplash.com https://upload.wikimedia.org https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://apis.google.com https://accounts.google.com https://www.gstatic.com https://www.google.com https://firebase.googleapis.com https://firebaseinstallations.googleapis.com https://crucial-stack-f5gvv.firebaseapp.com https://crucial-stack-f5gvv.web.app",
  "frame-src 'self' https://crucial-stack-f5gvv.firebaseapp.com https://crucial-stack-f5gvv.web.app https://accounts.google.com https://apis.google.com https://www.google.com",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com https://crucial-stack-f5gvv.firebaseapp.com",
].join('; ');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: cspHeader },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
          },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
  // Allow access to remote image placeholder.
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**', // This allows any path under the hostname
      },
    ],
  },
  output: 'standalone',
  outputFileTracingExcludes: {
    '*': [
      '.next-dev/**',
      'node_modules/typescript/**',
      'node_modules/eslint/**',
      'node_modules/eslint-config-next/**',
      'node_modules/firebase-tools/**',
      'node_modules/drizzle-kit/**',
      'node_modules/@serwist/**',
      'node_modules/serwist/**',
      'node_modules/@next/swc-*/**',
      'node_modules/esbuild/**',
      'node_modules/@esbuild/**',
      'node_modules/@esbuild-kit/**',
      'node_modules/tsx/**',
      'node_modules/@electric-sql/**',
      'node_modules/pglite-*/**',
      'node_modules/tailwindcss/**',
      'node_modules/@tailwindcss/**',
      'node_modules/caniuse-lite/**',
      'node_modules/sharp/**',
      'node_modules/@img/**',
      'node_modules/next/dist/server/dev/next-dev-server.js',
      'node_modules/next/dist/server/dev/hot-reloader-webpack.js',
      'node_modules/next/dist/server/dev/hot-reloader-turbopack.js',
      'node_modules/next/dist/server/dev/on-demand-entry-handler.js',
      'node_modules/next/dist/server/dev/middleware-webpack.js',
      'node_modules/next/dist/server/dev/middleware-turbopack.js',
      'node_modules/next/dist/server/dev/turbopack-utils.js',
      'node_modules/next/dist/build/webpack/**',
      'node_modules/next/dist/compiled/webpack/**',
      'node_modules/next/dist/client/dev/**',
      'node_modules/next/dist/experimental/testmode/**',
      'node_modules/next/dist/compiled/next-server/*-turbo*.js',
      'node_modules/next/dist/compiled/next-server/*-experimental*.js',
      'node_modules/next/dist/compiled/next-server/**/*.dev.js',
      'node_modules/react{,-dom}/**/*.development.js',
      '**/*.map',
      'public/assets/**',
    ],
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'motion'],
  },
  webpack: (config, {dev}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

const serwistConfig = withSerwist(nextConfig);

export default function getNextConfig(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    return {
      ...serwistConfig,
      distDir: '.next-dev',
    };
  }
  return serwistConfig;
}
