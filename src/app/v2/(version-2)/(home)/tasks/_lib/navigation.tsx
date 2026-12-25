"use client";

import NextLink from "next/link";
import {
  usePathname,
  useRouter as useNextRouter,
  useParams as useNextParams,
  useSearchParams,
} from "next/navigation";
import {
  type AnchorHTMLAttributes,
  type FocusEvent,
  forwardRef,
  type MouseEvent,
  useCallback,
  useMemo,
} from "react";
import { stripTasksBasePath, withTasksBasePath } from "./base-path";

// Navigation for the Tasks pages (Next.js App Router routes under /v2/tasks).
//
// Paths are written relative to /v2/tasks with `$param` placeholders, e.g.
// `{ to: "/dashboard/workspace/$workspaceId", params: { workspaceId } }`, and search params are
// objects. Values are written to and read from the query string in the same format the app used
// before it moved to Next routes (strings as-is, numbers/booleans/objects as JSON), so existing
// links and bookmarks keep working.

type SearchRecord = Record<string, unknown>;
type ParamValue = string | number | undefined | null;

export type NavigateOptions = {
  /** Router-relative path (`/dashboard/...`) with `$param` placeholders; "." or omitted = current page. */
  to?: string;
  params?: Record<string, ParamValue>;
  search?: SearchRecord | ((previous: SearchRecord) => SearchRecord);
  hash?: string;
  replace?: boolean;
};

// --- search string format ---------------------------------------------------------------------

