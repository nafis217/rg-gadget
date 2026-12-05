import { Hono } from "hono";
import { cors } from "hono/cors";
import type { AppEnv } from "./types";
import { loadUser } from "./auth";
import { authRoutes } from "./routes/auth";
import { publicRoutes } from "./routes/public";
import { adminRoutes } from "./routes/admin";

export const app = new Hono<AppEnv>().basePath("/api/v1");

// Production is same-origin. ALLOWED_ORIGINS exists only for a separate local dev server.
app.use("*", async (c, next) => {
  const origins = (c.env.ALLOWED_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean);
  if (origins.length === 0) return next();
  return cors({ origin: origins, credentials: true })(c, next);
});
app.use("*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
});
app.use("*", loadUser);

app.get("/health", (c) => c.json({ status: "ok" }));
app.route("/auth", authRoutes);
app.route("/admin", adminRoutes);
app.route("/", publicRoutes);

app.notFound((c) => c.json({ message: "Not found." }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ message: "Something went wrong. Please try again." }, 500);
});
