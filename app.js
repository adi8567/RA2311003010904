const express = require("express");
require("dotenv").config();

const { Log } = require("./logging_middleware/logger");
const schedulerRoutes = require("./notification_app_be/src/routes/scheduler.routes");

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(express.json());
app.use("/", schedulerRoutes);

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use(async (error, _req, res, _next) => {
  const message = error.message || "Internal server error";
  await Log("backend", "fatal", "middleware", message);
  res.status(500).json({
    success: false,
    error: message,
  });
});

const server = app.listen(PORT, async () => {
  console.log(`Vehicle Maintenance Scheduler running on port ${PORT}`);
  await Log("backend", "info", "config", `Server started on port ${PORT}`);
});

server.on("error", async (error) => {
  const message =
    error.code === "EADDRINUSE"
      ? `Port ${PORT} is already in use. Set a different PORT in .env.`
      : error.message;

  console.error(message);
  await Log("backend", "fatal", "config", message);
  process.exit(1);
});

module.exports = app;
