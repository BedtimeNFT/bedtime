import { createHash } from "node:crypto";

import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { assertSafeKey } from "@/lib/manifest";

export type SpacesConfig = {
  key: string;
  secret: string;
  bucket: string;
  region: string;
  endpoint: string;
};

function env(name: string) {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

export function readSpacesConfig(): SpacesConfig | null {
  const key = env("DO_SPACES_ACCESS_KEY");
  const secret = env("DO_SPACES_SECRET_KEY");
  const bucket = env("DO_SPACES_BUCKET");
  if (!key || !secret || !bucket) return null;
  const region = env("DO_SPACES_REGION") || "nyc3";
  const endpoint = (env("DO_SPACES_ENDPOINT") || `https://${region}.digitaloceanspaces.com`).replace(
    /\/+$/,
    "",
  );
  return { key, secret, bucket, region, endpoint };
}

let client: S3Client | undefined;
let clientStamp = "";

function spacesClient(config: SpacesConfig) {
  const stamp = `${config.endpoint}|${config.region}|${config.key}|${createHash("sha256")
    .update(config.secret)
    .digest("hex")
    .slice(0, 16)}`;
  if (!client || clientStamp !== stamp) {
    client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: false,
      credentials: {
        accessKeyId: config.key,
        secretAccessKey: config.secret,
      },
    });
    clientStamp = stamp;
  }
  return client;
}

export function isMissingObject(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String(error.name) : "";
  if (name === "NotFound" || name === "NoSuchKey") return true;
  const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
  return status === 404;
}

export async function getObjectText(config: SpacesConfig, key: string) {
  assertSafeKey(key);
  try {
    const out = await spacesClient(config).send(
      new GetObjectCommand({ Bucket: config.bucket, Key: key }),
    );
    return (await out.Body?.transformToString()) ?? null;
  } catch (error) {
    if (isMissingObject(error)) return null;
    throw error;
  }
}

export async function objectExists(config: SpacesConfig, key: string) {
  assertSafeKey(key);
  try {
    await spacesClient(config).send(new HeadObjectCommand({ Bucket: config.bucket, Key: key }));
    return true;
  } catch (error) {
    if (isMissingObject(error)) return false;
    throw error;
  }
}

export async function presignGet(config: SpacesConfig, key: string, expiresIn: number) {
  assertSafeKey(key);
  const command = new GetObjectCommand({ Bucket: config.bucket, Key: key });
  return getSignedUrl(spacesClient(config), command, { expiresIn });
}

export async function putPrivateObject(
  config: SpacesConfig,
  key: string,
  body: Buffer,
  contentType: string,
) {
  assertSafeKey(key);
  await spacesClient(config).send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "private, max-age=31536000, immutable",
    }),
  );
}
