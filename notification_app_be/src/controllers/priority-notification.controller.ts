import type { Request, Response } from "express";
import { Log } from "../../../logging_middleware/logger";
import { getTopPriorityNotifications } from "../services/priority-notification.service";

export async function getPriorityNotificationsController(_req: Request, res: Response): Promise<void> {
  await Log("backend", "info", "controller", "GET /api/priority-notifications request received");

  try {
    const notifications = await getTopPriorityNotifications(10);
    await Log("backend", "info", "controller", "Top priority notifications returned");
    res.status(200).json(notifications);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch priority notifications";

    await Log("backend", "error", "controller", message);
    res.status(502).json({
      success: false,
      error: message,
    });
  }
}
