import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { attachRooms } from "./rooms.ts";
const mime: Record<string, string> = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".wav": "audio/wav",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};
const server = createServer(async (req, res) => {
  const route = req.url?.split("?")[0] || "/";
  const path = route === "/" ? "/index.html" : route;
  const type = mime[extname(path)];
  if (!type || !/^\/(assets\/)?[\w.-]+$/.test(path)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL("../dist" + path, import.meta.url));
    res
      .writeHead(200, {
        "Content-Type": type,
        "Cache-Control": path.startsWith("/assets/")
          ? "public,max-age=31536000,immutable"
          : "no-cache",
      })
      .end(body);
  } catch {
    res.writeHead(404).end();
  }
});
attachRooms(server);
const port = Number(process.env.PORT || 4173);
server.listen(port, () => console.log("GAPLINE listening on port " + port));
