"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Menu, X } from "lucide-react";
import { NavItem } from "@/lib/types";
import { useAppSelector } from "@/store/hooks";
import { useClickAway } from "@/hooks/use-click-away";
import { cn } from "@/lib/utils";
import { LandingThemeToggle } from "./theme-toggle";
import { AirsendLogo } from "./airsend-logo";
import {
  ProductsMegaMenu,
  MobileProductsAccordion,
} from "./products-mega-menu";

const data: NavItem[] = [
  {
    route: "/pricing",
    label: "Pricing",
  },
  {
    route: "/features",
    label: "Features",
  },
  {
    route: "/docs",
    label: "Docs",
  },
  {
    route: "/about",
    label: "About",
  },
  {
    route: "https://github.com/Mullayam/node-mail-server",
    label: "Github",
  },
];

export const Navbar = () => {
  const pathname = usePathname() ?? "";
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProductsOpen, setIsProductsOpen] = useState(false);
  const [isMobileProductsOpen, setIsMobileProductsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navContainerRef = useRef<HTMLDivElement>(null);

  const { currAccount } = useAppSelector((state) => state.accounts);

  const isRouteActive = (route: string) =>
    !route.startsWith("http") &&
    (pathname === route || pathname.startsWith(`${route}/`));

  const isProductsRouteActive = [
    "/change-logs",
    "/how-we-handle-mails",
  ].some((p) => pathname === p || pathname.startsWith(`${p}/`));

  const toggleMenu = () => {
    setIsMenuOpen((prev) => {
      if (prev) setIsMobileProductsOpen(false);
      return !prev;
    });
  };

  const handleMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setIsProductsOpen(true);
  };

  const handleMouseLeave = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }
    closeTimeoutRef.current = setTimeout(() => {
      setIsProductsOpen(false);
    }, 180);
  };

  useClickAway(navContainerRef, () => {
    setIsProductsOpen(false);
    setIsMenuOpen(false);
    setIsMobileProductsOpen(false);
  });

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsProductsOpen(false);
        setIsMenuOpen(false);
        setIsMobileProductsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  const menuVariants = {
    closed: { opacity: 0, y: -8, transition: { duration: 0.16 } },
    open: { opacity: 1, y: 0, transition: { duration: 0.18 } },
  };

  return (
    <nav
      className={cn(
        "relative w-full border-b transition-all duration-200",
        scrolled
          ? "border-black/[0.08] bg-[#fafafa]/85 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0a0a0c]/80"
          : "border-black/[0.05] bg-[#fafafa]/70 backdrop-blur-md dark:border-white/[0.05] dark:bg-[#0a0a0c]/65"
      )}
    >
      <div
        ref={navContainerRef}
        className="relative mx-auto flex h-12 max-w-[1200px] items-center justify-between px-4 sm:px-6 lg:px-8"
      >
        {/* Left: Vector Pinwheel Mark + Wordmark */}
        <Link href="/" aria-label="Airsend home" className="group/logo flex shrink-0 items-center">
          <AirsendLogo size="sm" />
        </Link>

        {/* Center: Clean Editorial Links */}
        <div className="hidden md:flex items-center gap-1">
          <div
            className="relative"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <button
              type="button"
              onClick={() => setIsProductsOpen((prev) => !prev)}
              className={cn(
                "flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[#5f5d60] transition-colors hover:bg-black/[0.04] hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:bg-white/[0.06] dark:hover:text-white",
                (isProductsOpen || isProductsRouteActive) &&
                  "bg-black/[0.06] text-[#0f0f10] dark:bg-white/[0.1] dark:text-white"
              )}
              aria-expanded={isProductsOpen}
            >
              <span>Products</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-200",
                  isProductsOpen && "rotate-180"
                )}
              />
            </button>
          </div>

          {data.map(({ route, label }) => {
            const active = isRouteActive(route);
            return (
              <Link
                key={label}
                href={route}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                  active
                    ? "bg-black/[0.06] text-[#0f0f10] dark:bg-white/[0.1] dark:text-white"
                    : "text-[#5f5d60] hover:bg-black/[0.04] hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:bg-white/[0.06] dark:hover:text-white"
                )}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Right: Theme Switcher & Auth CTA */}
        <div className="hidden md:flex items-center gap-2.5">
          <LandingThemeToggle />
          <Link
            href={currAccount ? "/v2/u/mail/inbox" : "/v2"}
            className="inline-flex h-7 max-w-[140px] items-center justify-center truncate rounded-full bg-[#0f0f10] px-3.5 text-[12.5px] font-medium text-white transition-all hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
          >
            {currAccount ? currAccount.name : "Login"}
          </Link>
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <LandingThemeToggle />
          <button
            type="button"
            onClick={toggleMenu}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-black/10 bg-white/80 text-neutral-800 transition-colors hover:bg-neutral-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-neutral-200 dark:hover:bg-white/[0.1]"
            aria-label="Toggle menu"
          >
            {isMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Desktop Mega Menu Dropdown */}
        <ProductsMegaMenu
          isOpen={isProductsOpen}
          onClose={() => setIsProductsOpen(false)}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        />

        {/* Mobile Menu Drawer */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              className="absolute left-3 right-3 top-[calc(100%+0.5rem)] z-50 rounded-2xl border border-black/[0.09] bg-white/95 p-3 shadow-2xl backdrop-blur-xl dark:border-white/[0.1] dark:bg-[#131318]/95 md:hidden"
              initial="closed"
              animate="open"
              exit="closed"
              variants={menuVariants}
            >
              <div className="flex flex-col space-y-1">
                <MobileProductsAccordion
                  isOpen={isMobileProductsOpen}
                  onToggle={() => setIsMobileProductsOpen((prev) => !prev)}
                  onItemClick={() => {
                    setIsMenuOpen(false);
                    setIsMobileProductsOpen(false);
                  }}
                />

                {data.map(({ route, label }) => {
                  const active = isRouteActive(route);
                  return (
                    <Link
                      key={label}
                      href={route}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "block rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-black/[0.06] text-[#0f0f10] dark:bg-white/[0.1] dark:text-white"
                          : "text-[#3d3a40] hover:bg-black/[0.04] hover:text-[#0f0f10] dark:text-[#d4d2d8] dark:hover:bg-white/[0.06] dark:hover:text-white"
                      )}
                      onClick={() => setIsMenuOpen(false)}
                    >
                      {label}
                    </Link>
                  );
                })}

                <div className="pt-2">
                  <Link
                    href={currAccount ? "/v2/u/mail/inbox" : "/v2"}
                    onClick={() => setIsMenuOpen(false)}
                    className="flex h-10 w-full items-center justify-center rounded-full bg-[#0f0f10] text-sm font-medium text-white transition-colors hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
                  >
                    {currAccount ? currAccount.name : "Login"}
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </nav>
  );
};
