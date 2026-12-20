import { Collection, Db, MongoClient, ObjectId } from "mongodb";
import { getConfigValue } from "./config";

export type UserDocument = {
  _id: ObjectId;
  name?: string;
  email: string;
  passwordHash: string;
  role?: "user" | "admin";
  pinnedAlbumIds?: ObjectId[];
  storageLimitBytes?: number;
  storageAllocatedBytes?: number;
  emailVerifiedAt?: Date;
  accessApprovedAt?: Date;
  emailVerificationTokenHash?: string;
  emailVerificationTokenExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type InvitationDocument = {
  _id: ObjectId;
  email: string;
  tokenHash: string;
  tokenExpiresAt: Date;
  invitedByUserId: ObjectId;
  invitedByEmail: string;
  acceptedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type LoginAttemptDocument = {
  _id: string;
  attempts: number;
  windowStartedAt: Date;
  expiresAt: Date;
};

export type MediaShareDocument = {
  userId: ObjectId;
  email: string;
  sharedAt: Date;
};

export type MediaDocument = {
  _id: ObjectId;
  ownerId: ObjectId;
  ownerEmail: string;
  albumId?: ObjectId;
  fileName: string;
  contentType: string;
  size: number;
  objectKey: string;
  multipartUploadId?: string;
  partSize?: number;
  status: "pending" | "ready";
  processing?: {
    state: "queued" | "processing" | "ready" | "failed" | "unsupported";
    generation: number;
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
  sharedWith: MediaShareDocument[];
  createdAt: Date;
  updatedAt: Date;
};

export type AlbumShareDocument = {
  userId: ObjectId;
  email: string;
  sharedAt: Date;
};

export type AlbumDocument = {
  _id: ObjectId;
  ownerId: ObjectId;
  ownerEmail: string;
  name: string;
  sharedWith: AlbumShareDocument[];
  createdAt: Date;
  updatedAt: Date;
};

export type StyleAnalysis = {
  brightness: number;
  contrast: number;
  warmth: number;
  saturation: number;
  shadows: number;
  highlights: number;
  palette: string[];
};

export type StyleReferenceDocument = {
  fileName: string;
  preview: string;
  analysis: StyleAnalysis;
};

export type StyleDocument = {
  _id: ObjectId;
  ownerId: ObjectId;
  name: string;
  references: StyleReferenceDocument[];
  analysis: StyleAnalysis;
  createdAt: Date;
  updatedAt: Date;
};

const getRequiredEnv = (name: string) => {
  const value = getConfigValue(name as "MONGODB_URI");

  if (!value) {
    throw new Error(`${name} is required`);
  }

  return value;
};

const getMongoDatabaseName = () => {
  if (getConfigValue("MONGODB_DATABASE")) {
    return getConfigValue("MONGODB_DATABASE");
  }

  const mongoUri = getRequiredEnv("MONGODB_URI");
  const databaseName = new URL(mongoUri).pathname.replace(/^\//, "");

  if (!databaseName) {
    throw new Error(
      "MONGODB_URI must include a database path or MONGODB_DATABASE must be set"
    );
  }

  return decodeURIComponent(databaseName);
};

declare global {
  var photoshotsMongoClientPromise: Promise<MongoClient> | undefined;
  var photoshotsUsersIndexPromise: Promise<string> | undefined;
  var photoshotsInvitationsIndexPromise: Promise<string[]> | undefined;
  var photoshotsMediaIndexPromise: Promise<string[]> | undefined;
  var photoshotsAlbumsIndexPromise: Promise<string[]> | undefined;
  var photoshotsLoginAttemptsIndexPromise: Promise<string> | undefined;
  var photoshotsStylesIndexPromise: Promise<string> | undefined;
}

export const getMongoClient = () => {
  if (!global.photoshotsMongoClientPromise) {
    global.photoshotsMongoClientPromise = new MongoClient(
      getRequiredEnv("MONGODB_URI"),
      {
        connectTimeoutMS: 5000,
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 10,
      }
    )
      .connect()
      .catch((error) => {
        global.photoshotsMongoClientPromise = undefined;
        throw error;
      });
  }

  return global.photoshotsMongoClientPromise;
};

export const getMongoDb = async (): Promise<Db> => {
  const client = await getMongoClient();
  return client.db(getMongoDatabaseName());
};

export const getUsersCollection = async (): Promise<Collection<UserDocument>> => {
  const db = await getMongoDb();
  const users = db.collection<UserDocument>("users");

  if (!global.photoshotsUsersIndexPromise) {
    global.photoshotsUsersIndexPromise = users.createIndex(
      { email: 1 },
      { unique: true, name: "unique_user_email" }
    );
  }

  await global.photoshotsUsersIndexPromise;

  return users;
};

export const getInvitationsCollection = async (): Promise<
  Collection<InvitationDocument>
> => {
  const db = await getMongoDb();
  const invitations = db.collection<InvitationDocument>("invitations");

  if (!global.photoshotsInvitationsIndexPromise) {
    global.photoshotsInvitationsIndexPromise = Promise.all([
      invitations.createIndex(
        { email: 1 },
        { unique: true, name: "unique_invitation_email" }
      ),
      invitations.createIndex(
        { tokenHash: 1 },
        { unique: true, name: "unique_invitation_token" }
      ),
    ]);
  }

  await global.photoshotsInvitationsIndexPromise;

  return invitations;
};

export const getMediaCollection = async (): Promise<Collection<MediaDocument>> => {
  const db = await getMongoDb();
  const media = db.collection<MediaDocument>("media");

  if (!global.photoshotsMediaIndexPromise) {
    global.photoshotsMediaIndexPromise = Promise.all([
      media.createIndex({ ownerId: 1, createdAt: -1 }, { name: "owner_media" }),
      media.createIndex({ albumId: 1, createdAt: -1 }, { name: "album_media" }),
      media.createIndex(
        { "sharedWith.userId": 1, createdAt: -1 },
        { name: "shared_media" }
      ),
      media.createIndex({ objectKey: 1 }, { unique: true, name: "object_key" }),
    ]);
  }

  await global.photoshotsMediaIndexPromise;

  return media;
};

export const getAlbumsCollection = async (): Promise<Collection<AlbumDocument>> => {
  const db = await getMongoDb();
  const albums = db.collection<AlbumDocument>("albums");

  if (!global.photoshotsAlbumsIndexPromise) {
    global.photoshotsAlbumsIndexPromise = Promise.all([
      albums.createIndex({ ownerId: 1, createdAt: -1 }, { name: "owner_albums" }),
      albums.createIndex(
        { "sharedWith.userId": 1, createdAt: -1 },
        { name: "shared_albums" }
      ),
    ]);
  }

  await global.photoshotsAlbumsIndexPromise;

  return albums;
};

export const getStylesCollection = async (): Promise<Collection<StyleDocument>> => {
  const db = await getMongoDb();
  const styles = db.collection<StyleDocument>("styles");
  if (!global.photoshotsStylesIndexPromise) {
    global.photoshotsStylesIndexPromise = styles.createIndex(
      { ownerId: 1, createdAt: -1 }, { name: "owner_styles" }
    );
  }
  await global.photoshotsStylesIndexPromise;
  return styles;
};

export const getLoginAttemptsCollection = async (): Promise<Collection<LoginAttemptDocument>> => {
  const db = await getMongoDb();
  const attempts = db.collection<LoginAttemptDocument>("login_attempts");
  if (!global.photoshotsLoginAttemptsIndexPromise) {
    global.photoshotsLoginAttemptsIndexPromise = attempts.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: "expire_login_attempts" }
    );
  }
  await global.photoshotsLoginAttemptsIndexPromise;
  return attempts;
};
