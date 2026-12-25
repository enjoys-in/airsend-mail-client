// SHA-256 (hex) of one chunk with WebCrypto, sent as X-Chunk-SHA256 so a chunk damaged on the way is refused and sent
// again. 8 MB hashes in a few milliseconds. Without WebCrypto (an insecure context) no checksum is sent.

export async function sha256Hex(chunk: Blob): Promise<string | null> {
  const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  if (!subtle) return null;
  try {
    const digest = await subtle.digest("SHA-256", await chunk.arrayBuffer());
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}
