const axios = require("axios");
const { Log } = require("../../../logging_middleware/logger");

const BASE_URL = process.env.BASE_URL;
const TOKEN = process.env.TOKEN || process.env.AUTH_TOKEN;

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
});

function authHeaders() {
  return {
    Authorization: `Bearer ${TOKEN}`,
    "Content-Type": "application/json",
  };
}

function ensureApiConfig() {
  if (!BASE_URL) {
    throw new Error("BASE_URL is required in .env");
  }

  if (!TOKEN) {
    throw new Error("TOKEN or AUTH_TOKEN is required in .env");
  }
}

function unwrapArray(payload, keys) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && typeof payload === "object") {
    for (const key of keys) {
      if (Array.isArray(payload[key])) {
        return payload[key];
      }
    }
  }

  return [];
}

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeDepot(raw) {
  return {
    depotId: toNumber(raw.depotId ?? raw.DepotID ?? raw.depotID ?? raw.id),
    mechanicHours: toNumber(
      raw.mechanicHours ??
        raw.MechanicHours ??
        raw.availableMechanicHours ??
        raw.availableHours ??
        raw.hours,
    ),
  };
}

function normalizeVehicleTask(raw) {
  const depotId = raw.depotId ?? raw.DepotID ?? raw.depotID;

  return {
    taskId: String(raw.taskId ?? raw.TaskID ?? raw.taskID ?? raw.id ?? ""),
    duration: toNumber(raw.duration ?? raw.Duration ?? raw.durationHours ?? raw.hours),
    impact: toNumber(raw.impact ?? raw.Impact ?? raw.importance),
    depotId: depotId === undefined || depotId === null ? undefined : toNumber(depotId),
  };
}

async function fetchDepots() {
  ensureApiConfig();
  await Log("backend", "info", "api", "Requesting depots from evaluation service");

  try {
    const response = await apiClient.get("/evaluation-service/depots", {
      headers: authHeaders(),
    });

    const depots = unwrapArray(response.data, ["data", "depots"])
      .map(normalizeDepot)
      .filter((depot) => depot.depotId > 0 && depot.mechanicHours >= 0);

    await Log("backend", "info", "api", `Fetched ${depots.length} depots successfully`);
    return depots;
  } catch (error) {
    const message = error.response?.data?.message || error.message || "Failed to fetch depots";
    await Log("backend", "error", "api", `Failed to fetch depots: ${message}`);
    throw new Error(message);
  }
}

async function fetchVehicles() {
  ensureApiConfig();
  await Log("backend", "info", "api", "Requesting vehicle tasks from evaluation service");

  try {
    const response = await apiClient.get("/evaluation-service/vehicles", {
      headers: authHeaders(),
    });

    const tasks = unwrapArray(response.data, ["data", "vehicles", "tasks"])
      .map(normalizeVehicleTask)
      .filter((task) => task.taskId && task.duration > 0 && task.impact >= 0);

    await Log("backend", "info", "api", `Fetched ${tasks.length} vehicle tasks successfully`);
    return tasks;
  } catch (error) {
    const message = error.response?.data?.message || error.message || "Failed to fetch vehicles";
    await Log("backend", "error", "api", `Failed to fetch vehicle tasks: ${message}`);
    throw new Error(message);
  }
}

module.exports = {
  fetchDepots,
  fetchVehicles,
};
