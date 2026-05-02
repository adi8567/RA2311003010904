const { Log } = require("../../../logging_middleware/logger");
const { fetchDepots, fetchVehicles } = require("../services/api.service");
const { getOptimalSchedule } = require("../services/scheduler.service");

async function getSchedule(req, res) {
  await Log("backend", "info", "controller", "GET /schedule request received");

  try {
    const depots = await fetchDepots();
    const vehicleTasks = await fetchVehicles();
    const schedule = await getOptimalSchedule(depots, vehicleTasks);

    await Log("backend", "info", "controller", `Returning schedule for ${schedule.length} depots`);
    res.status(200).json(schedule);
  } catch (error) {
    const message = error.message || "Failed to generate schedule";
    await Log("backend", "error", "controller", `Schedule generation failed: ${message}`);

    res.status(500).json({
      success: false,
      error: message,
    });
  }
}

module.exports = {
  getSchedule,
};
