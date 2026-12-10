import { db } from ".";

export function isOfsSupported() {
  return (
    "showDirectoryPicker" in window &&
    "getFileHandle" in FileSystemDirectoryHandle.prototype &&
    "createWritable" in FileSystemFileHandle.prototype
  );
}

type StoredFile = {
  blob: Blob;
  name: string;
  type: string;
  /** UUID / stored filename the server gave this file when it was uploaded. */
  serverId?: string;
  serverName?: string;
};

class FileSystemStorage {
  /**
   * Store one or multiple files per email + tabId
   */
  async storeFiles(
    email: string,
    input: { tabId: string; files: File[]; server?: { id: string; name: string } }
  ) {
    const data: StoredFile[] = input.files.map((f) => ({
      blob: f,
      name: f.name,
      type: f.type,
      serverId: input.server?.id,
      serverName: input.server?.name,
    }));

    const key = [email, input.tabId];
    const existing = await db.files.get(key);

    if (existing) {
      await db.files.put({
        email,
        tabId: input.tabId,
        files: [...existing.files, ...data],
      });
    } else {
      await db.files.put({
        email,
        tabId: input.tabId,
        files: data,
      });
    }
  }

  /**
   * Get actual File objects for a given email + tabId
   */
  async getFiles(email: string, tabId: string): Promise<File[]> {
    const record = await db.files.get([email, tabId]);
    if (!record) return [];

    return record.files.map(
      (f: StoredFile) => new File([f.blob], f.name, { type: f.type })
    );
  }

  /** Like getFiles, but with the server id each file was uploaded under. */
  async getStoredFiles(
    email: string,
    tabId: string
  ): Promise<{ file: File; serverId?: string; serverName?: string }[]> {
    const record = await db.files.get([email, tabId]);
    if (!record) return [];

    return record.files.map((f: StoredFile) => ({
      file: new File([f.blob], f.name, { type: f.type }),
      serverId: f.serverId,
      serverName: f.serverName,
    }));
  }

  /**
   * Delete one file by filename for a given email + tabId
   */
  async deleteFile(email: string, tabId: string, filename: string) {
    const record = await db.files.get([email, tabId]);
    if (!record) return;

    const filteredFiles = record.files.filter((f: StoredFile) => f.name !== filename);

    if (filteredFiles.length === 0) {
      await db.files.where("email+tabId").equals([email, tabId]).delete();
    } else {
      await db.files.put({ email, tabId, files: filteredFiles });
    }
  }

  /**
   * Clear all stored items
   */
  clear() {
    db.files.clear();
  }
}

export const ofss = new FileSystemStorage();
