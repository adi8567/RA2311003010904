import { Log } from "../../../logging_middleware/logger";
import { fetchDepots, fetchVehicleTasks, type Depot, type VehicleTask } from "./api.service";

export interface SelectedTask {
  taskId: string;
  duration: number;
  impact: number;
}

export interface DepotSchedule {
  depotId: number;
  totalImpact: number;
  totalDuration: number;
  selectedTasks: SelectedTask[];
}

interface ScaledTask extends VehicleTask {
  scaledDuration: number;
}

function getScaleFactor(tasks: VehicleTask[], mechanicHours: number): number {
  const values = [mechanicHours, ...tasks.map((task) => task.duration)];
  const maxDecimalPlaces = values.reduce((max, value) => {
    const decimalPart = value.toString().split(".")[1];
    return Math.max(max, decimalPart?.length ?? 0);
  }, 0);

  return 10 ** Math.min(maxDecimalPlaces, 3);
}

function buildScheduleForDepot(depot: Depot, tasks: VehicleTask[]): DepotSchedule {
  if (depot.mechanicHours <= 0 || tasks.length === 0) {
    return {
      depotId: depot.depotId,
      totalImpact: 0,
      totalDuration: 0,
      selectedTasks: [],
    };
  }

  const scaleFactor = getScaleFactor(tasks, depot.mechanicHours);
  const capacity = Math.floor(depot.mechanicHours * scaleFactor);
  const scaledTasks: ScaledTask[] = tasks
    .map((task) => ({
      ...task,
      scaledDuration: Math.ceil(task.duration * scaleFactor),
    }))
    .filter((task) => task.scaledDuration <= capacity);

  if (capacity <= 0 || scaledTasks.length === 0) {
    return {
      depotId: depot.depotId,
      totalImpact: 0,
      totalDuration: 0,
      selectedTasks: [],
    };
  }

  const dp = new Array<number>(capacity + 1).fill(0);
  const pickedTaskIndex = new Array<number>(capacity + 1).fill(-1);
  const previousCapacity = new Array<number>(capacity + 1).fill(-1);

  for (let taskIndex = 0; taskIndex < scaledTasks.length; taskIndex += 1) {
    const task = scaledTasks[taskIndex];

    for (let currentCapacity = capacity; currentCapacity >= task.scaledDuration; currentCapacity -= 1) {
      const candidateImpact = dp[currentCapacity - task.scaledDuration] + task.impact;

      if (candidateImpact > dp[currentCapacity]) {
        dp[currentCapacity] = candidateImpact;
        pickedTaskIndex[currentCapacity] = taskIndex;
        previousCapacity[currentCapacity] = currentCapacity - task.scaledDuration;
      }
    }
  }

  let bestCapacity = 0;
  for (let currentCapacity = 1; currentCapacity <= capacity; currentCapacity += 1) {
    if (dp[currentCapacity] > dp[bestCapacity]) {
      bestCapacity = currentCapacity;
    }
  }

  const selectedTasks: SelectedTask[] = [];
  const selectedIndexes = new Set<number>();
  let cursor = bestCapacity;

  while (cursor > 0 && pickedTaskIndex[cursor] !== -1) {
    const taskIndex = pickedTaskIndex[cursor];

    if (selectedIndexes.has(taskIndex)) {
      break;
    }

    selectedIndexes.add(taskIndex);
    const task = scaledTasks[taskIndex];
    selectedTasks.push({
      taskId: task.taskId,
      duration: task.duration,
      impact: task.impact,
    });

    cursor = previousCapacity[cursor];
  }

  selectedTasks.reverse();

  const totalDuration = selectedTasks.reduce((sum, task) => sum + task.duration, 0);
  const totalImpact = selectedTasks.reduce((sum, task) => sum + task.impact, 0);

  return {
    depotId: depot.depotId,
    totalImpact,
    totalDuration,
    selectedTasks,
  };
}

export async function generateMaintenanceSchedule(): Promise<DepotSchedule[]> {
  await Log("backend", "info", "service", "Starting vehicle maintenance scheduling");

  const [depots, tasks] = await Promise.all([fetchDepots(), fetchVehicleTasks()]);

  if (depots.length === 0) {
    await Log("backend", "warn", "service", "No depots available for scheduling");
    return [];
  }

  if (tasks.length === 0) {
    await Log("backend", "warn", "service", "No vehicle tasks available for scheduling");
  }

  await Log(
    "backend",
    "debug",
    "service",
    `Running knapsack for ${depots.length} depots and ${tasks.length} tasks`,
  );

  const schedules = depots.map((depot) => buildScheduleForDepot(depot, tasks));

  await Log("backend", "info", "service", "Vehicle maintenance schedule generated");

  return schedules;
}
