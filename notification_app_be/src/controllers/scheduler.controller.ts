import type { Request, Response } from "express";
import { Log } from "../../../logging_middleware/logger";
import { generateMaintenanceSchedule } from "../services/scheduler.service";

export async function getScheduleController(_req: Request, res: Response): Promise<void> {
  await Log("backend", "info", "controller", "GET /api/schedule request received");

  try {
    const schedule = await generateMaintenanceSchedule();

    await Log("backend", "info", "controller", `Returning schedule for ${schedule.length} depots`);
    res.status(200).json(schedule);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate maintenance schedule";

    await Log("backend", "error", "controller", message);
    res.status(500).json({
      success: false,
      error: message,
    });
  }
}
