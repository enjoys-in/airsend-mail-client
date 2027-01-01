/**
 * Message templates, kept on the server (synced across devices). A shared mailbox's templates are its team's: editing
 * them needs the "manage" role (403 otherwise).
 *
 *   GET    /api/v1/mail-templates            → TemplateView[]
 *   POST   /api/v1/mail-templates {name, subject?, body}   → TemplateView
 *   PATCH  /api/v1/mail-templates/:id {name?, subject?, body?} → TemplateView
 *   DELETE /api/v1/mail-templates/:id        → null
 * Placeholders: {{field}} or {{field|fallback}} (lib/mail/mail-fields).
 */
import { accountScope, cacheKey, revalidate, type Fetcher } from "@/lib/cache";
import { getActiveMailbox } from "./mailbox-context";
import { toolCall, toolList } from "./mail-tools";

export interface TemplateView {
  id: string;
  name: string;
  subject: string | null;
  /** HTML */
  body: string;
  /** The {{placeholders}} used. */
  fields: string[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TemplatesState {
  /** The API has no template routes (404). */
  unavailable: boolean;
  items: TemplateView[];
}

const NS = "mail:templates";

export function templatesKey(account: string | null | undefined, mailbox: string | null | undefined): string | null {
  return account ? cacheKey(account, NS, { mailbox: (mailbox ?? "").toLowerCase() }) : null;
}

export const fetchTemplates: Fetcher<TemplatesState> = async () => {
  const items = await toolList<TemplateView>("/mail-templates", "Could not load templates");
  if (items === null) return { unavailable: true, items: [] };
  return { unavailable: false, items: [...items].sort((a, b) => a.name.localeCompare(b.name)) };
};

export function refreshTemplates(): Promise<unknown> {
  const key = templatesKey(accountScope(), getActiveMailbox());
  return key ? revalidate(key, fetchTemplates).catch(() => undefined) : Promise.resolve();
}

export async function createTemplate(input: { name: string; subject?: string; body: string }): Promise<TemplateView> {
  const t = await toolCall<TemplateView>("post", "/mail-templates", input, "Could not save the template");
  void refreshTemplates();
  return t;
}

export async function updateTemplate(id: string, input: { name?: string; subject?: string; body?: string }): Promise<TemplateView> {
  const t = await toolCall<TemplateView>("patch", `/mail-templates/${encodeURIComponent(id)}`, input, "Could not save the template");
  void refreshTemplates();
  return t;
}

export async function deleteTemplate(id: string): Promise<void> {
  await toolCall<null>("delete", `/mail-templates/${encodeURIComponent(id)}`, undefined, "Could not delete the template");
  void refreshTemplates();
}
