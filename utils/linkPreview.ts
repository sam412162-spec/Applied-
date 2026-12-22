// Best-effort metadata for a pasted job-post link (Facebook, Instagram, or any
// other site). We never use Meta's API to search posts - this only reads the
// public HTML of a single URL the user already has, the same way a link
// preview works. Many sites (Instagram especially, and any browser running on
// web, which CORS blocks for third-party pages) will refuse this, so callers
// must treat a failure as normal and fall back to letting the person type the
// title themselves.

export interface LinkPreview {
  title?: string;
  description?: string;
  image?: string;
}

const TIMEOUT_MS = 6000;
const MAX_BYTES = 200_000;

function metaContent(html: string, attr: 'property' | 'name', key: string): string | undefined {
  const re = new RegExp(`<meta[^>]+${attr}=["']${key}["'][^>]+content=["']([^"']*)["']`, 'i');
  const reversed = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+${attr}=["']${key}["']`, 'i');
  const m = html.match(re) ?? html.match(reversed);
  return m?.[1]?.trim() || undefined;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/** Returns null (never throws) if the page couldn't be read. */
export async function fetchLinkPreview(url: string): Promise<LinkPreview | null> {
  try {
    new URL(url);
  } catch {
    return null;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AppliedApp/1.0; +link-preview)' },
    });
    if (!res.ok) return null;
    const reader = res.body?.getReader?.();
    let html: string;
    if (reader) {
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (total < MAX_BYTES) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        chunks.push(value);
        total += value.length;
      }
      html = new TextDecoder().decode(chunks.reduce((a, b) => {
        const merged = new Uint8Array(a.length + b.length);
        merged.set(a); merged.set(b, a.length);
        return merged;
      }, new Uint8Array(0)));
    } else {
      html = (await res.text()).slice(0, MAX_BYTES);
    }

    const title = metaContent(html, 'property', 'og:title') ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
    const description = metaContent(html, 'property', 'og:description') ?? metaContent(html, 'name', 'description');
    const image = metaContent(html, 'property', 'og:image');
    if (!title && !description) return null;
    return {
      title: title ? decodeEntities(title) : undefined,
      description: description ? decodeEntities(description) : undefined,
      image,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function guessSource(url: string): 'Facebook' | 'Instagram' | 'LinkedIn' | 'Other' {
  const host = (() => { try { return new URL(url).hostname; } catch { return ''; } })();
  if (/facebook\.com$/.test(host) || host.endsWith('.facebook.com')) return 'Facebook';
  if (/instagram\.com$/.test(host) || host.endsWith('.instagram.com')) return 'Instagram';
  if (/linkedin\.com$/.test(host) || host.endsWith('.linkedin.com')) return 'LinkedIn';
  return 'Other';
}
