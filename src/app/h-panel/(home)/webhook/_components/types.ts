/** Shapes returned by /api/v1/admin/webhooks (see airsend-api AccountWebhooks.controller). */

export interface WebhookEndpoint {
  id: string
  account: string
  name: string
  url: string
  /** Empty = every event. */
  events: string[]
  description: string | null
  is_active: boolean
  /** Set when the system switched it off after repeated failures. */
  disabled_reason: string | null
  consecutive_failures: number
  last_delivery_at: string | null
  last_delivery_status: "success" | "failed" | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface WebhookEventsMeta {
  events: { event: string; description: string }[]
  signature: { header: string; format: string; tolerance_seconds: number }
  headers: string[]
  raw_message?: { field: string; encoding: string; events: string[]; headers: string[] }
  retries: { max_retries: number; base_delays_seconds: number[]; jitter: string }
  log_retention_days: number
}

export type DeliveryStatus = "pending" | "success" | "failed" | "cancelled"

export interface WebhookDelivery {
  id: string
  event_id: string
  event: string
  status: DeliveryStatus
  attempts: number
  response_status: number | null
  error: string | null
  duration_ms: number | null
  next_retry_at: string | null
  delivered_at: string | null
  created_at: string
  updated_at: string
  /** Only on the single-delivery read. */
  payload?: Record<string, unknown>
  response_body?: string | null
}

export function errorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
  return message || (error instanceof Error ? error.message : fallback)
}

export const DELIVERY_TONE: Record<DeliveryStatus, "green" | "red" | "amber" | "neutral"> = {
  success: "green",
  failed: "red",
  pending: "amber",
  cancelled: "neutral",
}
