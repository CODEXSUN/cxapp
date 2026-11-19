import assert from "node:assert/strict";
import test from "node:test";
import { connectGovernance, runConnection } from "./connect.mjs";

const environment = {
  CXAPP_MCP_SERVER_SECRET: "test-only-secret",
  CXAPP_MCP_APP_ID: "cxapp",
  CXAPP_MCP_APP_USER: "developer"
};

test("governance rejects local endpoints and missing authentication before network access", async () => {
  await assert.rejects(
    connectGovernance({ ...environment, CXAPP_MCP_SERVER_URL: "http://localhost:7010/mcp" }),
    /Only https/
  );
  await assert.rejects(connectGovernance({}), /Configure/);
});

test("governance verifies authenticated identity and never exposes credentials on failure", async () => {
  const originalFetch = globalThis.fetch;
  const originalInfo = console.info;
  const logs = [];
  let wrongIdentity = false;
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.headers.Authorization, "Bearer test-only-secret");
    assert.equal(options.headers["X-App-Id"], "cxapp");
    assert.equal(options.redirect, "error");
    const body = JSON.parse(options.body);
    if (body.method === "initialize")
      return Response.json({ result: { protocolVersion: "2025-03-26" } });
    if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
    return Response.json({
      result: {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              appId: wrongIdentity ? "other-app" : "cxapp",
              appUser: "developer",
              instructions: "Live instructions"
            })
          }
        ]
      }
    });
  };
  console.info = (value) => logs.push(value);
  try {
    assert.equal((await connectGovernance(environment)).appId, "cxapp");
    wrongIdentity = true;
    assert.equal(await runConnection(environment), 1);
    assert.match(logs.join("\n"), /do not match/);
    assert.doesNotMatch(logs.join("\n"), /test-only-secret/);
  } finally {
    globalThis.fetch = originalFetch;
    console.info = originalInfo;
  }
});
