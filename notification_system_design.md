# Stage 1 — Priority Inbox

## Problem Statement
Students lose track of important notifications due to high volume. A Priority Inbox must always display the top **N** most important unread notifications first (N is user-configurable: 10, 15, 20, etc.).

## Priority Scoring Formula

```
score = typeWeight × 10¹⁵ + timestampMs
```

**Type weights** (higher = more important):
| Type       | Weight |
|------------|--------|
| Placement  | 3      |
| Result     | 2      |
| Event      | 1      |

**Why 10¹⁵?**  
Current Unix timestamps in milliseconds are approximately 1.75 × 10¹², which is safely less than 10¹⁵. Multiplying the weight by 10¹⁵ guarantees that **type always dominates the score**, while the timestamp component breaks ties within the same type — a more recent notification has a higher timestamp and thus a higher score.

**Examples:**
- Placement at T=1000 → score = 3 × 10¹⁵ + 1000 = **3,000,000,000,001,000**
- Result at T=2000    → score = 2 × 10¹⁵ + 2000 = **2,000,000,000,002,000**
- Event at T=9999     → score = 1 × 10¹⁵ + 9999 = **1,000,000,000,009,999**

Even the most recent Event can never outrank a Placement or Result.

## Maintaining Top-N Efficiently

### Algorithm: Fixed-Size Min-Heap

A **min-heap of size N** is maintained as notifications stream in:

```
For each incoming notification:
  1. Compute its priority score
  2. IF heap.size < N       → push unconditionally
  3. ELSE IF score > heap.min() → pop min, push new notification
  4. ELSE                       → discard (cannot improve top-N)
```

**Time complexity:** O(log N) per notification  
**Space complexity:** O(N)

### Why not sort the full list?
Sorting gives O(M log M) where M is the total number of notifications. A min-heap gives O(M log N) which is faster when N << M, and — crucially — it supports **streaming**: new notifications can arrive continuously without re-sorting the entire dataset.

### Handling New Notifications
When a new notification arrives in real-time:
1. Compute its score
2. Compare with the heap's minimum (the weakest item currently in the top-N)
3. If the new notification is stronger → evict the weakest and insert the new one
4. The heap always reflects the current top-N across all received notifications

This approach is O(log N) per new notification, making it suitable for high-throughput streams.

## Code Location
`notification_app_be/src/`
- `heap.ts` — Generic min-heap implementation
- `priorityScore.ts` — Scoring formula and top-N computation
- `index.ts` — Entry point: fetches from API, runs algorithm, prints results

## Running Stage 1

```bash
cd notification_app_be
cp .env.example .env   # fill in your credentials
npx ts-node src/index.ts 10   # top 10
npx ts-node src/index.ts 15   # top 15
```

---

# Stage 2 — Frontend Application

See `notification_app_fe/` for the full React + TypeScript + Material UI implementation.

**Pages:**
1. `/` — All Notifications (paginated, filterable, read/unread tracking)
2. `/priority` — Priority Inbox (top-N selector, type filter, ranked cards)

**Running:**
```bash
cd notification_app_fe
cp .env.example .env   # fill in your credentials
npm run dev            # runs on http://localhost:3000
```
