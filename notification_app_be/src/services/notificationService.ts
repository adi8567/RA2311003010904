import { Log } from "../../../logging_middleware/logger";

export interface NotifyPayload {
  recipient: string;
  title: string;
  message: string;
}

export interface NotifyResult {
  notificationId: string;
  status: "queued";
  recipient: string;
}

export async function processNotification(payload: NotifyPayload): Promise<NotifyResult> {
  await Log("backend", "info", "service", `Processing notification for ${payload.recipient}`);

  if (!payload.recipient || !payload.title || !payload.message) {
    await Log("backend", "warn", "service", "Notification payload validation failed");
    throw new Error("recipient, title, and message are required");
  }

  const notificationId = `notif_${Date.now()}`;

  await Log(
    "backend",
    "debug",
    "service",
    `Notification ${notificationId} queued for ${payload.recipient}`,
  );

  return {
    notificationId,
    status: "queued",
    recipient: payload.recipient,
  };
}
