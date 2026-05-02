import dotenv from "dotenv";
import express from "express";
import { Log } from "../../logging_middleware/logger";
import priorityNotificationRoutes from "./routes/priority-notification.routes";

dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 3001;

app.use(express.json());
app.use("/api", priorityNotificationRoutes);

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

const server = app.listen(port, async () => {
  console.log(`Notification system backend running on port ${port}`);
  await Log("backend", "info", "config", `Server started on port ${port}`);
});

server.on("error", async (error: NodeJS.ErrnoException) => {
  const message =
    error.code === "EADDRINUSE"
      ? `Port ${port} is already in use. Set a different PORT in .env.`
      : error.message;

  console.error(message);
  await Log("backend", "fatal", "config", message);
  process.exit(1);
});
