import DocsSidebar from "./_components/docs-sidebar";
import DocsMobileNav from "./_components/docs-mobile-nav";

export const dynamic = "force-static";

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#fafafa] text-[#0f0f10] transition-colors dark:bg-[#0a0a0c] dark:text-[#f5f4f6]">
      <div className="mx-auto flex max-w-[1440px] items-start">
        <DocsSidebar />
        <main className="min-w-0 flex-1">
          {/* Pages that render a right-hand "On this page" rail mark themselves with [data-docs-wide]
              and get a wider container; every other docs page keeps max-w-4xl. */}
          <div className="mx-auto max-w-4xl px-4 py-8 has-[[data-docs-wide]]:max-w-6xl md:px-10 md:py-12">
            <DocsMobileNav />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
