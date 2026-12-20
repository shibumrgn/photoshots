import { Body, Controller, Get, Headers, HttpException, HttpStatus, Post, Sse, type MessageEvent } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { jwtVerify, importSPKI } from "jose";
import { merge, interval, map, filter, takeUntil, timer, of, defer, finalize, type Observable } from "rxjs";
import { isProcessPhotoJob, PROCESS_PHOTO_QUEUE } from "@photoshots/contracts";
import { config } from "./config";
import { EventsService } from "./events";
import { QueueService } from "./queue.service";

const bearer = (authorization?: string) => {
  if (!authorization?.startsWith("Bearer ")) throw new HttpException("Unauthorized", HttpStatus.UNAUTHORIZED);
  return authorization.slice(7);
};

@Controller()
export class BackgroundController {
  private readonly eventKey = importSPKI(config.eventPublicKey, "RS256");
  private readonly connections = new Map<string, number>();
  private totalConnections = 0;

  constructor(
    private readonly jobs: QueueService,
    private readonly events: EventsService,
    @InjectQueue(PROCESS_PHOTO_QUEUE) private readonly queue: Queue,
  ) {}

  @Get("health")
  health() { return { ok: true }; }

  @Get("ready")
  async ready() {
    await this.queue.waitUntilReady();
    return { ok: true };
  }

  @Post("internal/jobs/process-photo")
  async submit(@Headers("authorization") authorization: string, @Body() body: unknown) {
    try {
      await jwtVerify(bearer(authorization), new TextEncoder().encode(config.serviceSecret), {
        issuer: "photoshots-web", audience: "photoshots-background-jobs",
      });
    } catch {
      throw new HttpException("Unauthorized", HttpStatus.UNAUTHORIZED);
    }
    if (!isProcessPhotoJob(body)) throw new HttpException("Invalid job", HttpStatus.BAD_REQUEST);
    try {
      await this.jobs.enqueue(body);
    } catch (error) {
      if (error instanceof Error && error.message.includes("not queued")) throw new HttpException("Job is not queued", 409);
      throw error;
    }
    return { accepted: true };
  }

  @Sse("events")
  async stream(@Headers("authorization") authorization: string): Promise<Observable<MessageEvent>> {
    let subject = "";
    let expiresAt = 0;
    try {
      const { payload } = await jwtVerify(bearer(authorization), await this.eventKey, {
        issuer: "photoshots-web", audience: "photoshots-events",
      });
      if (!payload.sub || !/^[a-f\d]{24}$/i.test(payload.sub)) throw new Error("Missing user");
      subject = payload.sub;
      expiresAt = (payload.exp ?? 0) * 1000;
    } catch {
      throw new HttpException("Unauthorized", HttpStatus.UNAUTHORIZED);
    }
    const updates = this.events.updates.pipe(
      filter((event) => event.ownerId === subject),
      map((event): MessageEvent => ({ type: event.type, data: { mediaId: event.mediaId, generation: event.generation } })),
    );
    const heartbeat = interval(25_000).pipe(map((): MessageEvent => ({ comment: "heartbeat" })));
    return defer(() => {
      if (this.totalConnections >= 500 || (this.connections.get(subject) ?? 0) >= 3) {
        throw new HttpException("Too many event connections", 429);
      }
      this.totalConnections++;
      this.connections.set(subject, (this.connections.get(subject) ?? 0) + 1);
      return merge(of({ comment: "connected" } as MessageEvent), updates, heartbeat).pipe(
        takeUntil(timer(Math.max(0, expiresAt - Date.now()))),
        finalize(() => {
          this.totalConnections--;
          const count = (this.connections.get(subject) ?? 1) - 1;
          if (count) this.connections.set(subject, count);
          else this.connections.delete(subject);
        }),
      );
    });
  }
}
