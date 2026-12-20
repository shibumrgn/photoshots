import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { MongoClient, ObjectId, type Collection } from "mongodb";
import type { ProcessingState } from "@photoshots/contracts";
import { config } from "./config";

export type ProcessingRecord = {
  generation: number;
  state: ProcessingState;
  profileId: string;
  outputFormat: "jpeg";
  outputObjectKey?: string;
  outputSize?: number;
  failureCode?: string;
  queuedAt: Date;
  startedAt?: Date;
  finishedAt?: Date;
  updatedAt: Date;
};

export type MediaRecord = {
  _id: ObjectId;
  ownerId: ObjectId;
  fileName: string;
  contentType: string;
  size: number;
  objectKey: string;
  status: "pending" | "ready";
  processing?: ProcessingRecord;
};

@Injectable()
export class MediaService implements OnModuleDestroy {
  private readonly client = new MongoClient(config.mongodbUri, {
    connectTimeoutMS: 5000,
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 10,
  });
  private connection: Promise<MongoClient> | undefined;

  async collection(): Promise<Collection<MediaRecord>> {
    this.connection ??= this.client.connect();
    const client = await this.connection;
    return client.db(config.mongodbDatabase).collection<MediaRecord>("media");
  }

  async get(mediaId: string): Promise<MediaRecord | null> {
    if (!ObjectId.isValid(mediaId)) return null;
    return (await this.collection()).findOne({ _id: new ObjectId(mediaId) });
  }

  async onModuleDestroy() {
    if (this.connection) await this.client.close();
  }
}
