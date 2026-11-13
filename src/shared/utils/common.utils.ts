// COMMON UTILS FILE

/*----------------------------------
- UTILS
----------------------------------*/

// Pause execution for a given number of milliseconds
export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Retry an async function up to `retries` times with optional delay between attempts
export const fetchWithRetry = async <T>(
  fn: () => Promise<T>,
  retries = 1,
  delayMs = 0
): Promise<T> => {
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt < retries - 1) {
        console.warn(`Attempt ${attempt + 1} failed, retrying...`);
        await sleep(delayMs * (attempt + 1)); // exponential backoff
      } else {
        throw err;
      }
    }
  }
  throw new Error("Unreachable code in fetchWithRetry");
};

// Split data into chunks and process them concurrently with optional retry per chunk
export const processInParallelChunks = async <T, R>(
  data: T[],
  chunkSize: number,
  concurrency: number,
  callback: (chunk: T[], index: number) => Promise<R>,
  delayMs = 0,
  retries = 1
): Promise<R[]> => {
  if (!Array.isArray(data)) throw new Error("Data must be an array");

  const results: R[] = [];
  const chunks: T[][] = [];

  // Split into fixed-size chunks
  for (let i = 0; i < data.length; i += chunkSize) {
    chunks.push(data.slice(i, i + chunkSize));
  }

  // Process `concurrency` chunks at a time
  for (let i = 0; i < chunks.length; i += concurrency) {
    const batch = chunks.slice(i, i + concurrency);

    const batchResults = await Promise.all(
      batch.map((chunk, idx) =>
        fetchWithRetry(() => callback(chunk, i + idx), retries, delayMs)
      )
    );

    results.push(...batchResults.filter(Boolean as any));

    if (delayMs > 0 && i + concurrency < chunks.length) {
      await sleep(delayMs);
    }
  }

  return results;
};
