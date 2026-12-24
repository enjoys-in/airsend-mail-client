"use client";

// Channel permission defaults, fetched from the workspace server
// (GET /api/v1/channel-permissions/catalog). The server owns the defaults;
// the UI only uses them to pre-fill toggles for a channel that doesn't exist yet.

import { useEffect, useState } from "react";
import { workspaceApi, type ServerPermissionCatalog } from "./api";
import { useChatStore } from "./chat-store";
import type { ChannelPermissions, ChannelRolePermissionOverrides } from "./chat-types";
import { cachedValue } from "./ws-cached";

export interface ChannelPermissionDefaults {
  everyone: Partial<ChannelPermissions>;
  roles: ChannelRolePermissionOverrides;
  loaded: boolean;
}

const EMPTY: ChannelPermissionDefaults = { everyone: {}, roles: {}, loaded: false };

let cached: ChannelPermissionDefaults | null = null;
let inflight: Promise<ChannelPermissionDefaults> | null = null;

/** The defaults only change with a server release. */
const STALE_MS = 6 * 60 * 60_000;

function fromCatalog(c: ServerPermissionCatalog): ChannelPermissionDefaults {
  return {
    everyone: c.defaults.everyone as Partial<ChannelPermissions>,
    roles: c.defaults.roles as ChannelRolePermissionOverrides,
    loaded: true,
  };
}

export function useChannelPermissionDefaults(): ChannelPermissionDefaults {
  const email = useChatStore((s) => s.currentUserId) || "";
  const [defaults, setDefaults] = useState<ChannelPermissionDefaults>(cached ?? EMPTY);

  useEffect(() => {
    if (cached) return;
    let alive = true;
    // The stored copy (ws-cached) answers at once; the server is re-asked at most every STALE_MS.
    inflight ??= cachedValue(
      email,
      "channel-permission-catalog",
      undefined,
      () => workspaceApi.getChannelPermissionCatalog(email),
      fromCatalog,
      (d) => {
        cached = d;
      },
      { staleTime: STALE_MS },
    );
    inflight
      .then((d) => {
        if (alive) setDefaults(d);
      })
      .catch(() => {
        inflight = null; // retry on next mount
      });
    return () => {
      alive = false;
    };
  }, [email]);

  return defaults;
}
