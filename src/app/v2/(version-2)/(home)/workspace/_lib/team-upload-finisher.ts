// A team file whose upload continued after a reload (lib/upload/queue): the page that started it is gone, so the
// queue lists it in the team's Files here (what chat-store's uploadTeamFile does in the same session).

import type { UploadFinisher } from "@/lib/upload/queue";
import { workspaceApi } from "./api";
import { normalizeMeta } from "./files-api";
import { categoryFor, fileKind } from "./file-utils";

export async function finishUpload(finisher: UploadFinisher, result: unknown): Promise<void> {
  if (finisher.kind !== "workspace-team") return;
  const raw = result as { data?: unknown } | null;
  const meta = normalizeMeta(raw?.data ?? raw);
  await workspaceApi.addTeamFileRef(
    finisher.teamId,
    {
      file_id: meta.id,
      name: meta.name,
      size: meta.size,
      mime_type: meta.mimeType,
      extension: meta.extension,
      category: categoryFor(fileKind(meta.extension, meta.mimeType)),
      channel_id: finisher.channelId,
    },
    finisher.email,
  );
}
