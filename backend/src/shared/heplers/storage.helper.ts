// STORAGE HELPER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// NODE
import * as fs from "fs";
import * as path from "path";

// MOMENT
import moment from "moment";

// HELPERS
import { uploadJsonToS3 } from "./buccket.helper";
import { processInParallelChunks } from "@/shared/utils/common.utils";

/*----------------------------------
- HELPERS
----------------------------------*/

export const storeJSONData = async (options: {
  path: string;
  json: object;
  name: string;
}): Promise<string> => {
  const { path: subDirPath, json, name } = options;

  const newData = {
    timestamp: moment.utc().valueOf(),
    data: json,
  };

  const dirPath = path.join(process.cwd(), "storage/todo", subDirPath);
  const fullPath = path.join(dirPath, name);

  await fs.promises.mkdir(dirPath, { recursive: true });

  try {
    const existingContent = await fs.promises.readFile(fullPath, "utf8");
    const existingData = JSON.parse(existingContent);
    const dataArray = Array.isArray(existingData)
      ? existingData
      : [existingData];
    dataArray.push(newData);
    await fs.promises.writeFile(fullPath, JSON.stringify(dataArray), "utf8");
  } catch {
    await fs.promises.writeFile(fullPath, JSON.stringify([newData]), "utf8");
  }

  return fullPath;
};

export const readData = async <T = any>(
  filePath: string
): Promise<T | null> => {
  try {
    const content = await fs.promises.readFile(filePath, "utf8");
    return content as T;
  } catch {
    return null;
  }
};

export const getFiles = async (dirPath: string): Promise<string[]> => {
  try {
    return await fs.promises.readdir(dirPath);
  } catch {
    return [];
  }
};

export const deleteFile = async (filePath: string): Promise<boolean> => {
  try {
    await fs.promises.unlink(filePath);
    return true;
  } catch {
    return false;
  }
};

const moveFile = async (
  filePath: string,
  targetDir: string,
  fileName: string
) => {
  await fs.promises.mkdir(targetDir, { recursive: true });

  try {
    const fileContent = await fs.promises.readFile(filePath, "utf8");
    const targetPath = path.join(targetDir, fileName);
    await fs.promises.writeFile(targetPath, fileContent, "utf8");
    await fs.promises.unlink(filePath);
  } catch (error) {
    throw new Error(`Failed to move file ${filePath}: ${error}`);
  }
};

const processFilesInDirectory = async (
  basePath: string,
  processFile: (
    filePath: string,
    providerName: string,
    category: string,
    fileName: string
  ) => Promise<void>
) => {
  try {
    const providers = await fs.promises.readdir(basePath);

    if (providers.length === 0) {
      return;
    }

    for (const providerName of providers) {
      const providerPath = path.join(basePath, providerName);
      const providerStat = await fs.promises.stat(providerPath);

      if (!providerStat.isDirectory()) {
        continue;
      }

      const categories = await fs.promises.readdir(providerPath);

      for (const category of categories) {
        const categoryPath = path.join(providerPath, category);
        const categoryStat = await fs.promises.stat(categoryPath);

        if (!categoryStat.isDirectory()) {
          continue;
        }

        const files = await fs.promises.readdir(categoryPath);
        const jsonFiles = files.filter((fileName) =>
          fileName.endsWith(".json")
        );

        if (jsonFiles.length === 0) {
          continue;
        }

        // Process files in chunks of 100, processing each file sequentially within each chunk
        await processInParallelChunks(jsonFiles, 100, 100, async (fileBatch) => {
          for (const fileName of fileBatch) {
            const filePath = path.join(categoryPath, fileName);
            await processFile(filePath, providerName, category, fileName);
          }
        });
      }
    }

    await cleanupEmptyDirectories(basePath);
  } catch (err) {
    console.error(`Error processing files in ${basePath}:`, err);
  }
};

export const processInProgressFiles = async () => {
  const inProgressBasePath = path.join(process.cwd(), "storage/progress");

  await processFilesInDirectory(
    inProgressBasePath,
    async (filePath, providerName, category, fileName) => {
      try {
        const fileContent = await fs.promises.readFile(filePath, "utf8");
        const jsonData = JSON.parse(fileContent);
        const fileId = path.parse(fileName).name;
        const now = moment.utc();

        await uploadJsonToS3({
          jsonData,
          Bucket: "frontgateseats-historical-data",
          Key: `${providerName}/${category}/${fileId}/${now.format("YYYY/MM/DD")}/${now.format("HHmmss")}.json`,
          ACL: "private",
        });

        await fs.promises.unlink(filePath);
      } catch (err) {
        console.error(
          `S3 upload failed for ${providerName}/${category}/${fileName}:`,
          err
        );

        const errorDir = path.join(
          process.cwd(),
          "storage/error",
          moment.utc().valueOf().toString(),
          providerName,
          category
        );
        try {
          await moveFile(filePath, errorDir, fileName);
        } catch (moveErr) {
          console.error(
            `Failed to move file to error directory: ${moveErr}`
          );
        }
      }
    }
  );
};

