import "reflect-metadata";
import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { PROCESS_PHOTO_QUEUE } from "@photoshots/contracts";
import { config } from "./config";
import { BackgroundController } from "./controllers";
import { EventsService } from "./events";
import { MediaService } from "./media";
import { PhotoProcessor } from "./processor";
import { QueueService } from "./queue.service";
import { StorageService } from "./storage";

@Module({
  imports: [
    BullModule.forRoot({ connection: { url: config.redisUrl }, prefix: config.redisPrefix }),
    BullModule.registerQueue({ name: PROCESS_PHOTO_QUEUE }),
  ],
  controllers: [BackgroundController],
  providers: [EventsService, MediaService, StorageService, QueueService, PhotoProcessor],
})
export class AppModule {}
