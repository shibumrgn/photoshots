import { mkdtemp, open, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { Job, UnrecoverableError } from "bullmq";
import { ObjectId } from "mongodb";
import {
  DEFAULT_RAW_PROFILE, DEFAULT_STANDARD_PROFILE, PROCESS_PHOTO_JOB, PROCESS_PHOTO_QUEUE,
  isProcessPhotoJob, type ProcessPhotoJobV1,
} from "@photoshots/contracts";
import { EventsService } from "./events";
import { MediaService } from "./media";
import { renderJpeg } from "./rawtherapee";
import { StorageService } from "./storage";

const RAW_EXTENSIONS = new Set([".arw", ".cr2", ".cr3", ".dng", ".nef", ".orf", ".raf", ".raw", ".rw2"]);
const STANDARD_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".tif", ".tiff"]);
const RAW_PROFILE = resolve(__dirname, "../../profiles/raw-default-v1.pp3");
const STANDARD_PROFILE = resolve(__dirname, "../../profiles/standard-default-v1.pp3");

const checkRaw = async (path: string, extension: string) => {
  const file = await open(path, "r");
  try {
    const header = Buffer.alloc(32);
    await file.read(header, 0, 32, 0);
    const tiff = header.subarray(0, 4).equals(Buffer.from([0x49, 0x49, 0x2a, 0])) ||
      header.subarray(0, 4).equals(Buffer.from([0x4d, 0x4d, 0, 0x2a]));
    const raf = header.toString("ascii", 0, 16) === "FUJIFILMCCD-RAW ";
    const cr3 = header.toString("ascii", 4, 8) === "ftyp" && ["crx ", "cr3 "].includes(header.toString("ascii", 8, 12));
    const orf = header.toString("ascii", 0, 4) === "IIRO";
    const rw2 = header.subarray(0, 4).equals(Buffer.from([0x49, 0x49, 0x55, 0]));
    const valid = extension === ".raf" ? raf : extension === ".cr3" ? cr3 : extension === ".orf" ? tiff || orf : extension === ".rw2" ? tiff || rw2 : tiff;
    if (!valid) throw new UnrecoverableError("Invalid RAW photo signature");
  } finally { await file.close(); }
};

const checkStandardPhoto = async (path: string, extension: string) => {
  const file = await open(path, "r");
  try {
    const header = Buffer.alloc(8);
    await file.read(header, 0, 8, 0);
    const jpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const png = header.equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const tiff = header.subarray(0, 4).equals(Buffer.from([0x49, 0x49, 0x2a, 0])) ||
      header.subarray(0, 4).equals(Buffer.from([0x4d, 0x4d, 0, 0x2a]));
    const valid = extension === ".jpg" || extension === ".jpeg" ? jpeg : extension === ".png" ? png : tiff;
    if (!valid) throw new UnrecoverableError("Invalid photo signature");
  } finally { await file.close(); }
};

const checkJpeg = async (path: string) => {
  const file = await open(path, "r");
  try {
    const header = Buffer.alloc(3);
    await file.read(header, 0, 3, 0);
    if (header[0] !== 0xff || header[1] !== 0xd8 || header[2] !== 0xff) {
      throw new Error("RawTherapee produced an invalid JPEG");
    }
  } finally {
    await file.close();
  }
  if ((await stat(path)).size < 100) throw new Error("RawTherapee produced an empty JPEG");
};

@Injectable()
@Processor(PROCESS_PHOTO_QUEUE, { concurrency: 1 })
export class PhotoProcessor extends WorkerHost {
  constructor(
    private readonly media: MediaService,
    private readonly storage: StorageService,
    private readonly events: EventsService,
  ) { super(); }

  async process(job: Job<unknown>): Promise<void> {
    if (job.name !== PROCESS_PHOTO_JOB || !isProcessPhotoJob(job.data)) {
      throw new UnrecoverableError("Invalid photo job");
    }
    const data: ProcessPhotoJobV1 = job.data;
    const collection = await this.media.collection();
    const mediaId = new ObjectId(data.mediaId);
    const record = await collection.findOne({ _id: mediaId, status: "ready", "processing.generation": data.generation });
    if (!record || record.processing?.state === "ready" || record.processing?.state === "unsupported") return;
    const extension = extname(record.fileName).toLowerCase();
    const raw = RAW_EXTENSIONS.has(extension) && record.processing?.profileId === DEFAULT_RAW_PROFILE;
    const standard = STANDARD_EXTENSIONS.has(extension) && record.processing?.profileId === DEFAULT_STANDARD_PROFILE;
    if (!raw && !standard) {
      throw new UnrecoverableError("Unsupported processing input");
    }
    await collection.updateOne(
      { _id: mediaId, "processing.generation": data.generation, "processing.state": { $in: ["queued", "processing"] } },
      { $set: { "processing.state": "processing", "processing.startedAt": new Date(), "processing.updatedAt": new Date() } },
    );
    const directory = await mkdtemp(join(tmpdir(), "photoshots-"));
    const input = join(directory, `original${extension}`);
    const output = join(directory, "rendered.jpg");
    try {
      await this.storage.download(record.objectKey, input);
      if (raw) await checkRaw(input, extension);
      else await checkStandardPhoto(input, extension);
      await renderJpeg(input, output, raw ? RAW_PROFILE : STANDARD_PROFILE);
      await checkJpeg(output);
      const outputKey = `processed/${data.mediaId}/${data.generation}.jpg`;
      const outputSize = await this.storage.uploadJpeg(outputKey, output);
      const updated = await collection.updateOne(
        { _id: mediaId, "processing.generation": data.generation, "processing.state": "processing" },
        { $set: {
          "processing.state": "ready",
          "processing.outputObjectKey": outputKey,
          "processing.outputSize": outputSize,
          "processing.finishedAt": new Date(),
          "processing.updatedAt": new Date(),
        }, $unset: { "processing.failureCode": "" } },
      );
      if (updated.modifiedCount) {
        await this.events.publish({ type: "photo-processing-changed", ownerId: record.ownerId.toString(), mediaId: data.mediaId, generation: data.generation }).catch(console.error);
      } else {
        await this.storage.delete(outputKey);
      }
    } catch (error) {
      if (error instanceof UnrecoverableError || job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
        const updated = await collection.updateOne(
          { _id: mediaId, "processing.generation": data.generation, "processing.state": "processing" },
          { $set: {
            "processing.state": "failed",
            "processing.failureCode": error instanceof UnrecoverableError ? "unsupported_input" : "processing_failed",
            "processing.finishedAt": new Date(),
            "processing.updatedAt": new Date(),
          } },
        );
        if (updated.modifiedCount) await this.events.publish({ type: "photo-processing-changed", ownerId: record.ownerId.toString(), mediaId: data.mediaId, generation: data.generation }).catch(console.error);
      }
      throw error;
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
}
