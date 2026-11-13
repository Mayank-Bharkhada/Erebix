// BUCKET HELPER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// NODE
import fs from "fs";
import path from "path";

// AWS SDK
import S3 from "aws-sdk/clients/s3";
// TYPES
import {
  UploadFileOptions,
  UploadJsonOptions,
  UploadLocalFileOptions,
} from "@/shared/types/helper.types";

// CONFIG
import envConfigs from "@/configs/env.config";

/*----------------------------------
- S3 CLIENT
----------------------------------*/

// Optimized for VPC Gateway Endpoint — path-style URLs, retries, timeouts
const s3 = new S3({
  region: envConfigs.aws.region,
  maxRetries: 3,
  retryDelayOptions: {
    customBackoff: function (retryCount) {
      return Math.pow(2, retryCount) * 100;
    },
  },
  httpOptions: {
    timeout: 30000, // 30 seconds timeout
    connectTimeout: 5000, // 5 seconds connection timeout
  },
  // VPC Gateway Endpoint requires path-style URLs
  s3ForcePathStyle: true,
  signatureVersion: "v4",
});

/*----------------------------------
- HELPERS
----------------------------------*/

export async function uploadFileToS3(
  options: UploadFileOptions
): Promise<string> {
  const {
    Bucket,
    Key,
    Body,
    ContentType = "application/octet-stream",
    ACL = "private",
  } = options;
  try {
    // Always use multipart upload with optimized settings
    const result = await s3
      .upload(
        {
          Bucket,
          Key,
          Body,
          ContentType,
          ACL,
        },
        {
          partSize: 10 * 1024 * 1024, 
          queueSize: 5, 
        }
      )
      .promise();
    return result.Location;
  } catch (err) {
    console.error("S3 upload error:", err);
    throw err;
  }
}

export async function uploadLocalFileToS3(
  options: UploadLocalFileOptions
): Promise<string> {
  const { localFilePath, Bucket, Key, ContentType, ACL } = options;
  const fileContent = fs.readFileSync(localFilePath);
  const fileKey = Key || path.basename(localFilePath);
  return uploadFileToS3({
    Bucket,
    Key: fileKey,
    Body: fileContent,
    ContentType,
    ACL,
  });
}

export async function uploadJsonToS3(
  options: UploadJsonOptions
): Promise<string> {
  const { jsonData, Bucket, Key, ACL } = options;

  // Skip minification for better performance - S3 can handle compression
  const jsonString = JSON.stringify(jsonData);
  const buffer = Buffer.from(jsonString);

  return uploadFileToS3({
    Bucket,
    Key,
    Body: buffer,
    ContentType: "application/json",
    ACL,
  });
}
