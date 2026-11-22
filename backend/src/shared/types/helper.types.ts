// HELPER TYPES FILE

/*----------------------------------
- TYPES
----------------------------------*/

// Options for uploading a raw buffer or string body to S3
export type UploadFileOptions = {
  Bucket: string;
  Key: string;
  Body: Buffer | string;
  ContentType?: string;
  ACL: "private" | "public-read";
};

// Options for uploading a local file from disk to S3
export type UploadLocalFileOptions = {
  localFilePath: string;
  Bucket: string;
  Key?: string;
  ContentType?: string;
  ACL: "private" | "public-read";
};

// Options for serializing and uploading a JSON object to S3
export type UploadJsonOptions = {
  jsonData: unknown;
  Bucket: string;
  Key: string;
  ACL: "private" | "public-read";
};
