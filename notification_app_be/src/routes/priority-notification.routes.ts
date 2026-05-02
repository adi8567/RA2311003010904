import { Router } from "express";
import { getPriorityNotificationsController } from "../controllers/priority-notification.controller";

const router = Router();

router.get("/priority-notifications", getPriorityNotificationsController);

export default router;
