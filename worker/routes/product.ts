import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../index";

export const PRESET_PRODUCTS = [
  { id: "ps5", name: "PlayStation 5 Slim", priceUsd: 500, category: "Gaming" },
  { id: "macbook", name: "MacBook Air M4", priceUsd: 1199, category: "Tech" },
  { id: "airpods", name: "AirPods Pro", priceUsd: 249, category: "Audio" },
  { id: "flight", name: "Weekend Flight", priceUsd: 400, category: "Travel" },
  { id: "sneakers", name: "Limited Sneakers", priceUsd: 180, category: "Apparel" },
] as const;

const productUrlSchema = z.object({
  url: z.string().url(),
});

export const productRoute = new Hono<AppEnv>();

productRoute.get("/presets", (c) => c.json({ presets: PRESET_PRODUCTS }));

productRoute.post("/", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = productUrlSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: "Provide a valid http(s) product URL" }, 400);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(parsed.data.url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (!res.ok) {
      return c.json({ fallbackRequired: true, reason: `http_${res.status}` });
    }

    const meta = { title: "", price: "", image: "" };

    await new HTMLRewriter()
      .on('meta[property="og:title"], meta[name="twitter:title"]', {
        element(el) {
          meta.title ||= el.getAttribute("content") ?? "";
        },
      })
      .on(
        'meta[property="product:price:amount"], meta[property="og:price:amount"], meta[itemprop="price"]',
        {
          element(el) {
            meta.price ||= el.getAttribute("content") ?? "";
          },
        }
      )
      .on('meta[property="og:image"]', {
        element(el) {
          meta.image ||= el.getAttribute("content") ?? "";
        },
      })
      .on("title", {
        text(chunk) {
          if (!meta.title && chunk.text.trim()) {
            meta.title += chunk.text;
          }
        },
      })
      .transform(res)
      .text();

    const cleanTitle = meta.title.trim().slice(0, 120);
    const parsedPrice = Number.parseFloat(meta.price.replace(/[^0-9.]/g, ""));

    if (!cleanTitle || Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      return c.json({
        fallbackRequired: true,
        name: cleanTitle || null,
        image: meta.image || null,
        reason: "price_not_found",
      });
    }

    return c.json({
      fallbackRequired: false,
      name: cleanTitle,
      priceUsd: Number(parsedPrice.toFixed(2)),
      image: meta.image || null,
    });
  } catch {
    return c.json({ fallbackRequired: true, reason: "timeout_or_blocked" });
  } finally {
    clearTimeout(timeout);
  }
});
