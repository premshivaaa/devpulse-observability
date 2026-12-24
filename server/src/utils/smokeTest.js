import assert from "node:assert/strict";

const baseUrl = "http://localhost:5000/api";
const results = [];
let token;
let serviceId;

const request = async (path, options = {}) => {
  const response = await fetch(`${baseUrl}${path}`, options);
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`${options.method || "GET"} ${path} returned invalid JSON`);
  }

  return { response, body };
};

const runStep = async (name, operation) => {
  try {
    await operation();
    results.push({ name, passed: true });
  } catch (error) {
    results.push({ name, passed: false, message: error.message });
  }
};

const authorizationHeaders = () => {
  assert.ok(token, "Login did not provide a token");
  return { Authorization: `Bearer ${token}` };
};

await runStep("GET /api/health -> 200", async () => {
  const { response, body } = await request("/health");
  assert.equal(response.status, 200);
  assert.equal(body.status, "ok");
});

await runStep("POST /api/auth/login -> 200 + token", async () => {
  const { response, body } = await request("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "demo@devpulse.io", password: "DevPulse@123" }),
  });
  assert.equal(response.status, 200);
  assert.equal(typeof body.token, "string");
  assert.ok(body.token.length > 0, "Login returned an empty token");
  token = body.token;
});

await runStep("POST /api/services -> 201", async () => {
  const { response, body } = await request("/services", {
    method: "POST",
    headers: { ...authorizationHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({
      name: `smoke-test-${Date.now()}`,
      environment: "development",
    }),
  });
  assert.equal(response.status, 201);
  assert.equal(typeof body._id, "string");
  serviceId = body._id;
});

await runStep("POST /api/logs -> 201", async () => {
  assert.ok(serviceId, "Service creation did not provide an ID");
  const { response } = await request("/logs", {
    method: "POST",
    headers: { ...authorizationHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({
      serviceId,
      logLevel: "INFO",
      message: "DevPulse API smoke test",
      responseTimeMs: 1,
    }),
  });
  assert.equal(response.status, 201);
});

await runStep("GET /api/logs/metrics -> 200 + valid summary", async () => {
  assert.ok(serviceId, "Service creation did not provide an ID");
  const { response, body } = await request(`/logs/metrics?serviceId=${encodeURIComponent(serviceId)}`, {
    headers: authorizationHeaders(),
  });
  assert.equal(response.status, 200);
  for (const field of ["totalServices", "totalLogs", "errorRate", "avgLatencyMs"]) {
    assert.equal(typeof body.summary?.[field], "number", `summary.${field} must be a number`);
    assert.ok(Number.isFinite(body.summary[field]), `summary.${field} must be finite`);
  }
  assert.ok(body.summary.totalServices >= 1, "summary.totalServices must include the test service");
  assert.ok(body.summary.totalLogs >= 1, "summary.totalLogs must include the test log");
});

await runStep("DELETE /api/services/:id -> 200", async () => {
  assert.ok(serviceId, "Service creation did not provide an ID to clean up");
  const { response } = await request(`/services/${encodeURIComponent(serviceId)}`, {
    method: "DELETE",
    headers: authorizationHeaders(),
  });
  assert.equal(response.status, 200);
});

console.log("\nDevPulse API smoke test summary:");
for (const result of results) {
  console.log(`${result.passed ? "PASS" : "FAIL"} ${result.name}${result.message ? ` — ${result.message}` : ""}`);
}

const failures = results.filter((result) => !result.passed).length;
console.log(`\n${results.length - failures}/${results.length} steps passed.`);
process.exitCode = failures === 0 ? 0 : 1;
