import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { config } from "./config";
import { ensureRawTherapee } from "./rawtherapee";

async function main() {
  await ensureRawTherapee();
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.enableCors({ origin: config.webOrigin, methods: ["GET", "POST"], allowedHeaders: ["Authorization", "Content-Type"] });
  await app.listen(config.port, "127.0.0.1");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
