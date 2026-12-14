import { Hono } from "hono";
import { cors } from "hono/cors";
import { sql } from "drizzle-orm";
import { createDb, type Database } from "./db";
import { portfolioRoute } from "./routes/portfolio";
import { productRoute } from "./routes/product";
import { evaluateRoute } from "./routes/evaluate";
import { hindsightRoute } from "./routes/hindsight";

export interface WorkerBindings {
  DATABASE_URL: string;
  COINGECKO_PRO_API_KEY: string;
  GEMINI_API_KEY: string;
}

export interface WorkerVariables {
  db: Database;
}

export type AppEnv = {
  Bindings: WorkerBindings;
  Variables: WorkerVariables;
};

const app = new Hono<AppEnv>().basePath("/api");

app.use("*", cors());

app.use("*", async (c, next) => {
  c.set("db", createDb(c.env.DATABASE_URL));
  await next();
});

app.get("/health", async (c) => {
  const db = c.get("db");
  await db.execute(sql`SELECT 1`);
  return c.json({
    ok: true,
    db: "connected",
    hasCoinGeckoKey: Boolean(c.env.COINGECKO_PRO_API_KEY),
    hasGeminiKey: Boolean(c.env.GEMINI_API_KEY),
  });
});

app.route("/portfolio", portfolioRoute);
app.route("/product", productRoute);
app.route("/evaluate", evaluateRoute);
app.route("/hindsight", hindsightRoute);

export default app;
