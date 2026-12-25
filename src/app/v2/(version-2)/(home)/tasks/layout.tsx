"use client";

import { type ReactNode, useCallback, useEffect, useState } from "react";
import { createPortal, preload } from "react-dom";
import { TasksSkeleton } from "@/components/common/tasks-skeleton";
import TasksApp from "@tasks/_components/providers/tasks-app";
import { kaneoPortalContainer } from "@tasks/_lib/portal-container";
import { useTasksSidebarSlot } from "@tasks/_lib/sidebar-slot";
import { TASKS_CSS_VERSION } from "@tasks/_lib/tasks-css-version";

// Fills the space below the AirSend header (3.5rem on mobile, 3rem from md up, same as the
// calendar page) so the page never overflows the host's scroll area.
const FRAME_HEIGHT = "h-[calc(100svh-3.5rem)] md:h-[calc(100svh-3rem)]";

// The Tasks stylesheet is compiled separately (`bun run tasks:css`, Tailwind v4) because the host
// app is on Tailwind v3. It is scoped to `.tasks-root` and attached only while Tasks is open.
const TASKS_CSS_ID = "tasks-css";
const TASKS_CSS_HREF = `/tasks/tasks.css?v=${TASKS_CSS_VERSION}`;

/** Attaches the Tasks stylesheet; true once it has loaded, so the pages never paint unstyled. */
function useTasksStylesheet() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let link = document.getElementById(TASKS_CSS_ID) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.id = TASKS_CSS_ID;
      link.rel = "stylesheet";
      link.href = TASKS_CSS_HREF;
      document.head.appendChild(link);
    }
    if (link.sheet) {
      setReady(true);
    } else {
      // A failed load still renders the pages (unstyled) instead of hanging on the skeleton.
      const done = () => setReady(true);
      link.addEventListener("load", done, { once: true });
      link.addEventListener("error", done, { once: true });
    }
    return () => {
      document.getElementById(TASKS_CSS_ID)?.remove();
    };
  }, []);

  return ready;
}

/**
 * Shell of every Tasks page (/v2/tasks/...). The pages run in the browser only: they read the
 * Tasks session, local preferences and the IndexedDB cache, so the server renders the skeleton and
 * the pages mount once the stylesheet is in.
 */
export default function TasksLayout({ children }: { children: ReactNode }) {
  // Fetch the stylesheet together with the page's scripts instead of after they have run.
  preload(TASKS_CSS_HREF, { as: "style" });

  const ready = useTasksStylesheet();
  const inHostSidebar = useTasksSidebarSlot() !== null;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const setPortalHost = useCallback((el: HTMLDivElement | null) => {
    kaneoPortalContainer.current = el;
  }, []);

  return (
    <>
      {/* `contain: layout` makes the `position: fixed` sidebar relative to this box rather than
          the window, so it doesn't paint over the AirSend header and sidebar. */}
      <div
        className={`tasks-root flex ${FRAME_HEIGHT} w-full flex-row overflow-hidden`}
        data-host-sidebar={inHostSidebar ? "" : undefined}
        style={{ contain: "layout" }}
      >
        {ready ? <TasksApp>{children}</TasksApp> : <TasksSkeleton />}
      </div>
      {/* Popups (dialogs, menus, tooltips, toasts) portal here so they keep the scoped styles. It
          lives on <body>, not in this page: the page scrolls and clips, so a menu opened from the
          AirSend sidebar (outside it) would be cut off or sit underneath. `display: contents`
          keeps the host out of the layout. */}
      {mounted
        ? createPortal(
            <div ref={setPortalHost} className="tasks-root contents" />,
            document.body,
          )
        : null}
    </>
  );
}
