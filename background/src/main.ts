import { NestFactory } from "@nestjs/core";
import { importSPKI } from "jose";
import IORedis from "ioredis";
import { AppModule } from "./app.module";
import { config } from "./config";
import { ensureRawTherapee } from "./rawtherapee";

async function main() {
  await importSPKI(config.eventPublicKey, "RS256");
  const redis = new IORedis(config.redisUrl, {
    lazyConnect: true,
    connectTimeout: 5000,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });
  redis.on("error", () => {});
  try {
    await redis.connect();
    await redis.ping();
  } catch {
    throw new Error("Redis is unavailable. Check REDIS_URL and start Redis before launching the background app.");
  } finally {
    redis.disconnect();
  }
  await ensureRawTherapee();
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.enableCors({ origin: config.webOrigin, methods: ["GET", "POST"], allowedHeaders: ["Authorization", "Content-Type"] });
  await app.listen(config.port, config.host);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
