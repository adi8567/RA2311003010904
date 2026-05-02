import { Router } from "express";
import { notifyController } from "../controllers/notificationController";

const router = Router();

router.post("/notify", notifyController);

export default router;
