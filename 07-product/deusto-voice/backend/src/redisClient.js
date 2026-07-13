import { createClient } from "redis";

export const redis = createClient({ url: process.env.REDIS_URL || "redis://redis:6379" });

redis.on("error", (err) => console.error("[redis] error", err.message));

export async function connectRedis(retries = 20, delayMs = 1500) {
  for (let i = 0; i < retries; i++) {
    try {
      await redis.connect();
      console.log("[redis] connected");
      return;
    } catch (err) {
      console.log(`[redis] not ready yet (${i + 1}/${retries})...`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw new Error("Could not connect to redis after retries");
}
