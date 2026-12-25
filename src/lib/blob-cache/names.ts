/** Cache Storage cache holding the bytes of recently opened files (see ./index.ts). Deleted by the device wipe. */
export const BLOB_CACHE_NAME = "airsend-files-blobs"
/** IndexedDB index of that cache. The "airsend-files-" prefix puts it in the device wipe (db/wipe-pending.ts). */
export const BLOB_INDEX_DB = "airsend-files-blob-index"
