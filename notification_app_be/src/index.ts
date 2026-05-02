import dotenv from "dotenv";
import express from "express";
import { Log } from "../../logging_middleware/logger";
import notificationRoutes from "./routes/notificationRoutes";
import schedulerRoutes from "./routes/scheduler.routes";

dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use("/api", notificationRoutes);
app.use("/api", schedulerRoutes);

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

const server = app.listen(port, async () => {
  console.log(`Notification backend running on port ${port}`);
  await Log("backend", "info", "config", `Server started on port ${port}`);
});

server.on("error", async (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    const message = `Port ${port} is already in use. Set a different PORT in .env or stop the process using that port.`;

    console.error(message);
    await Log("backend", "fatal", "config", message);
    process.exit(1);
  }

  console.error("Server startup failed:", error);
  await Log("backend", "fatal", "config", error.message);
  process.exit(1);
});
