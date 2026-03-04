# floodgate

An interactive CLI for load testing HTTP endpoints. Configure your test through a guided prompt, watch live metrics in the terminal as it runs, and get a full summary when it's done.

## Features

- **Four load test types** — constant, ramp up/down, spike, and step load
- **Full HTTP support** — GET, POST, PUT, DELETE, PATCH, HEAD with custom headers and body
- **cURL import** — paste any cURL command to skip manual configuration
- **Live terminal dashboard** — real-time RPS chart, latency percentiles, error rate, and a scrolling request log
- **Final summary** — total requests, success/error counts, p50/p90/p99 latency, and status code breakdown

## Requirements

- Node.js 24 or higher

## Installation

Install directly from GitHub:

```bash
npm install -g github:torywalker/floodgate-cli
```

Then run from anywhere:

```bash
floodgate
```

To uninstall:

```bash
npm uninstall -g floodgate-cli
```

## Usage

Run `floodgate` and follow the prompts. The flow is:

1. **Select a test type**
2. **Configure the request** — either manually or by pasting a cURL command
3. **Set test parameters** — specific to the test type you chose
4. **Watch the live dashboard** — press `q` or `Ctrl+C` to stop early
5. **Review the summary** — printed to the terminal after the test completes

### Request configuration

**Manual** — enter the URL, pick an HTTP method, optionally add headers and a request body.

**Paste a cURL command** — the tool parses the cURL and extracts the URL, method, headers, and body automatically. You can confirm what was parsed before the test starts. Multi-line cURL commands (with `\` continuations) are supported.

```bash
# Example — anything this complex pastes in cleanly:
curl 'https://api.example.com/v1/orders' \
  -X POST \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  --data-raw '{"item":"widget","qty":1}'
```

### Test types

**Constant load** — sends a fixed number of requests per second for a set duration. Good for baseline performance testing.

| Parameter | Description |
| --- | --- |
| Target RPS | Requests to send per second |
| Duration | How long to run (seconds) |
| Max concurrency | Cap on simultaneous in-flight requests |

**Ramp up/down** — gradually increases load to a peak, holds it, then ramps back down. Good for finding the point at which performance degrades.

| Parameter | Description |
| --- | --- |
| Peak RPS | Maximum requests per second at the top of the ramp |
| Ramp-up duration | Time to climb from 0 to peak (seconds) |
| Hold duration | Time to sustain peak load (seconds) |
| Ramp-down duration | Time to descend from peak back to 0 (seconds) |

**Spike test** — runs at a baseline RPS, then suddenly jumps to a much higher load for a short burst, then returns to baseline. Good for testing resilience to sudden traffic surges.

| Parameter | Description |
| --- | --- |
| Baseline RPS | Normal load before and after the spike |
| Spike RPS | Load during the burst |
| Warm-up duration | Time at baseline before the spike (seconds) |
| Spike duration | How long the burst lasts (seconds) |
| Recovery duration | Time at baseline after the spike (seconds) |

**Step load** — increases load in discrete steps, holding each level for a fixed period. Good for systematic capacity testing.

| Parameter | Description |
| --- | --- |
| Starting RPS | Initial load |
| RPS increment | How much to increase at each step |
| Maximum RPS | Ceiling — load won't increase beyond this |
| Step hold duration | How long to sustain each step (seconds) |

### Live dashboard

While the test runs, the terminal shows:

- **RPS chart** — live graph of requests per second over time
- **Stats panel** — current RPS, p50/p90/p99/avg latency, request counts, error rate, and status code breakdown
- **Request log** — scrolling feed of recent responses

Press `q` or `Ctrl+C` to stop the test early. The terminal is fully restored on exit.

### Final summary

After the test completes (or is stopped), a summary is printed:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  LOAD TEST COMPLETE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  URL         https://api.example.com/v1/orders
  Method      POST
  Test Type   Ramp Up/Down
  Duration    60.0s
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Total Requests    8,432
  Successful        8,401 (99.6%)
  Failed            31 (0.4%)
  Avg RPS           140.5
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Avg Latency   48ms
  P50 Latency   38ms
  P90 Latency   95ms
  P99 Latency   312ms
  Min Latency   12ms
  Max Latency   1,204ms
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Status Codes
  200   8,401
  503   31
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

## Defaults

| Setting | Default |
| --- | --- |
| Max concurrency | 100 |
| Request timeout | 10,000ms |
| Latency sample window | 1,000 requests |
