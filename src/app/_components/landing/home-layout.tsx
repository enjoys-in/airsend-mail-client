import PromoBanner from "@/components/common/promo-banner";
import { Footer } from "./footer";
import { Navbar } from "./navbar";
import "./landing.css";

const HomeLayout = ({ children }: { children: React.ReactNode }) => {
    return (
        <div className="min-h-screen w-full overflow-x-clip bg-[#fafafa] text-[#0f0f10] dark:bg-[#0a0a0c] dark:text-[#f5f4f6]">
            <PromoBanner />
            <header className="sticky top-0 z-50">
                <Navbar />
            </header>
            <main className="relative z-0">
                {children}
            </main>
            <Footer />
        </div>
    );
};

export default HomeLayout;
