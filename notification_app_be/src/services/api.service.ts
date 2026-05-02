import axios from "axios";
import { loggingConfig } from "../../../logging_middleware/config";
import { Log } from "../../../logging_middleware/logger";

export interface Depot {
  depotId: number;
  mechanicHours: number;
}

export interface VehicleTask {
  taskId: string;
  duration: number;
  impact: number;
}

type ApiCollectionResponse<T> = T[] | { data?: T[] } | { depots?: T[] } | { vehicles?: T[] } | { tasks?: T[] };

const apiClient = axios.create({
  baseURL: loggingConfig.baseUrl,
  timeout: 10000,
});

apiClient.interceptors.request.use((config) => {
  config.headers.Authorization = `Bearer ${loggingConfig.authToken}`;
  return config;
});

function readCollection<T>(response: ApiCollectionResponse<T>, keys: string[]): T[] {
  if (Array.isArray(response)) {
    return response;
  }

  for (const key of keys) {
    const value = response[key as keyof typeof response];

    if (Array.isArray(value)) {
      return value as T[];
    }
  }

  return [];
}

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeDepot(raw: Record<string, unknown>): Depot {
  return {
    depotId: toNumber(raw.depotId ?? raw.DepotID ?? raw.depotID ?? raw.id),
    mechanicHours: toNumber(
      raw.mechanicHours ?? raw.MechanicHours ?? raw.availableMechanicHours ?? raw.hours,
    ),
  };
}

function normalizeTask(raw: Record<string, unknown>): VehicleTask {
  return {
    taskId: String(raw.taskId ?? raw.TaskID ?? raw.taskID ?? raw.id ?? ""),
    duration: toNumber(raw.duration ?? raw.Duration ?? raw.durationHours),
    impact: toNumber(raw.impact ?? raw.Impact ?? raw.importance),
  };
}

function ensureApiConfig(): void {
  if (!loggingConfig.baseUrl || !loggingConfig.authToken) {
    throw new Error("BASE_URL and AUTH_TOKEN must be configured before calling evaluation APIs");
  }
}

export async function fetchDepots(): Promise<Depot[]> {
  ensureApiConfig();
  await Log("backend", "info", "api", "Fetching depots from evaluation service");

  try {
    const response = await apiClient.get<ApiCollectionResponse<Record<string, unknown>>>(
      "/evaluation-service/depots",
    );

    const depots = readCollection(response.data, ["data", "depots"]).map(normalizeDepot);
    await Log("backend", "debug", "api", `Fetched ${depots.length} depots`);

    return depots;
  } catch (error) {
    const message = axios.isAxiosError(error) ? error.message : "Failed to fetch depots";

    await Log("backend", "error", "api", message);
    throw new Error(message);
  }
}

export async function fetchVehicleTasks(): Promise<VehicleTask[]> {
  ensureApiConfig();
  await Log("backend", "info", "api", "Fetching vehicle maintenance tasks from evaluation service");

  try {
    const response = await apiClient.get<ApiCollectionResponse<Record<string, unknown>>>(
      "/evaluation-service/vehicles",
    );

    const tasks = readCollection(response.data, ["data", "vehicles", "tasks"])
      .map(normalizeTask)
      .filter((task) => task.taskId && task.duration > 0 && task.impact >= 0);

    await Log("backend", "debug", "api", `Fetched ${tasks.length} valid vehicle tasks`);

    return tasks;
  } catch (error) {
    const message = axios.isAxiosError(error) ? error.message : "Failed to fetch vehicle tasks";

    await Log("backend", "error", "api", message);
    throw new Error(message);
  }
}
