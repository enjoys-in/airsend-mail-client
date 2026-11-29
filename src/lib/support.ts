// Support contact: where help requests go (the same form-submit service the old "Report" tab used).

export const SUPPORT_EMAIL = "mullayam06@outlook.com";
export const SUPPORT_API_URL = "https://airsend.in/api/support";

export type SupportRequestType = "report" | "bugs-issue" | "feature" | "suggestion" | "other";

export const SUPPORT_REQUEST_TYPES: { value: SupportRequestType; label: string }[] = [
  { value: "bugs-issue", label: "Bug / issue" },
  { value: "report", label: "Report" },
  { value: "feature", label: "Request a feature" },
  { value: "suggestion", label: "Suggestion" },
  { value: "other", label: "Other" },
];

export interface SupportRequest {
  type: string;
  name: string;
  email: string;
  description: string;
}

/** Sends a help request; throws with the service's message when it is refused. */
export async function submitSupportRequest(input: SupportRequest): Promise<void> {
  const form = new FormData();
  form.append("type", input.type);
  form.append("name", input.name);
  form.append("email", input.email);
  form.append("description", input.description);
  const res = await fetch(SUPPORT_API_URL, { method: "POST", body: form });
  const body = (await res.json().catch(() => null)) as { success?: boolean; message?: string } | null;
  if (!res.ok || !body?.success) throw new Error(body?.message || `Support request failed (${res.status})`);
}
