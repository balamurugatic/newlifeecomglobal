const mode = process.argv[2] || "web";
const concurrency = Number(process.argv[3] || 100);
const durationSeconds = Number(process.argv[4] || 10);

if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 10000) {
  throw new Error("Concurrency must be an integer from 1 to 10000");
}
if (!Number.isFinite(durationSeconds) || durationSeconds < 1 || durationSeconds > 300) {
  throw new Error("Duration must be between 1 and 300 seconds");
}

const isApi = mode === "products";
const url = isApi
  ? `${process.env.VITE_SUPABASE_URL}/rest/v1/products?select=id,name,customer_price,created_at&order=created_at.desc,id.desc&limit=8`
  : "https://newlifeecom.com/";
if (isApi && (!process.env.VITE_SUPABASE_URL || !process.env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
  throw new Error("Public backend environment variables are required for products mode");
}

const headers = isApi
  ? { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY, Accept: "application/json" }
  : { Accept: "text/html", "User-Agent": "NEWLIFE-read-only-capacity-check/1.0" };

const latencies = [];
const statuses = {};
let errors = 0;
const startedAt = performance.now();
const endsAt = startedAt + durationSeconds * 1000;

async function worker() {
  while (performance.now() < endsAt) {
    const requestStarted = performance.now();
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
      await response.arrayBuffer();
      const elapsed = performance.now() - requestStarted;
      latencies.push(elapsed);
      statuses[response.status] = (statuses[response.status] || 0) + 1;
      if (!response.ok) errors += 1;
    } catch {
      latencies.push(performance.now() - requestStarted);
      errors += 1;
      statuses.error = (statuses.error || 0) + 1;
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()));
const durationActual = (performance.now() - startedAt) / 1000;
latencies.sort((a, b) => a - b);
const percentile = (p) => latencies[Math.min(latencies.length - 1, Math.ceil(latencies.length * p) - 1)] || 0;
const requests = latencies.length;
const result = {
  mode,
  target: isApi ? "public products read" : "published homepage",
  concurrency,
  duration_seconds: Number(durationActual.toFixed(2)),
  requests,
  errors,
  error_rate_percent: requests ? Number((errors * 100 / requests).toFixed(3)) : 100,
  requests_per_second: Number((requests / durationActual).toFixed(2)),
  average_ms: requests ? Number((latencies.reduce((sum, n) => sum + n, 0) / requests).toFixed(2)) : 0,
  p95_ms: Number(percentile(0.95).toFixed(2)),
  p99_ms: Number(percentile(0.99).toFixed(2)),
  max_ms: Number((latencies.at(-1) || 0).toFixed(2)),
  statuses,
};
console.log(JSON.stringify(result, null, 2));
