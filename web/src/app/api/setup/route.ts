import { randomBytes } from "node:crypto";
import { mkdir, open, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { MongoClient, ObjectId } from "mongodb";
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";
import { hashPassword, isValidEmail, normalizeEmail } from "@/server/auth";
import { configPath, isConfigured, type SavedConfig } from "@/server/config";
import { getOrCreateSetupToken, setupTokenPath, verifySetupToken } from "@/server/setup-token";

export const runtime = "nodejs";

export const GET = async () => {
  if (isConfigured()) {
    return NextResponse.json({ error: "Setup is already complete." }, { status: 409 });
  }
  try {
    await getOrCreateSetupToken(configPath);
    return NextResponse.json({ ready: true });
  } catch {
    return NextResponse.json({ error: "Unable to prepare setup." }, { status: 500 });
  }
};

export const POST = async (request: NextRequest) => {
  if (isConfigured()) {
    return NextResponse.json({ error: "Setup is already complete." }, { status: 409 });
  }

  let input: Record<string, unknown>;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid setup form." }, { status: 400 });
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return NextResponse.json({ error: "Invalid setup form." }, { status: 400 });
  }
  try {
    if (!(await verifySetupToken(configPath, input.setupToken))) {
      return NextResponse.json({ error: "Invalid setup code." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "Unable to verify setup code." }, { status: 500 });
  }
  const requiredFields = [
    "MONGODB_URI", "ORACLE_MEDIA_BUCKET_NAMESPACE", "ORACLE_MEDIA_BUCKET_REGION",
    "ORACLE_MEDIA_BUCKET_NAME", "ORACLE_MEDIA_BUCKET_ENDPOINT",
    "ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID", "ORACLE_MEDIA_BUCKET_TOKEN",
    "adminEmail", "adminPassword",
  ];
  if (requiredFields.some((key) => typeof input[key] !== "string" || !(input[key] as string).trim())) {
    return NextResponse.json({ error: "Complete every required field." }, { status: 400 });
  }
  const resendKey = typeof input.RESEND_API_KEY === "string" ? input.RESEND_API_KEY.trim() : "";
  const resendFrom = typeof input.RESEND_FROM_EMAIL === "string" ? input.RESEND_FROM_EMAIL.trim() : "";
  if (Boolean(resendKey) !== Boolean(resendFrom)) {
    return NextResponse.json({ error: "Enter both Resend fields, or leave both blank." }, { status: 400 });
  }
  const config = Object.fromEntries(
    requiredFields.filter((key) => key !== "adminEmail" && key !== "adminPassword")
      .map((key) => [key, (input[key] as string).trim()])
  ) as SavedConfig;
  config.RESEND_API_KEY = resendKey;
  config.RESEND_FROM_EMAIL = resendFrom;
  config.MONGODB_DATABASE = typeof input.MONGODB_DATABASE === "string"
    ? input.MONGODB_DATABASE.trim() : "";
  config.AUTH_JWT_SECRET = randomBytes(32).toString("hex");
  const adminEmail = normalizeEmail(input.adminEmail as string);
  const adminPassword = input.adminPassword as string;
  if (!isValidEmail(adminEmail) || adminPassword.length < 8) {
    return NextResponse.json({ error: "Enter a valid admin email and password of at least 8 characters." }, { status: 400 });
  }
  let mongoUrl: URL;
  try {
    mongoUrl = new URL(config.MONGODB_URI);
  } catch {
    return NextResponse.json({ error: "Enter a valid MongoDB URI." }, { status: 400 });
  }
  if (!(["mongodb:", "mongodb+srv:"] as string[]).includes(mongoUrl.protocol)) {
    return NextResponse.json({ error: "Enter a MongoDB connection URI." }, { status: 400 });
  }
  if (!config.MONGODB_DATABASE && !mongoUrl.pathname.slice(1)) {
    return NextResponse.json({ error: "Add a MongoDB database name or include one in the URI." }, { status: 400 });
  }
  let endpoint: URL;
  try {
    endpoint = new URL(config.ORACLE_MEDIA_BUCKET_ENDPOINT);
  } catch {
    return NextResponse.json({ error: "Enter a valid storage endpoint URL." }, { status: 400 });
  }
  if (endpoint.protocol !== "https:") {
    return NextResponse.json({ error: "The storage endpoint must use HTTPS." }, { status: 400 });
  }

  await mkdir(dirname(configPath), { recursive: true, mode: 0o700 });
  const lockPath = join(dirname(configPath), "setup.lock");
  let lock;
  try {
    lock = await open(lockPath, "wx", 0o600);
  } catch {
    return NextResponse.json({ error: "Setup is already in progress." }, { status: 409 });
  }
  let stage = "MongoDB";
  let mongo: MongoClient | undefined;
  let storage: S3Client | undefined;
  try {
    if (isConfigured()) throw new Error("Setup is already complete.");
    mongo = new MongoClient(config.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await mongo.connect();
    const databaseName = config.MONGODB_DATABASE || decodeURIComponent(new URL(config.MONGODB_URI).pathname.slice(1));
    const db = mongo.db(databaseName);
    await db.command({ ping: 1 });
    const users = db.collection("users");
    if (await users.findOne({})) throw new Error("This database already has users. Choose an empty database.");

    stage = "Oracle Object Storage";
    storage = new S3Client({
      endpoint: config.ORACLE_MEDIA_BUCKET_ENDPOINT,
      region: config.ORACLE_MEDIA_BUCKET_REGION,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID,
        secretAccessKey: config.ORACLE_MEDIA_BUCKET_TOKEN,
      },
    });
    const probeKey = `photoshots-setup/${randomBytes(12).toString("hex")}`;
    await storage.send(new PutObjectCommand({ Bucket: config.ORACLE_MEDIA_BUCKET_NAME, Key: probeKey, Body: "setup test" }));
    await storage.send(new DeleteObjectCommand({ Bucket: config.ORACLE_MEDIA_BUCKET_NAME, Key: probeKey }));

    if (resendKey) {
      stage = "Resend";
      const emailCheck = await fetch("https://api.resend.com/domains", {
        headers: { Authorization: `Bearer ${config.RESEND_API_KEY}` },
        signal: AbortSignal.timeout(10000),
      });
      if (!emailCheck.ok) throw new Error("Resend API key could not be verified.");
    }

    stage = "administrator creation";
    await users.createIndex({ email: 1 }, { unique: true, name: "unique_user_email" });
    const now = new Date();
    await users.insertOne({
      _id: new ObjectId(), email: adminEmail, name: "Admin", role: "admin",
      passwordHash: await hashPassword(adminPassword), emailVerifiedAt: now,
      createdAt: now, updatedAt: now,
    });
    const tempPath = `${configPath}.${randomBytes(8).toString("hex")}.tmp`;
    try {
      await writeFile(tempPath, JSON.stringify(config, null, 2), { mode: 0o600, flag: "wx" });
      await rename(tempPath, configPath);
    } catch (error) {
      await rm(tempPath, { force: true });
      await users.deleteOne({ email: adminEmail, role: "admin" });
      throw error;
    }
    await rm(setupTokenPath(configPath), { force: true }).catch((error) => {
      console.error("Unable to remove the completed setup code:", error instanceof Error ? error.name : "unknown error");
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`Setup failed during ${stage}:`, error instanceof Error ? error.name : "unknown error");
    return NextResponse.json({ error: `${stage} check failed. Check the details and try again.` }, { status: 400 });
  } finally {
    await mongo?.close();
    storage?.destroy();
    await lock.close();
    await rm(lockPath, { force: true });
  }
};
