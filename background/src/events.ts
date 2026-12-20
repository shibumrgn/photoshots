import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Subject } from "rxjs";
import IORedis from "ioredis";
import type { PhotoProcessingEventV1 } from "@photoshots/contracts";
import { config } from "./config";

const CHANNEL = `${config.redisPrefix}:processing-events`;
type PrivateEvent = PhotoProcessingEventV1 & { ownerId: string };

@Injectable()
export class EventsService implements OnModuleInit, OnModuleDestroy {
  private readonly publisher = new IORedis(config.redisUrl, { maxRetriesPerRequest: 1 });
  private readonly subscriber = new IORedis(config.redisUrl, { maxRetriesPerRequest: null });
  readonly updates = new Subject<PrivateEvent>();

  async onModuleInit() {
    this.publisher.on("error", (error) => console.error("Event publisher error", error));
    this.subscriber.on("error", (error) => console.error("Event subscriber error", error));
    this.subscriber.on("message", (channel, payload) => {
      if (channel !== CHANNEL) return;
      try {
        const event = JSON.parse(payload) as PrivateEvent;
        if (event.type === "photo-processing-changed" &&
            /^[a-f\d]{24}$/i.test(event.mediaId) &&
            /^[a-f\d]{24}$/i.test(event.ownerId) &&
            Number.isSafeInteger(event.generation)) {
          this.updates.next(event);
        }
      } catch (error) {
        console.error("Invalid processing event", error);
      }
    });
    await this.subscriber.subscribe(CHANNEL);
  }

  async publish(event: PrivateEvent) {
    await this.publisher.publish(CHANNEL, JSON.stringify(event));
  }

  async onModuleDestroy() {
    this.updates.complete();
    await Promise.all([this.publisher.quit(), this.subscriber.quit()]);
  }
}
