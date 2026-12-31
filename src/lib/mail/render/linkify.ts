export type EmailEntityKind = 'email' | 'url';

export interface EmailEntityTarget {
  kind: EmailEntityKind;
  value: string;
  label?: string;
}

const SKIP_TAGS = new Set(['A', 'SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'NOSCRIPT']);
const EMAIL_CORE = '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}';
const TOKEN_REGEX = new RegExp(`(@${EMAIL_CORE})|(${EMAIL_CORE})|(https?:\\/\\/[^\\s<>"')\\]]+)`, 'g');

function trimTrailingPunctuation(url: string): { clean: string; trailing: string } {
  const match = url.match(/([.,;:!?]+)$/);
  if (!match) return { clean: url, trailing: '' };
  return { clean: url.slice(0, -match[1].length), trailing: match[1] };
}

/**
 * Safely linkifies plain-text @email mentions, email addresses, and URLs inside
 * the sandboxed email Document by walking Text nodes only (never touches HTML attrs).
 */
export function linkifyEmailDom(doc: Document): void {
  const root = doc.getElementById('as-email-root') || doc.body;
  if (!root || root.dataset.asLinkified === 'true') return;
  root.dataset.asLinkified = 'true';

  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || (!node.nodeValue.includes('@') && !node.nodeValue.includes('http'))) {
        return NodeFilter.FILTER_REJECT;
      }
      let parent = node.parentElement;
      while (parent && parent !== root) {
        if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        parent = parent.parentElement;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const targets: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    targets.push(current as Text);
    current = walker.nextNode();
  }

  for (const textNode of targets) {
    const text = textNode.nodeValue ?? '';
    TOKEN_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;
    let lastIndex = 0;
    let replaced = false;
    const frag = doc.createDocumentFragment();

    while ((match = TOKEN_REGEX.exec(text)) !== null) {
      if (match.index > lastIndex) {
        frag.appendChild(doc.createTextNode(text.slice(lastIndex, match.index)));
      }
      replaced = true;

      if (match[1]) {
        // @email@domain.com mention
        const raw = match[1];
        const email = raw.slice(1);
        const a = doc.createElement('a');
        a.href = `mailto:${email}`;
        a.textContent = raw;
        a.dataset.asEntity = 'email';
        a.dataset.asValue = email;
        a.style.fontWeight = '600';
        frag.appendChild(a);
      } else if (match[2]) {
        // Plain email address
        const email = match[2];
        const a = doc.createElement('a');
        a.href = `mailto:${email}`;
        a.textContent = email;
        a.dataset.asEntity = 'email';
        a.dataset.asValue = email;
        frag.appendChild(a);
      } else if (match[3]) {
        // Plain http(s) URL
        const { clean, trailing } = trimTrailingPunctuation(match[3]);
        const a = doc.createElement('a');
        a.href = clean;
        a.textContent = clean;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.dataset.asEntity = 'url';
        a.dataset.asValue = clean;
        frag.appendChild(a);
        if (trailing) frag.appendChild(doc.createTextNode(trailing));
      }

      lastIndex = match.index + match[0].length;
    }

    if (replaced) {
      if (lastIndex < text.length) {
        frag.appendChild(doc.createTextNode(text.slice(lastIndex)));
      }
      textNode.parentNode?.replaceChild(frag, textNode);
    }
  }
}

/** Extracts an actionable email mention or URL target from a clicked <a> element. */
export function extractEntityFromAnchor(anchor: HTMLAnchorElement): EmailEntityTarget | null {
  const dsKind = anchor.dataset.asEntity;
  const dsVal = anchor.dataset.asValue;
  if (dsKind === 'email' && dsVal) {
    return { kind: 'email', value: dsVal.toLowerCase(), label: anchor.textContent?.trim() || dsVal };
  }
  if (dsKind === 'url' && dsVal) {
    return { kind: 'url', value: dsVal, label: anchor.textContent?.trim() || dsVal };
  }

  const href = (anchor.getAttribute('href') || '').trim();
  const text = (anchor.textContent || '').trim();

  if (href.toLowerCase().startsWith('mailto:')) {
    const email = href.slice(7).split('?')[0].replace(/^@+/, '').trim().toLowerCase();
    if (email && email.includes('@')) {
      return { kind: 'email', value: email, label: text || email };
    }
  }

  // Handle anchors whose text is an @email mention even if href is malformed/empty
  const mentionMatch = text.match(new RegExp(`^@?(${EMAIL_CORE})$`));
  if (mentionMatch && (!href || href.startsWith('#'))) {
    const email = mentionMatch[1].toLowerCase();
    return { kind: 'email', value: email, label: text };
  }

  if (/^https?:\/\//i.test(href)) {
    return { kind: 'url', value: href, label: text || href };
  }

  return null;
}
