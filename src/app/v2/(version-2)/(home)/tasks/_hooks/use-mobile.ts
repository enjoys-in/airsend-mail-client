import * as React from "react";

const MOBILE_BREAKPOINT = 768;

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(
    undefined,
  );

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    };
    mql.addEventListener("change", onChange);
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return !!isMobile;
}

/** At least 1280px wide (xl): wide enough for the page next to the host sidebar to hold side columns. */
export function useIsWide() {
  const [isWide, setIsWide] = React.useState(false);

  React.useEffect(() => {
    const mql = window.matchMedia("(min-width: 1280px)");
    const onChange = () => setIsWide(mql.matches);
    mql.addEventListener("change", onChange);
    setIsWide(mql.matches);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isWide;
}
