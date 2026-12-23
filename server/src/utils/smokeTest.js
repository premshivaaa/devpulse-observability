import assert from "node:assert/strict";
import { app } from "../index.js";

const server = app.listen(0);

try {
  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, "ok");
  assert.equal(typeof body.timestamp, "string");
  assert.ok(Number.isFinite(Date.parse(body.timestamp)));

  console.log("Health endpoint smoke test passed.");
} finally {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}
