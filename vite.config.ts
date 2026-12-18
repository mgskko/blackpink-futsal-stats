import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// Workbox evaluates this callback in the service worker, where `self` provides the app origin.
declare const self: { location: { origin: string } };

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico", "pwa-icon-192.png", "pwa-icon-512.png"],
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        // Rarely used heavy chunks (3D ball on the sign-in page, image export) load on demand instead of
        // being downloaded by every member on every update — keeps the update small so it finishes.
        // index.html is not precached either: the network-first route below owns the app shell.
        globIgnores: ["**/three-*.js", "**/html2canvas*.js", "index.html"],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        // The app shell is fetched network-first: whenever the phone is online, opening the app loads the
        // newest published version straight away (the cached copy is only the offline fallback).
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) => request.mode === "navigate" && !url.pathname.startsWith("/~oauth"),
            handler: "NetworkFirst",
            options: { cacheName: "bfc-pages", networkTimeoutSeconds: 4, expiration: { maxEntries: 8 } },
          },
          {
            urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.startsWith("/assets/"),
            handler: "CacheFirst",
            options: { cacheName: "bfc-assets", expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 } },
          },
        ],
        // Announces a new version to open windows (see public/sw-update.js and src/lib/appUpdate.ts)
        importScripts: ["sw-update.js", "sw-push.js"],
      },
      manifest: {
        name: "Bunnies FC",
        short_name: "Bunnies",
        description: "Bunnies FC 공식 풋살 앱",
        theme_color: "#F3F1F4",
        background_color: "#F3F1F4",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        icons: [
          {
            src: "/pwa-icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/pwa-icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ].filter(Boolean),
  build: {
    target: "es2020",
    rollupOptions: {
      output: {
        // Stable vendor chunks: app deploys don't invalidate the (large, rarely changing) libraries.
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          // Leaf libraries only depend on the shared vendor chunk, never the other way round,
          // so there is no circular chunk import (which breaks React's init order).
          if (/[\\/]three[\\/]/.test(id)) return "three";
          if (/[\\/](recharts|d3-[a-z-]+|victory-vendor)[\\/]/.test(id)) return "charts";
          if (/[\\/]@supabase[\\/]/.test(id)) return "supabase";
          if (/html2canvas/.test(id)) return; // loaded on demand
          return "vendor";
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
