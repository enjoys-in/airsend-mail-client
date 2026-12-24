// ============================================================================
// The account's mail rules (run by the mail server on each new message, top to
// bottom), rule tests and "apply to existing mail" jobs. The ordered list lives
// on the server: every change is one call there, and the answer (the whole
// list) replaces the cached copy.
// ============================================================================

import { instance } from "@/lib/api/api.instance";
import type { ApiResponse } from "@/lib/types";
import { accountScope, cacheKey, setCached, type Fetcher } from "@/lib/cache";
import type {
  MailRule,
  MailRuleInput,
  RuleApplyJob,
  RuleSampleMessage,
  RuleTestResult,
} from "@/lib/types/mail-rules";

/** The list in the shared SWR cache (settings show it at once); every change below writes the server's answer. */
export const mailRulesKey = (scope: string) => cacheKey(scope, "settings:mail-rules");

function remember(rules: MailRule[]): MailRule[] {
  const scope = accountScope();
  if (scope) void setCached(mailRulesKey(scope), rules).catch(() => undefined);
  return rules;
}

function resultOf<T>(data: ApiResponse<T | null> | undefined, fallback: string): T {
  if (!data?.success || data.result == null) throw new Error(data?.message || fallback);
  return data.result;
}

type RulesResponse = ApiResponse<{ rules: MailRule[] } | null>;
type RuleResponse = ApiResponse<{ rule: MailRule; rules: MailRule[] } | null>;

const rulesOf = (data: RulesResponse | RuleResponse, fallback: string) => remember(resultOf(data, fallback).rules ?? []);
const ruleUrl = (id: string) => `/api/v1/mail-rules/${encodeURIComponent(id)}`;

export interface RuleTestRequest {
  /** An unsaved rule (the builder's form), or rule_id for a saved one. */
  rule?: MailRuleInput;
  rule_id?: string;
  /** A stored message to test against (its headers aren't stored), otherwise `sample`. */
  message_id?: string;
  sample?: RuleSampleMessage;
}

export const mailRulesApi = {
  list: async (): Promise<MailRule[]> =>
    resultOf((await instance.get<RulesResponse>("/api/v1/mail-rules")).data, "Could not load the rules").rules ?? [],

  /** Fetcher for useCachedQuery(mailRulesKey(scope), …). */
  fetcher: (async () => mailRulesApi.list()) as Fetcher<MailRule[]>,

  /** Appends a rule (the server gives it its id); resolves to the whole list. */
  create: async (rule: MailRuleInput): Promise<MailRule[]> => {
    const { id: _id, ...body } = rule; // eslint-disable-line @typescript-eslint/no-unused-vars
    return rulesOf((await instance.post<RuleResponse>("/api/v1/mail-rules", { rule: body })).data, "Could not create the rule");
  },

  /** Changes a rule (a whole rule, or e.g. { enabled: false }); resolves to the whole list. */
  update: async (id: string, patch: Partial<MailRuleInput>): Promise<MailRule[]> => {
    const { id: _id, ...body } = patch; // eslint-disable-line @typescript-eslint/no-unused-vars
    return rulesOf((await instance.patch<RuleResponse>(ruleUrl(id), body)).data, "Could not save the rule");
  },

  remove: async (id: string): Promise<MailRule[]> =>
    rulesOf((await instance.delete<RulesResponse>(ruleUrl(id))).data, "Could not delete the rule"),

  /** The new order, every rule's id (ids[0] runs first); resolves to the whole list. */
  reorder: async (ids: string[]): Promise<MailRule[]> =>
    rulesOf((await instance.post<RulesResponse>("/api/v1/mail-rules/reorder", { ids })).data, "Could not reorder the rules"),

  /** Which conditions match a message and which actions would run. Nothing is changed. */
  test: async (body: RuleTestRequest): Promise<RuleTestResult> => {
    const rule = body.rule ? (({ id: _id, ...r }) => r)(body.rule) : undefined; // eslint-disable-line @typescript-eslint/no-unused-vars
    return resultOf(
      (await instance.post<ApiResponse<RuleTestResult | null>>("/api/v1/mail-rules/test", { ...body, rule })).data,
      "Could not test the rule",
    );
  },

  /** Starts running a saved rule over the mail already in `folder`; resolves to the job's id. */
  apply: async (ruleId: string, folder: string): Promise<string> =>
    resultOf(
      (await instance.post<ApiResponse<{ job_id: string } | null>>("/api/v1/mail-rules/apply", { rule_id: ruleId, folder })).data,
      "Could not start applying the rule",
    ).job_id,

  applyStatus: async (jobId: string): Promise<RuleApplyJob> =>
    resultOf(
      (await instance.get<ApiResponse<RuleApplyJob | null>>(`/api/v1/mail-rules/apply/${encodeURIComponent(jobId)}`)).data,
      "Could not read the job's progress",
    ),
};
