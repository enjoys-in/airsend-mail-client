import type { Metadata } from "next";
import { privateMetadata } from "@/lib/meta/MetaTags";

// A person's public booking page (/book/<slug>): no sign-in, kept out of search results. The title names the owner
// when cal-dev answers quickly; otherwise it stays generic (the page sets it again in the browser).

async function ownerName(slug: string): Promise<string | null> {
  const base = process.env.CALDEV_URL;
  if (!base) return null;
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/api/public/booking/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(2500),
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { result?: { owner?: { name?: string } } };
    return body?.result?.owner?.name?.trim() || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const name = await ownerName(slug);
  return privateMetadata(name ? `Book a time with ${name}` : "Book a time");
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
