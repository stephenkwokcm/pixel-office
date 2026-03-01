import { Hono } from "hono";
import { health } from "./health.ts";
import { agents } from "./agents.ts";

const routes = new Hono();

routes.route("/", health);
routes.route("/", agents);

export { routes };
