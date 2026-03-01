import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import { resolve } from "path";
import { noCache } from "./middleware/no-cache.ts";
import { routes } from "./routes/index.ts";
import { configReady, getConfigJson } from "./config.ts";

await configReady;

const app = new Hono();

app.use("*", noCache);

// Serve index.html at root with config injection
app.get("/", async (c) => {
  const htmlPath = resolve(import.meta.dir, "../public/index.html");
  const file = Bun.file(htmlPath);
  let html = await file.text();
  html = html.replace("{{CONFIG_JSON}}", getConfigJson());
  return c.html(html);
});

// API routes
app.route("/", routes);

// Static assets
app.use("/assets/*", serveStatic({ root: "./public/" }));
app.use("/layout.js", serveStatic({ path: "./public/layout.js" }));
app.use("/game.js", serveStatic({ path: "./public/game.js" }));

const PORT = 18791;

console.log("=".repeat(50));
console.log("Pixel Office - Read-Only Agent Dashboard");
console.log("=".repeat(50));
console.log(`Listening on: http://localhost:${PORT}`);
console.log("=".repeat(50));

export default {
  port: PORT,
  fetch: app.fetch,
};
