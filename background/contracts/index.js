const PROCESS_PHOTO_QUEUE = "process-photo";
const PROCESS_PHOTO_JOB = "render-jpeg";
const DEFAULT_RAW_PROFILE = "raw-default-v1";
const DEFAULT_STANDARD_PROFILE = "standard-default-v1";

const jobIdFor = (mediaId, generation) => `render-${mediaId}-${generation}`;

const isProcessPhotoJob = (value) =>
  value !== null &&
  typeof value === "object" &&
  value.schemaVersion === 1 &&
  typeof value.mediaId === "string" &&
  /^[a-f\d]{24}$/i.test(value.mediaId) &&
  Number.isSafeInteger(value.generation) &&
  value.generation > 0 &&
  (value.profileId === DEFAULT_RAW_PROFILE || value.profileId === DEFAULT_STANDARD_PROFILE);

module.exports = {
  PROCESS_PHOTO_QUEUE,
  PROCESS_PHOTO_JOB,
  DEFAULT_RAW_PROFILE,
  DEFAULT_STANDARD_PROFILE,
  jobIdFor,
  isProcessPhotoJob,
};
