// Splitting what is typed or pasted into a To / Cc / Bcc field into one recipient per chip.
//
// Separators: comma, semicolon (Outlook), line breaks, and white space after an address. "Name <address>" stays one
// recipient (spaces in the name don't split it), and so does a quoted name with a comma in it ("Doe, John" <j@x.com>).

/** Where `text` ends: inside a quoted name or an <address>, or outside both. */
function scan(text: string): { quote: boolean; angle: boolean } {
  let quote = false;
  let angle = false;
  for (const ch of text) {
    if (ch === '"' && !angle) quote = !quote;
    else if (ch === "<" && !quote) angle = true;
    else if (ch === ">" && !quote) angle = false;
  }
  return { quote, angle };
}

/** The recipients in `text`, each trimmed, empty ones left out. */
export function splitRecipients(text: string): string[] {
  const out: string[] = [];
  let current = "";
  const push = () => {
    const value = current.trim();
    if (value) out.push(value);
    current = "";
  };
  for (const ch of text) {
    const { quote, angle } = scan(current);
    if (!quote && !angle) {
      if (ch === "," || ch === ";" || ch === "\n" || ch === "\r") {
        push();
        continue;
      }
      // A space ends an address, but not a name: "John Doe <j@x.com>" waits for its <address>
      if (/\s/.test(ch) && current.includes("@")) {
        push();
        continue;
      }
    }
    current += ch;
  }
  push();
  return out;
}

/** Whether a space typed after `text` should turn it into a chip (an address so far, not a name or a quote). */
export function spaceEndsRecipient(text: string): boolean {
  const { quote, angle } = scan(text);
  return !quote && !angle && text.includes("@");
}

/**
 * Splits what is in the field into the recipients already ended by a separator (`finished`) and the one still being
 * typed (`rest`). Catches separators that arrive without a key event: phone keyboards (key "Unidentified"), drag and
 * drop, autofill, a paste the browser handled itself.
 */
export function splitTyped(text: string): { finished: string; rest: string } {
  let quote = false;
  let angle = false;
  let segmentHasAt = false;
  let cut = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' && !angle) quote = !quote;
    else if (ch === "<" && !quote) angle = true;
    else if (ch === ">" && !quote) angle = false;
    else if (!quote && !angle) {
      if (ch === "," || ch === ";" || ch === "\n" || ch === "\r" || (/\s/.test(ch) && segmentHasAt)) {
        cut = i;
        segmentHasAt = false;
        continue;
      }
    }
    if (ch === "@") segmentHasAt = true;
  }
  return { finished: text.slice(0, cut + 1), rest: text.slice(cut + 1) };
}

/** Whether pasted text holds more than a plain single address, so it is split instead of pasted as is. */
export const hasRecipientSeparator = (text: string): boolean => /[,;\s]/.test(text.trim());
