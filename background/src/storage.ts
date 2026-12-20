import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { createWriteStream } from "node:fs";
import { Injectable } from "@nestjs/common";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { config } from "./config";

@Injectable()
export class StorageService {
  private readonly client = new S3Client({
    credentials: {
      accessKeyId: config.oracleAccessKey,
      secretAccessKey: config.oracleSecretKey,
    },
    endpoint: config.oracleEndpoint,
    forcePathStyle: true,
    region: config.oracleRegion,
  });

  async download(objectKey: string, destination: string): Promise<void> {
    const result = await this.client.send(new GetObjectCommand({
      Bucket: config.oracleBucket,
      Key: objectKey,
    }));
    if (!result.Body) throw new Error("Original image is missing");
    if (!result.ContentLength || result.ContentLength > 1_073_741_824) throw new Error("Original image size is invalid");
    await pipeline(result.Body as NodeJS.ReadableStream, createWriteStream(destination, { mode: 0o600 }));
  }

  async uploadJpeg(objectKey: string, source: string): Promise<number> {
    const size = (await stat(source)).size;
    if (size < 4 || size > 1_000_000_000) throw new Error("Invalid processed image size");
    await this.client.send(new PutObjectCommand({
      Bucket: config.oracleBucket,
      Key: objectKey,
      Body: createReadStream(source),
      ContentLength: size,
      ContentType: "image/jpeg",
    }));
    return size;
  }

  async delete(objectKey: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: config.oracleBucket, Key: objectKey }));
  }
}