const JSON_START = /^(?:\s|["[{\d-]|fa|nu|tr)/;

function toValue(raw: string): unknown {
  if (!raw) return "";
  if (raw === "false") return false;
  if (raw === "true") return true;
  const asNumber = +raw;
  return asNumber * 0 === 0 && `${asNumber}` === raw ? asNumber : raw;
}

export function parseSearch(searchStr: string): SearchRecord {
  const query: SearchRecord = {};
  for (const [key, raw] of new URLSearchParams(searchStr)) {
    let value: unknown = toValue(raw);
    if (typeof value === "string" && JSON_START.test(value)) {
      try {
        value = JSON.parse(value);
      } catch {
        // plain string
      }
    }
    const previous = query[key];
    if (previous === undefined) query[key] = value;
    else if (Array.isArray(previous)) previous.push(value);
    else query[key] = [previous, value];
  }
  return query;
}

function stringifyValue(value: unknown): string {
  if (value && typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  if (typeof value === "string") {
    if (!JSON_START.test(value)) return value;
    try {
      JSON.parse(value);
      return JSON.stringify(value);
    } catch {
      return value;
    }
  }
  return String(value);
}

export function stringifySearch(search: SearchRecord | undefined): string {
  if (!search) return "";
  const params = new URLSearchParams();
  for (const key of Object.keys(search)) {
    const value = search[key];
    if (value !== undefined) params.set(key, stringifyValue(value));
  }
  const str = params.toString();
  return str ? `?${str}` : "";
}

// --- href building ----------------------------------------------------------------------------

function interpolate(path: string, params: Record<string, ParamValue> = {}) {
  return path
    .replace(/\{-\$([A-Za-z0-9_]+)\}/g, (_, name: string) => {
      const value = params[name];
      return value === undefined || value === null || value === ""
        ? ""
        : encodeURIComponent(String(value));
    })
    .replace(/\$([A-Za-z0-9_]+)/g, (_, name: string) =>
      encodeURIComponent(String(params[name] ?? "")),
    )
    .replace(/\/{2,}/g, "/")
    .replace(/(.)\/$/, "$1");
}

/** Current router-relative location, read from the browser. */
type CurrentLocation = {
  pathname: string;
  search: SearchRecord;
  /** Params of the current page; a `$param` the options leave out keeps its current value. */
  params?: Record<string, ParamValue>;
};

function currentLocation(): CurrentLocation {
  if (typeof window === "undefined") return { pathname: "/", search: {} };
  return {
    pathname: stripTasksBasePath(window.location.pathname),
    search: parseSearch(window.location.search),
  };
}

/** Browser path (with /v2/tasks) for a set of navigate options. */
export function buildHref(
  options: NavigateOptions,
  current: CurrentLocation = currentLocation(),
): string {
  const sameRoute = !options.to || options.to === ".";
  const pathname = sameRoute
    ? current.pathname
    : interpolate(options.to as string, { ...current.params, ...options.params });
  const search =
    typeof options.search === "function"
      ? options.search(current.search)
      : options.search;
  const hash = options.hash ? `#${options.hash.replace(/^#/, "")}` : "";
  return `${withTasksBasePath(pathname)}${stringifySearch(search)}${hash}`;
}

// --- hooks ------------------------------------------------------------------------------------

function flatParams(params: ReturnType<typeof useNextParams>) {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    const raw = Array.isArray(value) ? value[0] : value;
    if (raw === undefined) continue;
    try {
      result[key] = decodeURIComponent(raw);
    } catch {
      result[key] = raw;
    }
  }
  return result;
}

export function useNavigate() {
  const router = useNextRouter();
  const params = useNextParams();
  return useCallback(
    (options: NavigateOptions): Promise<void> => {
      const href = buildHref(options, { ...currentLocation(), params: flatParams(params) });
      const target = new URL(href, window.location.origin);
      if (target.pathname === window.location.pathname) {
        // Same page, new search/hash (opening a task sheet, switching a filter): update the URL in place.
        // Next keeps useSearchParams in sync with history.pushState and makes no server request.
        if (options.replace) window.history.replaceState(null, "", href);
        else window.history.pushState(null, "", href);
      } else if (options.replace) {
        router.replace(href, { scroll: false });
      } else {
        router.push(href, { scroll: false });
      }
      return Promise.resolve();
    },
    [router, params],
  );
}

/** Warms the code (and server payload) of a page before it is opened, e.g. on hover. */
export function usePrefetch() {
  const router = useNextRouter();
  const params = useNextParams();
  return useCallback(
    (options: NavigateOptions) => {
      try {
        router.prefetch(
          buildHref(options, { ...currentLocation(), params: flatParams(params) }),
        );
      } catch {
        // prefetching is best effort
      }
    },
    [router, params],
  );
}

type RouteParams = Record<string, string | undefined>;

/**
 * Route params of the current page (`[workspaceId]` etc.), decoded. Works from any component
 * (sidebar, dialogs): params the current page doesn't have are undefined. `select` picks from them.
 */
export function useParams<T>(options: {
  strict?: boolean;
  select: (params: RouteParams) => T;
}): T;
export function useParams(options?: { strict?: boolean }): Record<string, string>;
export function useParams<T>(options?: {
  strict?: boolean;
  select?: (params: RouteParams) => T;
}): Record<string, string> | T {
  const params = useNextParams();
  const decoded: RouteParams = useMemo(() => flatParams(params), [params]);
  return options?.select
    ? options.select(decoded)
    : (decoded as Record<string, string>);
}

/** Parsed search params of the current page. */
export function useSearch<T extends SearchRecord = SearchRecord>(): T {
  const searchParams = useSearchParams();
  const searchStr = searchParams?.toString() ?? "";
  return useMemo(() => parseSearch(searchStr) as T, [searchStr]);
}

/** Search params run through a page's validator (missing or malformed values get their defaults). */
export function useValidatedSearch<T>(validate: (search: SearchRecord) => T): T {
  const search = useSearch();
  return useMemo(() => validate(search), [search, validate]);
}

export type TasksLocation = {
  /** Path relative to /v2/tasks, e.g. `/dashboard/workspace/abc`. */
  pathname: string;
  search: SearchRecord;
  searchStr: string;
  href: string;
};

export function useLocation(): TasksLocation;
export function useLocation<T>(options: {
  select: (location: TasksLocation) => T;
}): T;
export function useLocation<T>(options?: {
  select: (location: TasksLocation) => T;
}): TasksLocation | T {
  const browserPath = usePathname() ?? "";
  const searchParams = useSearchParams();
  const searchStr = searchParams?.toString() ? `?${searchParams.toString()}` : "";
  const location = useMemo<TasksLocation>(() => {
    const pathname = stripTasksBasePath(browserPath);
    return {
      pathname,
      search: parseSearch(searchStr),
      searchStr,
      href: `${pathname}${searchStr}`,
    };
  }, [browserPath, searchStr]);
  return options ? options.select(location) : location;
}

// --- links ------------------------------------------------------------------------------------

export type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> &
  NavigateOptions;

/**
 * A Next.js link that takes Tasks-relative paths. Pages are prefetched when the pointer rests on
 * the link or it gets focus, not for every link on screen (task lists render many).
 */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { to, params, search, hash, replace, onMouseEnter, onFocus, ...rest },
  ref,
) {
  const router = useNextRouter();
  const location = useLocation();
  const currentParams = useNextParams();
  const href = buildHref(
    { to, params, search, hash },
    {
      pathname: location.pathname,
      search: location.search,
      params: flatParams(currentParams),
    },
  );
  const prefetch = () => {
    try {
      router.prefetch(href);
    } catch {
      // best effort
    }
  };
  return (
    <NextLink
      ref={ref}
      href={href}
      replace={replace}
      scroll={false}
      prefetch={false}
      onMouseEnter={(event: MouseEvent<HTMLAnchorElement>) => {
        prefetch();
        onMouseEnter?.(event);
      }}
      onFocus={(event: FocusEvent<HTMLAnchorElement>) => {
        prefetch();
        onFocus?.(event);
      }}
      {...rest}
    />
  );
});

// --- guards -----------------------------------------------------------------------------------

/** Thrown from a page guard (see `RouteGuard`) to send the user somewhere else. */
export class RouteRedirect {
  constructor(readonly options: NavigateOptions) {}
}

export function redirect(options: NavigateOptions): RouteRedirect {
  return new RouteRedirect(options);
}

export function isRouteRedirect(value: unknown): value is RouteRedirect {
  return value instanceof RouteRedirect;
}
