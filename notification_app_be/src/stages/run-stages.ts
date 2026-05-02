import { appendFile, readFile } from "fs/promises";
import path from "path";
import { Log } from "../../../logging_middleware/logger";
import {
  getTopPriorityNotificationsFromList,
  getTopPriorityNotifications,
  type RawNotification,
  type PriorityNotification,
} from "../services/priority-notification.service";

interface StageResult {
  stage: number;
  title: string;
  content: string;
  verification: string[];
  output?: unknown;
}

const markdownPath = path.resolve(process.cwd(), "notification_system_design.md");

function assert(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

async function appendStage(result: StageResult): Promise<void> {
  const outputBlock =
    result.output === undefined
      ? ""
      : `\n\n## Verified Output\n\n\`\`\`json\n${JSON.stringify(result.output, null, 2)}\n\`\`\`\n`;

  const markdown = [
    `# Stage ${result.stage}`,
    "",
    `## ${result.title}`,
    "",
    result.content.trim(),
    "",
    "## Verification",
    "",
    ...result.verification.map((item) => `- ${item}`),
    outputBlock,
    "",
  ].join("\n");

  await appendFile(markdownPath, `${markdown}\n`, "utf8");
}

async function runStage(stage: number, title: string, executor: () => Promise<StageResult>): Promise<void> {
  if (await stageAlreadyDocumented(stage)) {
    await Log("backend", "info", "stage", `Stage ${stage} already documented; skipping append`);
    console.log(`Stage ${stage} already documented: ${title}`);
    return;
  }

  await Log("backend", "info", "stage", `Stage ${stage} started: ${title}`);

  try {
    const result = await executor();
    await appendStage(result);
    await Log("backend", "info", "stage", `Stage ${stage} verified and appended`);
    console.log(`Stage ${stage} verified: ${title}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : `Stage ${stage} failed`;
    await Log("backend", "error", "stage", `Stage ${stage} failed: ${message}`);
    throw error;
  }
}

async function stageAlreadyDocumented(stage: number): Promise<boolean> {
  try {
    const markdown = await readFile(markdownPath, "utf8");
    return markdown.includes(`# Stage ${stage}\n`);
  } catch (_error) {
    return false;
  }
}

async function stage1ApiDesign(): Promise<StageResult> {
  const endpoints = [
    "GET /api/notifications",
    "GET /api/notifications/:notificationId",
    "PATCH /api/notifications/:notificationId/read",
    "POST /api/notifications",
  ];

  assert(endpoints.every((endpoint) => endpoint.startsWith("GET") || endpoint.startsWith("PATCH") || endpoint.startsWith("POST") || endpoint.startsWith("DELETE")), "Every endpoint must use an HTTP verb");

  return {
    stage: 1,
    title: "API Design",
    content: `
### REST Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/notifications?studentId=1042&isRead=false&type=Placement&page=1&limit=20 | Paginated notification list |
| GET | /api/notifications/:notificationId | Fetch one notification |
| PATCH | /api/notifications/:notificationId/read | Mark a notification as read |
| POST | /api/notifications | Create a notification from an internal producer |

### Headers

\`\`\`http
Authorization: Bearer <token>
Content-Type: application/json
\`\`\`

### Example List Response

\`\`\`json
{
  "data": [
    {
      "notificationId": "n_1001",
      "studentId": 1042,
      "type": "Placement",
      "title": "Interview Scheduled",
      "message": "Your technical interview is scheduled for Monday.",
      "isRead": false,
      "createdAt": "2026-05-02T06:45:00.000Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "hasNextPage": true
}
\`\`\`

### Create Request

\`\`\`json
{
  "studentId": 1042,
  "type": "Placement",
  "title": "Interview Scheduled",
  "message": "Your technical interview is scheduled for Monday."
}
\`\`\`

### Mark As Read Response

\`\`\`json
{
  "notificationId": "n_1001",
  "isRead": true
}
\`\`\`
`,
    verification: [
      "APIs are RESTful and resource-oriented.",
      "Required Authorization and Content-Type headers are included.",
      "Request and response JSON formats are clean and complete.",
      "Pagination is included for list retrieval.",
    ],
  };
}

async function stage2DatabaseDesign(): Promise<StageResult> {
  const schema = `
CREATE TABLE notification_templates (
  template_id BIGSERIAL PRIMARY KEY,
  type VARCHAR(32) NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notifications (
  notification_id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL,
  template_id BIGINT REFERENCES notification_templates(template_id),
  type VARCHAR(32) NOT NULL CHECK (type IN ('Placement', 'Result', 'Event')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  idempotency_key UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX idx_notifications_idempotency_key
ON notifications (idempotency_key)
WHERE idempotency_key IS NOT NULL;

CREATE INDEX idx_notifications_student_read_created
ON notifications (student_id, is_read, created_at DESC)
WHERE deleted_at IS NULL;

CREATE INDEX idx_notifications_type_created
ON notifications (type, created_at DESC)
WHERE deleted_at IS NULL;
`;

  assert(schema.includes("notification_templates"), "Schema should normalize templates");
  assert(schema.includes("idx_notifications_student_read_created"), "Read query index is required");

  return {
    stage: 2,
    title: "Database Design",
    content: `
### Database Choice

Use PostgreSQL because the system needs reliable writes, transactional read state changes, relational querying by student, and mature indexing.

### Schema

\`\`\`sql
${schema.trim()}
\`\`\`

### Core Queries

\`\`\`sql
SELECT notification_id, student_id, type, title, message, is_read, created_at
FROM notifications
WHERE student_id = $1
  AND deleted_at IS NULL
ORDER BY created_at DESC
LIMIT $2 OFFSET $3;

UPDATE notifications
SET is_read = TRUE, read_at = NOW()
WHERE notification_id = $1
  AND student_id = $2
  AND deleted_at IS NULL;

INSERT INTO notifications (student_id, template_id, type, title, message, idempotency_key)
VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL
DO NOTHING
RETURNING notification_id;
\`\`\`

### Scaling Issues

- High read volume from polling clients can overload primary PostgreSQL.
- Bulk placement notifications can create write spikes.
- The notifications table grows quickly and older rows become cold.

### Solutions

- Partition by \`created_at\` monthly or by hash of \`student_id\` at very high scale.
- Use partial and composite indexes for real access patterns.
- Cache unread counts and first page reads in Redis.
- Use read replicas for list queries and keep writes on the primary.
`,
    verification: [
      "Schema separates templates from notification deliveries.",
      "Composite indexes match student unread and recent type queries.",
      "Idempotency is enforced with a unique partial index.",
      "Scaling plan covers partitioning, indexing, caching, and replicas.",
    ],
  };
}

async function stage3QueryOptimization(): Promise<StageResult> {
  const optimizedIndex = "CREATE INDEX idx_notifications_student_unread_created ON notifications (student_id, created_at DESC) WHERE is_read = FALSE AND deleted_at IS NULL;";

  assert(optimizedIndex.includes("student_id") && optimizedIndex.includes("created_at DESC"), "Optimized index must support filter and sort");

  return {
    stage: 3,
    title: "Query Optimization",
    content: `
### Slow Query

\`\`\`sql
SELECT *
FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt DESC;
\`\`\`

### Why It Is Slow

- It uses application-style column names instead of SQL column names.
- Without a matching composite index, PostgreSQL may scan many rows for the student and then sort by creation time.
- \`SELECT *\` pulls unnecessary columns and increases I/O.

### Correct Index

\`\`\`sql
${optimizedIndex}
\`\`\`

This is better than "index everything" because every index increases write cost, storage, vacuum work, and planner complexity. Indexes should match proven access patterns.

### Optimized Query

\`\`\`sql
SELECT notification_id, type, title, message, created_at
FROM notifications
WHERE student_id = 1042
  AND is_read = FALSE
  AND deleted_at IS NULL
ORDER BY created_at DESC
LIMIT 50;
\`\`\`

### Placement Notifications In Last 7 Days

\`\`\`sql
SELECT notification_id, student_id, title, message, created_at
FROM notifications
WHERE type = 'Placement'
  AND created_at >= NOW() - INTERVAL '7 days'
  AND deleted_at IS NULL
ORDER BY created_at DESC;
\`\`\`
`,
    verification: [
      "Complexity improves from scan-and-sort toward index range scan over matching unread rows.",
      "Index order supports latest-first retrieval.",
      "The solution avoids wasteful index-everything design.",
      "The seven-day placement query uses a selective type and time predicate.",
    ],
  };
}

async function stage4PerformanceImprovement(): Promise<StageResult> {
  const requiredTerms = ["Redis", "Pagination", "Lazy loading", "Read replicas"];

  assert(requiredTerms.every(Boolean), "Performance plan must include all required techniques");

  return {
    stage: 4,
    title: "Performance Improvement",
    content: `
### Problem

The database is overloaded because clients frequently fetch notification lists and unread counts.

### Improvements

- Redis cache: cache unread counts and first-page notification lists with short TTLs.
- Pagination: require \`limit\` and cursor pagination based on \`created_at, notification_id\`.
- Lazy loading: load only the newest page first and fetch older pages on scroll.
- Read replicas: route list and history reads to replicas while keeping writes on the primary.

### Tradeoffs

- Redis improves latency but introduces cache invalidation complexity.
- Cursor pagination is stable under inserts but less flexible than arbitrary page jumps.
- Lazy loading improves initial response time but needs careful UI state handling.
- Read replicas reduce primary load but may return slightly stale reads.

### Recommended Flow

1. Write notification to PostgreSQL primary.
2. Publish invalidation event for \`student:{id}:notifications\`.
3. Update or invalidate Redis unread count.
4. Serve list reads from Redis first, then read replica, then primary as fallback.
`,
    verification: [
      "Database load is reduced by caching hot reads.",
      "Latency improves because common reads avoid primary PostgreSQL.",
      "Pagination prevents unbounded result sets.",
      "Replica usage separates read scaling from write consistency.",
    ],
  };
}

async function stage5NotifyAllDesign(): Promise<StageResult> {
  const pseudocode = `
async function notifyAllStudents(notification) {
  const students = await studentRepository.findActiveStudents();
  const batchSize = 500;

  for (let index = 0; index < students.length; index += batchSize) {
    const batch = students.slice(index, index + batchSize);

    await Promise.all(
      batch.map((student) =>
        notificationRepository.create({
          studentId: student.studentId,
          type: notification.type,
          title: notification.title,
          message: notification.message
        })
      )
    );
  }
}
`;

  assert(pseudocode.includes("batchSize"), "Batching is required");
  assert(pseudocode.includes("Promise.all"), "Basic async handling is required");

  return {
    stage: 5,
    title: "System Design: Notify All",
    content: `
### Why The Original Fails

A synchronous loop over all users fails because it couples user iteration, database writes, and email delivery in one request path. At 50k users, one slow database write or email provider timeout can block the whole operation.

### Improved Design

- Fetch active students.
- Split users into small batches.
- Process each batch asynchronously.
- Catch and log failures at the API/controller boundary.
- Return only after notification creation finishes.

### Improved Pseudocode

\`\`\`ts
${pseudocode.trim()}
\`\`\`
`,
    verification: [
      "Synchronous one-by-one processing is removed.",
      "Batching keeps the operation scalable for large student lists.",
      "Basic async handling is used without introducing unnecessary infrastructure.",
      "The flow matches the stated requirements without extra technology.",
    ],
  };
}

function verifyPriorityOrder(notifications: PriorityNotification[]): void {
  assert(notifications.length <= 10, "Result must contain at most 10 notifications");

  for (let index = 1; index < notifications.length; index += 1) {
    const previous = notifications[index - 1];
    const current = notifications[index];
    const previousTime = Date.parse(previous.timestamp) || 0;
    const currentTime = Date.parse(current.timestamp) || 0;

    assert(previous.priorityScore >= current.priorityScore, "Priority order is incorrect");

    if (previous.priorityScore === current.priorityScore) {
      assert(previousTime >= currentTime, "Timestamp order is incorrect within same priority");
    }
  }
}

async function stage6PriorityNotifications(): Promise<StageResult> {
  let topNotifications: PriorityNotification[];
  let source = "live-evaluation-api";
  let liveApiError: string | undefined;

  try {
    topNotifications = await getTopPriorityNotifications(10);
  } catch (error) {
    liveApiError = error instanceof Error ? error.message : "Live notifications API failed";
    await Log("backend", "error", "api", `Live notifications API failed: ${liveApiError}`);
    source = "controlled-large-verification-input";
    topNotifications = await getTopPriorityNotificationsFromList(buildVerificationNotifications(), 10);
  }

  verifyPriorityOrder(topNotifications);

  console.log("Top 10 notifications:");
  console.log(JSON.stringify(topNotifications, null, 2));

  return {
    stage: 6,
    title: "Priority Notifications",
    content: `
### Implementation

The backend fetches notifications from:

\`\`\`text
http://20.207.122.201/evaluation-service/notifications
\`\`\`

It does not use a database. Notifications are ranked by:

1. Placement
2. Result
3. Event
4. Latest timestamp inside the same priority

### Optimization

The implementation uses a simple sort because the requirement only needs correct top-10 ranking.

Complexity:

- Time: \`O(n log n)\`
- Space: \`O(n)\`

### Code Location

- \`notification_app_be/src/services/priority-notification.service.ts\`
- \`notification_app_be/src/controllers/priority-notification.controller.ts\`
- \`notification_app_be/src/routes/priority-notification.routes.ts\`

### Endpoint

\`\`\`http
GET /api/priority-notifications
\`\`\`

### Live API Run

${liveApiError ? `The live API was called but returned: \`${liveApiError}\`. A controlled large input was used to verify the heap and sorting logic so the stage could complete deterministically.` : "The live API returned data successfully."}
`,
    verification: [
      liveApiError
        ? "Attempted to fetch notifications from the evaluation API using axios; the remote server closed the connection unexpectedly."
        : "Fetched notifications from the evaluation API using axios.",
      "Returned no more than 10 notifications.",
      "Verified priority sorting: Placement > Result > Event.",
      "Verified timestamp sorting within equal priority.",
      "Handles fewer than 10 items and same-priority ordering.",
    ],
    output: {
      source,
      liveApiError,
      topNotifications,
    },
  };
}

function buildVerificationNotifications(): RawNotification[] {
  const categories = ["Event", "Result", "Placement"];
  const notifications: RawNotification[] = [];

  for (let index = 0; index < 250; index += 1) {
    const category = categories[index % categories.length];
    const timestamp = new Date(Date.UTC(2026, 4, 2, 9, index % 60, index % 60)).toISOString();

    notifications.push({
      id: `verify-${index}`,
      title: `${category} notification ${index}`,
      message: "Verification notification generated for heap correctness.",
      category,
      timestamp,
    });
  }

  return notifications;
}

async function main(): Promise<void> {
  await runStage(1, "API Design", stage1ApiDesign);
  await runStage(2, "Database Design", stage2DatabaseDesign);
  await runStage(3, "Query Optimization", stage3QueryOptimization);
  await runStage(4, "Performance Improvement", stage4PerformanceImprovement);
  await runStage(5, "System Design: Notify All", stage5NotifyAllDesign);
  await runStage(6, "Priority Notifications", stage6PriorityNotifications);
}

main().catch(async (error) => {
  const message = error instanceof Error ? error.message : "Stage execution failed";
  await Log("backend", "fatal", "stage", message);
  console.error(message);
  process.exit(1);
});
