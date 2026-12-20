export const PROCESS_PHOTO_QUEUE: "process-photo";
export const PROCESS_PHOTO_JOB: "render-jpeg";
export const DEFAULT_RAW_PROFILE: "raw-default-v1";
export const DEFAULT_STANDARD_PROFILE: "standard-default-v1";
export type ProcessingState = "queued" | "processing" | "ready" | "failed" | "unsupported";
export type ProcessPhotoJobV1 = {
  schemaVersion: 1;
  mediaId: string;
  generation: number;
  profileId: typeof DEFAULT_RAW_PROFILE | typeof DEFAULT_STANDARD_PROFILE;
};
export type PhotoProcessingEventV1 = {
  type: "photo-processing-changed";
  mediaId: string;
  generation: number;
};
export function jobIdFor(mediaId: string, generation: number): string;
export function isProcessPhotoJob(value: unknown): value is ProcessPhotoJobV1;
