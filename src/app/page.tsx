import HomePage from "./_components/landing/home-page";
import { faqs } from "./_components/landing/faq-data";
import { JsonLd, faqJsonLd } from "@/lib/meta/json-ld";
import { pageMetadata } from "@/lib/meta/MetaTags";

export const dynamic = "force-static";
export const metadata = pageMetadata("home");

export default function Home() {
  return (
    <>
      {/* The same questions the landing page FAQ section renders. */}
      <JsonLd data={faqJsonLd(faqs)} />
      <HomePage />
    </>
  )
}
