import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { attachRooms } from "./server/rooms.ts";
export default defineConfig({
  plugins: [
    react(),
    {
      name: "gapline-rooms",
      configureServer(server) {
        if (server.httpServer)
          attachRooms(server.httpServer as import("node:http").Server);
      },
      configurePreviewServer(server) {
        attachRooms(server.httpServer as import("node:http").Server);
      },
    },
  ],
});
