import type { Request, Response } from "express";
import { Log } from "../../../logging_middleware/logger";
import { processNotification, type NotifyPayload } from "../services/notificationService";

export async function notifyController(req: Request, res: Response): Promise<void> {
  await Log("backend", "info", "controller", "POST /api/notify request received");

  try {
    const payload = req.body as NotifyPayload;

    await Log("backend", "debug", "controller", "Sending notification payload to service");
    const result = await processNotification(payload);

    await Log("backend", "info", "controller", `Notification ${result.notificationId} processed`);
    res.status(202).json({
      success: true,
      data: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected notification error";

    await Log("backend", "error", "controller", message);
    res.status(400).json({
      success: false,
      error: message,
    });
  }
}
