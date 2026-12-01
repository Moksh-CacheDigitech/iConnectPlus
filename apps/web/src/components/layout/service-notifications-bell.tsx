"use client";

/**
 * Service alert helpers for the unified GlobalNotificationBell.
 * Standalone topbar Service bell is retired — do not remount a second icon.
 */

import { isAuthenticated } from "@/lib/auth";
import type { InboxNotification } from "@/lib/notification-inbox";
import { authService } from "@/services/api-client";
import {
  listServiceHeadNotifications,
  type ServiceNotification,
} from "@/services/service-request-ticket-service";

export const SERVICE_NOTIFICATION_READ = "service.notification:read";

const SERVICE_ALERT_ID_PREFIX = "service-alert:";

export function isServiceAlertInboxId(id: string): boolean {
  return id.startsWith(SERVICE_ALERT_ID_PREFIX);
}

export function mapServiceNotificationToInbox(n: ServiceNotification): InboxNotification {
  const typeLabel = n.notification_type.replace(/_/g, " ");
  const title = typeLabel.replace(/\b\w/g, (ch) => ch.toUpperCase());
  const body =
    n.payload_json?.message ??
    n.payload_json?.document_number ??
    (n.request_id ? "View ticket" : n.notification_type);
  const createdAt = n.sent_at && Number.isFinite(Date.parse(n.sent_at))
    ? n.sent_at
    : new Date().toISOString();

  return {
    id: `${SERVICE_ALERT_ID_PREFIX}${n.id}`,
    title,
    body,
    kind: `service.${n.notification_type}`,
    unread: true,
    created_at: createdAt,
    href: n.request_id
      ? `/service/service-request-tickets/${n.request_id}`
      : "/service/service-slas",
    read_at: null,
  };
}

export async function canReadServiceNotifications(): Promise<boolean> {
  if (!isAuthenticated()) return false;
  try {
    const me = await authService.me();
    const perms = (me.data as { permissions?: string[] } | null)?.permissions ?? [];
    return perms.includes(SERVICE_NOTIFICATION_READ) || perms.includes("*");
  } catch {
    return false;
  }
}

export async function loadServiceInboxNotifications(
  pageSize = 8,
): Promise<InboxNotification[]> {
  if (!(await canReadServiceNotifications())) return [];
  try {
    const rows = await listServiceHeadNotifications(pageSize);
    return rows.map(mapServiceNotificationToInbox);
  } catch {
    return [];
  }
}
