import { createMiddleware } from "hono/factory";

export const noCache = createMiddleware(async (c, next) => {
  await next();
  c.header("Cache-Control", "no-cache, no-store, must-revalidate, max-age=0");
  c.header("Pragma", "no-cache");
  c.header("Expires", "0");
});
