/**
 * The document the mail frame shows (its srcdoc), as imap-web builds it: the cleaned mail (sanitize-mail.ts) in
 * #as-email-root, on a light or a dark canvas, with readable defaults (images and tables no wider than the frame,
 * wrapped preformatted text, spaced paragraphs) and a content policy that lets nothing load from the network but
 * images, and those only when allowed. No web font: the system's, so opening a mail contacts no one.
 */

export interface MailCanvas {
  /** The canvas is dark: white surfaces of the mail are darkened too. */
  dark: boolean;
  bg: string;
  text: string;
  link: string;
  quote: string;
}

/** The light canvas: paper white, as mails are designed for. */
export const LIGHT_CANVAS: Omit<MailCanvas, "dark"> = { bg: "#ffffff", text: "#1f2328", link: "#0969da", quote: "#d0d7de" };

const FONT = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;

/** Containers a mail paints white: on the dark canvas they take its colors. */
const WHITE_SURFACES = [
  'table[bgcolor="#ffffff" i]', 'table[bgcolor="#fff" i]', 'table[bgcolor="white" i]',
  'td[bgcolor="#ffffff" i]', 'td[bgcolor="#fff" i]', 'td[bgcolor="white" i]',
  'th[bgcolor="#ffffff" i]', 'th[bgcolor="#fff" i]', 'th[bgcolor="white" i]',
  '[style*="background-color:#fff" i]', '[style*="background-color: #fff" i]',
  '[style*="background-color:white" i]', '[style*="background-color: white" i]',
  '[style*="background:#fff" i]', '[style*="background: #fff" i]',
  '[style*="background-color:rgb(255, 255, 255)" i]', '[style*="background-color: rgb(255, 255, 255)" i]',
  "#as-email-root > table", "#as-email-root > div", "#as-email-root > center",
];

const escapeCss = (css: string) => css.replace(/<\/style/gi, "<\\/style");

export function mailFrameDoc({
  html,
  css,
  canvas,
  allowRemoteImages,
}: {
  html: string;
  css: string;
  canvas: MailCanvas;
  allowRemoteImages: boolean;
}): string {
  const { bg, text, link, quote, dark } = canvas;
  const images = allowRemoteImages ? " https: http:" : "";
  const darkSurfaces = dark
    ? `${WHITE_SURFACES.join(",\n")} { background-color: ${bg} !important; color: ${text} !important; }`
    : "";
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob: cid:${images}; font-src data:; media-src 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="${dark ? "dark" : "light"}">
<base target="_blank">
<style>${escapeCss(css)}</style>
<style>
* { box-sizing: border-box; }
html { margin: 0; padding: 0; height: auto !important; min-height: 0 !important; background-color: ${bg} !important; }
body {
  margin: 0; padding: 16px; height: auto !important; min-height: 0 !important; overflow: hidden;
  font-family: ${FONT}; font-size: 14px; line-height: 1.6; word-break: break-word;
  color: ${text}; background-color: ${bg} !important;
}
#as-email-root { display: flow-root; height: auto; }
img { max-width: 100%; height: auto; }
table { max-width: 100% !important; }
#as-email-root > table, #as-email-root > div { max-width: 100% !important; }
pre { max-width: 100%; white-space: pre-wrap; word-break: break-word; }
a { color: ${link}; }
blockquote { border-left: 3px solid ${quote}; margin: 0 0 12px 0; padding-left: 12px; }
p { margin: 0 0 12px 0; }
img[data-blocked-src] { width: 112px !important; height: 24px !important; }
details.as-quote > summary {
  display: inline-block; list-style: none; cursor: pointer; user-select: none;
  margin: 8px 0; padding: 0 8px; border-radius: 6px; line-height: 18px; font-size: 12px; letter-spacing: 2px;
  color: ${text}; opacity: 0.6; background-color: ${quote};
}
details.as-quote > summary::-webkit-details-marker { display: none; }
details.as-quote > summary:hover { opacity: 1; }
${darkSurfaces}
</style>
</head>
<body><div id="as-email-root">${html}</div></body>
</html>`;
}
