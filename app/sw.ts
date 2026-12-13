import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { CacheFirst, CacheableResponsePlugin, ExpirationPlugin, NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const AUTH_BYPASS_HOSTS = new Set([
  "apis.google.com",
  "accounts.google.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "www.googleapis.com",
  "www.gstatic.com",
  "crucial-stack-f5gvv.firebaseapp.com",
  "crucial-stack-f5gvv.web.app",
]);

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ url }) =>
        AUTH_BYPASS_HOSTS.has(url.hostname) ||
        url.pathname.startsWith("/__/auth/") ||
        url.pathname.startsWith("/api/auth/") ||
        url.pathname.startsWith("/api/workspace"),
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ request, url }) =>
        (url.protocol === "https:" || url.origin === self.location.origin) &&
        (request.destination === "image" ||
          url.hostname === "images.unsplash.com" ||
          url.hostname === "upload.wikimedia.org"),
      handler: new CacheFirst({
        cacheName: "flashcards-images-v1",
        plugins: [
          new CacheableResponsePlugin({
            statuses: [0, 200],
          }),
          new ExpirationPlugin({
            maxEntries: 300,
            maxAgeSeconds: 60 * 60 * 24 * 60, // 60 dias
          }),
        ],
      }),
    },
    ...defaultCache,
  ],
});

serwist.addEventListeners();
