import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Queue } from "bullmq";
import {
  PROCESS_PHOTO_JOB, PROCESS_PHOTO_QUEUE, jobIdFor,
  DEFAULT_STANDARD_PROFILE,
  type ProcessPhotoJobV1,
} from "@photoshots/contracts";
import { MediaService } from "./media";

@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | undefined;

  constructor(
    @InjectQueue(PROCESS_PHOTO_QUEUE) private readonly queue: Queue,
    private readonly media: MediaService,
  ) {}

  async enqueue(data: ProcessPhotoJobV1): Promise<void> {
    const record = await this.media.get(data.mediaId);
    if (!record || record.status !== "ready" ||
        record.processing?.generation !== data.generation ||
        record.processing.profileId !== data.profileId ||
        record.processing.state !== "queued") {
      throw new Error("Photo is not queued for this processing generation");
    }
    await this.queue.add(PROCESS_PHOTO_JOB, data, {
      jobId: jobIdFor(data.mediaId, data.generation),
      attempts: 3,
      backoff: { type: "exponential", delay: 5000 },
      removeOnComplete: { age: 86400, count: 1000 },
      removeOnFail: { age: 604800, count: 1000 },
    });
  }

  async reconcile() {
    const collection = await this.media.collection();
    const legacy = await collection.find({
      status: "ready",
      "processing.state": "unsupported",
      fileName: /\.(jpe?g|png|tiff?)$/i,
    }).limit(100).toArray();
    for (const record of legacy) {
      const generation = (record.processing?.generation ?? 0) + 1;
      const updated = await collection.updateOne(
        { _id: record._id, "processing.state": "unsupported", "processing.generation": record.processing?.generation },
        { $set: { processing: { state: "queued", generation, profileId: DEFAULT_STANDARD_PROFILE, outputFormat: "jpeg", queuedAt: new Date(), updatedAt: new Date() } } },
      );
      if (updated.modifiedCount) await this.enqueue({ schemaVersion: 1, mediaId: record._id.toString(), generation, profileId: DEFAULT_STANDARD_PROFILE });
    }
    const stale = new Date(Date.now() - 15 * 60_000);
    const records = await collection.find({
      status: "ready",
      $or: [
        { "processing.state": "queued" },
        { "processing.state": "processing", "processing.updatedAt": { $lt: stale } },
      ],
    }).limit(100).toArray();
    for (const record of records) {
      const processing = record.processing;
      if (!processing) continue;
      const job = await this.queue.getJob(jobIdFor(record._id.toString(), processing.generation));
      if (job) {
        const state = await job.getState();
        if (state === "waiting" || state === "active" || state === "delayed") continue;
        if (state === "failed") {
          await collection.updateOne(
            { _id: record._id, "processing.generation": processing.generation, "processing.state": { $in: ["queued", "processing"] } },
            { $set: { "processing.state": "failed", "processing.failureCode": "processing_failed", "processing.finishedAt": new Date(), "processing.updatedAt": new Date() } },
          );
          continue;
        }
        if (state === "completed") await job.remove();
      }
      if (processing.state === "processing") {
        await collection.updateOne(
          { _id: record._id, "processing.generation": processing.generation, "processing.state": "processing" },
          { $set: { "processing.state": "queued", "processing.updatedAt": new Date() } },
        );
      }
      try {
        await this.enqueue({ schemaVersion: 1, mediaId: record._id.toString(), generation: processing.generation, profileId: processing.profileId as ProcessPhotoJobV1["profileId"] });
      } catch (error) {
        console.error("Unable to reconcile processing", record._id.toString(), error);
      }
    }
  }

  onModuleInit() {
    this.timer = setInterval(() => void this.reconcile().catch(console.error), 30_000);
    this.timer.unref();
    void this.reconcile().catch(console.error);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
}
