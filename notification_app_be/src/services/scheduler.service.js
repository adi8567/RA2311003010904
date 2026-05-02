const { Log } = require("../../../logging_middleware/logger");

function decimalScale(values) {
  const maxDecimals = values.reduce((max, value) => {
    const decimalPart = String(value).split(".")[1];
    return Math.max(max, decimalPart ? decimalPart.length : 0);
  }, 0);

  return 10 ** Math.min(maxDecimals, 3);
}

function selectTasksForDepot(depot, tasks) {
  if (!depot || depot.mechanicHours <= 0 || tasks.length === 0) {
    return {
      depotId: depot?.depotId,
      totalImpact: 0,
      totalDuration: 0,
      selectedTasks: [],
    };
  }

  const scale = decimalScale([depot.mechanicHours, ...tasks.map((task) => task.duration)]);
  const capacity = Math.floor(depot.mechanicHours * scale);
  const scaledTasks = tasks
    .map((task) => ({
      ...task,
      scaledDuration: Math.ceil(task.duration * scale),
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

  const dp = Array(capacity + 1).fill(0);
  const picked = Array(capacity + 1).fill(-1);
  const previous = Array(capacity + 1).fill(-1);

  for (let taskIndex = 0; taskIndex < scaledTasks.length; taskIndex += 1) {
    const task = scaledTasks[taskIndex];

    for (let current = capacity; current >= task.scaledDuration; current -= 1) {
      const candidate = dp[current - task.scaledDuration] + task.impact;

      if (candidate > dp[current]) {
        dp[current] = candidate;
        picked[current] = taskIndex;
        previous[current] = current - task.scaledDuration;
      }
    }
  }

  let bestCapacity = 0;
  for (let current = 1; current <= capacity; current += 1) {
    if (dp[current] > dp[bestCapacity]) {
      bestCapacity = current;
    }
  }

  const selectedTasks = [];
  const seen = new Set();
  let cursor = bestCapacity;

  while (cursor > 0 && picked[cursor] !== -1) {
    const taskIndex = picked[cursor];

    if (seen.has(taskIndex)) {
      break;
    }

    seen.add(taskIndex);
    const task = scaledTasks[taskIndex];
    selectedTasks.push({
      taskId: task.taskId,
      duration: task.duration,
      impact: task.impact,
    });
    cursor = previous[cursor];
  }

  selectedTasks.reverse();

  return {
    depotId: depot.depotId,
    totalImpact: selectedTasks.reduce((sum, task) => sum + task.impact, 0),
    totalDuration: selectedTasks.reduce((sum, task) => sum + task.duration, 0),
    selectedTasks,
  };
}

async function getOptimalSchedule(depots, vehicleTasks) {
  await Log(
    "backend",
    "info",
    "service",
    `Running maintenance scheduler for ${depots.length} depots and ${vehicleTasks.length} tasks`,
  );

  if (!Array.isArray(depots) || !Array.isArray(vehicleTasks)) {
    await Log("backend", "error", "service", "Invalid scheduler input");
    throw new Error("Depots and vehicle tasks must be arrays");
  }

  const schedules = depots.map((depot) => {
    const depotTasks = vehicleTasks.filter(
      (task) => task.depotId === undefined || task.depotId === depot.depotId,
    );

    return selectTasksForDepot(depot, depotTasks);
  });

  await Log("backend", "info", "service", `Generated schedules for ${schedules.length} depots`);
  return schedules;
}

module.exports = {
  getOptimalSchedule,
  selectTasksForDepot,
};
