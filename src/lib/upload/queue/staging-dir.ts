/** OPFS directory holding the bytes of unfinished uploads (staging.ts). No imports: the device wipe loads it. */
export const UPLOAD_STAGING_DIRECTORY = ".airsend-uploads";

/** "Clear data on this device": every staged upload copy. True when gone or never there. */
export async function removeUploadStaging(): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || typeof navigator.storage?.getDirectory !== "function") return true;
    const root = await navigator.storage.getDirectory();
    await root.removeEntry(UPLOAD_STAGING_DIRECTORY, { recursive: true });
    return true;
  } catch (err) {
    return (err as { name?: string })?.name === "NotFoundError";
  }
}
