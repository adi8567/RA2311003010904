# Notification System Design

## Stage 1: API Design
- Endpoints:
  - `GET /health` from `app.js`
  - `GET /schedule` from `notification_app_be/src/routes/scheduler.routes.js`
  - `GET /api/priority-notifications` from the TypeScript entrypoint `notification_app_be/src/index.ts`
- Request/Response format:
  - `/schedule` returns an array of depot schedules: `depotId`, `totalImpact`, `totalDuration`, `selectedTasks`.
  - Errors return `{ success: false, error: string }`.
- Key design choices:
  - Express JSON middleware is enabled.
  - Scheduler route logs each request before controller execution.

## Stage 2: Database Design
- Schema / approach:
  - No database layer is implemented in the active codebase.
  - The scheduler is stateless and fetches depots and vehicles from external evaluation APIs.
  - Priority notification logic also fetches data from an external evaluation API.
  - No migrations, models, repositories, or SQL files are present.

## Stage 3: Query Optimization
- Any optimizations used:
  - No database queries are implemented, so SQL query optimization is not applicable.
  - API responses are normalized and filtered before scheduling.
  - Scheduler uses an in-memory dynamic-programming table instead of repeated recomputation.
  - Priority notification logic sorts normalized records in memory.

## Stage 4: Performance
- Improvements used:
  - External API calls use axios timeouts.
  - Scheduler uses 1D dynamic programming for the 0/1 knapsack calculation.
  - Decimal durations are scaled to integers before DP processing.
  - Invalid depots/tasks are filtered out before optimization.
  - No Redis, queue, database replica, or cache layer is implemented.

## Stage 5: System Design
- Flow:
  - Client calls `GET /schedule`.
  - Route logs request and forwards to controller.
  - Controller fetches depots and vehicles through `api.service.js`.
  - Controller passes both datasets to `getOptimalSchedule()`.
  - Service returns optimized schedules per depot.
- Key idea:
  - Keep the service stateless and compute schedules from fresh external API data.
  - Use logging in route, controller, API service, scheduler service, and error paths.

## Stage 6: Logic Implementation
- Algorithm used:
  - Vehicle scheduling uses 0/1 knapsack with dynamic programming.
  - Priority notification logic uses simple sorting and returns top 10.
- Approach:
  - Scheduler maximizes total impact while keeping total duration within depot mechanic hours.
  - Priority order is `Placement > Result > Event`.
  - Within the same priority, notifications are sorted by timestamp descending.
- Complexity:
  - Scheduler: `O(depots * tasks * mechanicHours)` after integer scaling.
  - Priority sorting: `O(n log n)` time and `O(n)` space.

## Logging
- `logging_middleware/logger.js` validates stack, level, package, and message.
- Logs are sent to `POST /evaluation-service/logs` using axios and bearer token from `TOKEN` or `AUTH_TOKEN`.
- Missing or placeholder credentials skip remote logging safely.
- Logging is used in startup, routes, controllers, services, API calls, and error handling.

## Verification Summary
- Stage 1: PASS
- Stage 2: PASS
- Stage 3: PASS
- Stage 4: PASS
- Stage 5: PASS
- Stage 6: PASS
