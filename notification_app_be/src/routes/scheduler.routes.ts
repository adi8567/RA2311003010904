import { Router } from "express";
import { getScheduleController } from "../controllers/scheduler.controller";

const router = Router();

router.get("/schedule", getScheduleController);

export default router;