export const processErrorFiles = async () => {
  const errorBasePath = path.join(process.cwd(), "storage/error");

  try {
    const timestampFolders = await fs.promises.readdir(errorBasePath);

    if (timestampFolders.length === 0) {
      return;
    }

    // Process timestamp folders in batches to avoid memory issues
    const batchSize = 10;
    for (let i = 0; i < timestampFolders.length; i += batchSize) {
      const batch = timestampFolders.slice(i, i + batchSize);

      for (const timestampFolder of batch) {
        const timestampPath = path.join(errorBasePath, timestampFolder);

        try {
          const timestampStat = await fs.promises.stat(timestampPath);
          if (!timestampStat.isDirectory()) {
            continue;
          }

          await processFilesInDirectory(
            timestampPath,
            async (filePath, providerName, category, fileName) => {
              try {
                const fileContent = await fs.promises.readFile(
                  filePath,
                  "utf8"
                );
                const jsonData = JSON.parse(fileContent);

                const fileId = path.parse(fileName).name;
                const timestamp = moment.utc(parseInt(timestampFolder));

                const s3Key = `${providerName}/${category}/${fileId}/${timestamp.format("YYYY/MM/DD")}/${timestamp.format("HHmmss")}.json`;

                await uploadJsonToS3({
                  jsonData,
                  Bucket: "frontgateseats-historical-data",
                  Key: s3Key,
                  ACL: "private",
                });

                await fs.promises.unlink(filePath);
              } catch (err) {
                console.error(
                  `Failed ${providerName}/${category}/${fileName}:`,
                  err instanceof Error ? err.message : String(err)
                );
              }
            }
          );
        } catch (err) {
          console.error(
            `Error processing timestamp folder ${timestampFolder}:`,
            err instanceof Error ? err.message : String(err)
          );
        }
      }
    }

    await cleanupEmptyDirectories(errorBasePath);
  } catch (err) {
    // No error files to process or error accessing error directory
  }
};

export const cleanupEmptyDirectories = async (dirPath: string) => {
  try {
    const items = await fs.promises.readdir(dirPath);

    if (items.length === 0) {
      await fs.promises.rm(dirPath, { recursive: true, force: true });

      const parentDir = path.dirname(dirPath);
      if (parentDir !== dirPath && parentDir !== process.cwd()) {
        await cleanupEmptyDirectories(parentDir);
      }
      return;
    }

    for (const item of items) {
      const itemPath = path.join(dirPath, item);
      const stat = await fs.promises.stat(itemPath);

      if (stat.isDirectory()) {
        await cleanupEmptyDirectories(itemPath);
      }
    }

    const remainingItems = await fs.promises.readdir(dirPath);
    if (remainingItems.length === 0) {
      await fs.promises.rm(dirPath, { recursive: true, force: true });

      const parentDir = path.dirname(dirPath);
      if (parentDir !== dirPath && parentDir !== process.cwd()) {
        await cleanupEmptyDirectories(parentDir);
      }
    }
  } catch (err) {
    // Directory might not exist, ignore
  }
};

export const processTodoFiles = async () => {
  const storageBasePath = path.join(process.cwd(), "storage/todo");

  try {
    const providers = await fs.promises.readdir(storageBasePath);

    for (const providerName of providers) {
      const providerPath = path.join(storageBasePath, providerName);
      const stat = await fs.promises.stat(providerPath);

      if (!stat.isDirectory()) continue;

      const categories = await fs.promises.readdir(providerPath);

      for (const category of categories) {
        const categoryPath = path.join(providerPath, category);
        const categoryStat = await fs.promises.stat(categoryPath);

        if (!categoryStat.isDirectory()) continue;

        const files = await fs.promises.readdir(categoryPath);
        const jsonFiles = files.filter((fileName) =>
          fileName.endsWith(".json")
        );

        await processInParallelChunks(jsonFiles, 1, 1000, async (fileBatch) => {
          for (const fileName of fileBatch) {
            const filePath = path.join(categoryPath, fileName);

            try {
              const progressDir = path.join(
                process.cwd(),
                "storage/progress",
                providerName,
                category
              );
              await moveFile(filePath, progressDir, fileName);
            } catch (err) {
              console.error(
                `Failed to move ${providerName}/${category}/${fileName}:`,
                err
              );

              try {
                const errorDir = path.join(
                  process.cwd(),
                  "storage/error",
                  moment.utc().valueOf().toString(),
                  providerName,
                  category
                );
                await moveFile(filePath, errorDir, fileName);
              } catch (moveErr) {
                console.error(`Failed to move to error directory: ${moveErr}`);
              }
            }
          }
        });
      }
    }

    await cleanupEmptyDirectories(storageBasePath);
    return true;
  } catch (err) {
    console.error("Failed to process todo files:", err);
    return false;
  }
};
