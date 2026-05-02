# Vehicle Maintenance Scheduler Backend

Node.js + Express backend for a campus hiring evaluation. It fetches depot capacity and vehicle maintenance tasks from evaluation APIs, then generates an optimized schedule using 0/1 knapsack.

## Tech Stack

- Node.js
- Express
- Axios
- Dotenv
- Nodemon

## Setup

```bash
npm install
```

Create `.env`:

```env
BASE_URL=http://20.207.122.201
AUTH_TOKEN=your_token_here
PORT=3001
```

## Run

```bash
npm run dev
```

## Endpoints

- `GET /health` - server health check
- `GET /schedule` - fetch depots and vehicles, then return optimized schedules

## Output Format

```json
[
  {
    "depotId": 1,
    "totalImpact": 24,
    "totalDuration": 5,
    "selectedTasks": [
      {
        "taskId": "A",
        "duration": 2,
        "impact": 10
      }
    ]
  }
]
```

## Notes

- Logging middleware is in `logging_middleware/logger.js`.
- External APIs use bearer token authentication.
- Scheduler logic is in `notification_app_be/src/services/scheduler.service.js`.
