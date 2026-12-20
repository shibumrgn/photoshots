import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListPartsCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { CompletedUploadPart } from "./media";
import { getConfigValue } from "./config";

const PRESIGNED_URL_EXPIRES_SECONDS = 60 * 10;

const getRequiredEnv = (name: string) => {
  const value = getConfigValue(name as "ORACLE_MEDIA_BUCKET_NAME");

  if (!value) {
    throw new Error(`${name} is required`);
  }

  return value;
};

const getBucketName = () => getRequiredEnv("ORACLE_MEDIA_BUCKET_NAME");

let storageClient: S3Client | null = null;

export const getMediaStorageClient = () => {
  if (!storageClient) {
    storageClient = new S3Client({
      credentials: {
        accessKeyId: getRequiredEnv("ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID"),
        secretAccessKey: getRequiredEnv("ORACLE_MEDIA_BUCKET_TOKEN"),
      },
      endpoint: getRequiredEnv("ORACLE_MEDIA_BUCKET_ENDPOINT"),
      forcePathStyle: true,
      region: getRequiredEnv("ORACLE_MEDIA_BUCKET_REGION"),
    });
  }

  return storageClient;
};

export const createUploadUrl = (input: {
  objectKey: string;
  contentType: string;
}) => {
  const command = new PutObjectCommand({
    Bucket: getBucketName(),
    ContentType: input.contentType,
    Key: input.objectKey,
    Metadata: {
      namespace: getObjectNamespace(),
    },
  });

  return getSignedUrl(getMediaStorageClient(), command, {
    expiresIn: PRESIGNED_URL_EXPIRES_SECONDS,
  });
};

export const createMultipartUpload = async (input: {
  objectKey: string;
  contentType: string;
}) => {
  const command = new CreateMultipartUploadCommand({
    Bucket: getBucketName(),
    ContentType: input.contentType,
    Key: input.objectKey,
    Metadata: {
      namespace: getObjectNamespace(),
    },
  });
  const result = await getMediaStorageClient().send(command);

  if (!result.UploadId) {
    throw new Error("Unable to create multipart upload.");
  }

  return result.UploadId;
};

export const createUploadPartUrl = (input: {
  objectKey: string;
  partNumber: number;
  uploadId: string;
  size: number;
}) => {
  const command = new UploadPartCommand({
    Bucket: getBucketName(),
    Key: input.objectKey,
    PartNumber: input.partNumber,
    UploadId: input.uploadId,
    ContentLength: input.size,
  });

  return getSignedUrl(getMediaStorageClient(), command, {
    expiresIn: PRESIGNED_URL_EXPIRES_SECONDS,
  });
};

export const listUploadedParts = async (input: {
  objectKey: string;
  uploadId: string;
}) => {
  const parts: CompletedUploadPart[] = [];
  let partNumberMarker: string | undefined;

  do {
    const result = await getMediaStorageClient().send(
      new ListPartsCommand({
        Bucket: getBucketName(),
        Key: input.objectKey,
        PartNumberMarker: partNumberMarker,
        UploadId: input.uploadId,
      })
    );

    for (const part of result.Parts ?? []) {
      if (part.ETag && part.PartNumber && part.Size !== undefined) {
        parts.push({
          etag: part.ETag,
          partNumber: part.PartNumber,
          size: part.Size,
        });
      }
    }

    partNumberMarker = result.NextPartNumberMarker;
  } while (partNumberMarker);

  return parts.sort((a, b) => a.partNumber - b.partNumber);
};

export const completeMultipartUpload = (input: {
  objectKey: string;
  uploadId: string;
  parts: CompletedUploadPart[];
}) => {
  const command = new CompleteMultipartUploadCommand({
    Bucket: getBucketName(),
    Key: input.objectKey,
    MultipartUpload: {
      Parts: input.parts.map((part) => ({
        ETag: part.etag,
        PartNumber: part.partNumber,
      })),
    },
    UploadId: input.uploadId,
  });

  return getMediaStorageClient().send(command);
};

export const getObjectSize = async (objectKey: string) => {
  const result = await getMediaStorageClient().send(new HeadObjectCommand({
    Bucket: getBucketName(),
    Key: objectKey,
  }));
  return result.ContentLength;
};

export const getObjectHeader = async (objectKey: string): Promise<Uint8Array> => {
  const result = await getMediaStorageClient().send(new GetObjectCommand({
    Bucket: getBucketName(), Key: objectKey, Range: "bytes=0-63",
  }));
  if (!result.Body) throw new Error("Media content is missing.");
  if (result.ContentLength && result.ContentLength > 64) throw new Error("Storage ignored photo header range request.");
  return result.Body.transformToByteArray();
};

export const abortMultipartUpload = (input: {
  objectKey: string;
  uploadId: string;
}) => {
  const command = new AbortMultipartUploadCommand({
    Bucket: getBucketName(),
    Key: input.objectKey,
    UploadId: input.uploadId,
  });

  return getMediaStorageClient().send(command);
};

export const createDownloadUrl = (objectKey: string) => {
  const command = new GetObjectCommand({
    Bucket: getBucketName(),
    Key: objectKey,
  });

  return getSignedUrl(getMediaStorageClient(), command, {
    expiresIn: PRESIGNED_URL_EXPIRES_SECONDS,
  });
};

export const deleteObject = (objectKey: string) => {
  const command = new DeleteObjectCommand({
    Bucket: getBucketName(),
    Key: objectKey,
  });

  return getMediaStorageClient().send(command);
};

export const getObjectNamespace = () =>
  getRequiredEnv("ORACLE_MEDIA_BUCKET_NAMESPACE");
