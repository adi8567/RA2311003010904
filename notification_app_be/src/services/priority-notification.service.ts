import axios from "axios";
import { loggingConfig } from "../../../logging_middleware/config";
import { Log } from "../../../logging_middleware/logger";

export type NotificationCategory = "Placement" | "Result" | "Event" | string;

export interface RawNotification {
  id?: string | number;
  notificationId?: string | number;
  notificationID?: string | number;
  title?: string;
  message?: string;
  type?: NotificationCategory;
  category?: NotificationCategory;
  priority?: NotificationCategory;
  timestamp?: string;
  createdAt?: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface PriorityNotification {
  id: string;
  title?: string;
  message?: string;
  category: NotificationCategory;
  timestamp: string;
  priorityScore: number;
  original: RawNotification;
}

const PRIORITY_RANK: Record<string, number> = {
  placement: 3,
  result: 2,
  event: 1,
};

const NOTIFICATIONS_URL = "http://20.207.122.201/evaluation-service/notifications";

function priorityScore(category: NotificationCategory): number {
  return PRIORITY_RANK[String(category).toLowerCase()] ?? 0;
}

function timestampMs(value: string): number {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function unwrapNotifications(data: unknown): RawNotification[] {
  if (Array.isArray(data)) {
    return data as RawNotification[];
  }

  if (data && typeof data === "object") {
    const objectData = data as Record<string, unknown>;
    const candidates = [objectData.data, objectData.notifications, objectData.items, objectData.results];

    for (const candidate of candidates) {
      if (Array.isArray(candidate)) {
        return candidate as RawNotification[];
      }
    }
  }

  return [];
}

function normalizeNotification(raw: RawNotification, index: number): PriorityNotification {
  const category = raw.category ?? raw.type ?? raw.priority ?? "Event";
  const timestamp = String(raw.timestamp ?? raw.createdAt ?? raw.created_at ?? new Date(0).toISOString());

  return {
    id: String(raw.id ?? raw.notificationId ?? raw.notificationID ?? `notification-${index}`),
    title: raw.title,
    message: raw.message,
    category,
    timestamp,
    priorityScore: priorityScore(category),
    original: raw,
  };
}

export async function fetchNotifications(): Promise<RawNotification[]> {
  await Log("backend", "info", "api", "Fetching notifications from evaluation service");

  const headers =
    loggingConfig.authToken && loggingConfig.authToken !== "replace_with_evaluation_token"
      ? { Authorization: `Bearer ${loggingConfig.authToken}` }
      : undefined;

  const response = await axios.get(NOTIFICATIONS_URL, {
    headers,
    timeout: 15000,
  });

  const notifications = unwrapNotifications(response.data);
  await Log("backend", "info", "api", `Fetched ${notifications.length} notifications`);

  return notifications;
}

export async function getTopPriorityNotifications(limit = 10): Promise<PriorityNotification[]> {
  await Log("backend", "info", "service", `Computing top ${limit} priority notifications`);

  const notifications = await fetchNotifications();
  return getTopPriorityNotificationsFromList(notifications, limit);
}

export async function getTopPriorityNotificationsFromList(
  notifications: RawNotification[],
  limit = 10,
): Promise<PriorityNotification[]> {
  await Log("backend", "debug", "service", `Sorting ${notifications.length} notifications by priority`);

  const topNotifications = notifications
    .map(normalizeNotification)
    .sort((a, b) => {
      if (a.priorityScore !== b.priorityScore) {
        return b.priorityScore - a.priorityScore;
      }

      return timestampMs(b.timestamp) - timestampMs(a.timestamp);
    })
    .slice(0, limit);

  await Log("backend", "info", "service", `Computed ${topNotifications.length} top notifications`);

  return topNotifications;
}

export const priorityNotificationInternals = {
  normalizeNotification,
  priorityScore,
  timestampMs,
};
