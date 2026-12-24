/**
 * Incremental parser for the AI compose stream (text/event-stream where every event is a single
 * `data:` line of JSON). Lines starting with ":" are keep-alives. Pure, so it is tested without a
 * network.
 */
export type ComposeEvent =
  | { delta: string }
  | { done: true; truncated?: boolean; usage?: { input_tokens: number; output_tokens: number } }
  | { error: { code: string; message: string } };

export function createSseParser(onEvent: (event: ComposeEvent) => void) {
  let buffer = "";
  let data: string[] = [];

  const dispatch = () => {
    if (data.length === 0) return;
    const payload = data.join("\n");
    data = [];
    try {
      const parsed = JSON.parse(payload) as ComposeEvent;
      if (parsed && typeof parsed === "object") onEvent(parsed);
    } catch {
      /* not JSON: ignore */
    }
  };

  const line = (raw: string) => {
    const l = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    if (l === "") return dispatch();
    if (l.startsWith(":")) return;
    const colon = l.indexOf(":");
    const field = colon === -1 ? l : l.slice(0, colon);
    let value = colon === -1 ? "" : l.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "data") data.push(value);
  };

  return {
    push(chunk: string) {
      buffer += chunk;
      let nl: number;
      while ((nl = buffer.indexOf("\n")) !== -1) {
        line(buffer.slice(0, nl));
        buffer = buffer.slice(nl + 1);
      }
    },
    /** End of stream: a last event without its blank line still counts. */
    end() {
      if (buffer) line(buffer);
      buffer = "";
      dispatch();
    },
  };
}

/** Keeps the start of a quoted thread (the newest message comes first in a reply). */
export function capThread(thread: string, max: number): string {
  if (thread.length <= max) return thread;
  const cut = thread.slice(0, max);
  const lastBreak = cut.lastIndexOf("\n");
  return lastBreak > max * 0.8 ? cut.slice(0, lastBreak) : cut;
}
