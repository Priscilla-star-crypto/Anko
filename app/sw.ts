import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { CacheFirst, CacheableResponsePlugin, ExpirationPlugin, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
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
