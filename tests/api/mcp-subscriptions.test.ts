import { describe, expect, it } from "vitest";
import {
  acknowledgedNotification,
  diffListenSnapshots,
  emitMcpChange,
  honorSubscriptionFilter,
  listenCompleteResult,
  listenSseResponse,
  parseSseJson,
  parseSubscriptionFilter,
  SUBSCRIPTION_ID_META,
  waitMs,
} from "@/app/api/_shared/mcp-subscriptions";

describe("subscription filter honoring", () => {
  it("requires notifications and drops types the server does not advertise", () => {
    expect(parseSubscriptionFilter({})).toEqual({ error: "notifications is required" });
    const parsed = parseSubscriptionFilter({
      notifications: {
        toolsListChanged: true,
        promptsListChanged: true,
        resourcesListChanged: true,
        resourceSubscriptions: ["playbook://g/memory", "file:///etc/passwd", "playbook://g/memory"],
      },
    });
    if ("error" in parsed) throw new Error(parsed.error);
    expect(honorSubscriptionFilter(parsed.filter, { toolsListChanged: true }, (uri) => uri.startsWith("playbook://")))
      .toEqual({ toolsListChanged: true });
    expect(honorSubscriptionFilter(parsed.filter, { toolsListChanged: true, resourcesListChanged: true, resourceSubscribe: true }, (uri) => uri.startsWith("playbook://")))
      .toEqual({
        toolsListChanged: true,
        resourcesListChanged: true,
        resourceSubscriptions: ["playbook://g/memory"],
      });
  });
});

describe("listen snapshot diffs", () => {
  it("emits only the opted-in notification types, tagged with the listen id", () => {
    const events = diffListenSnapshots(7, {
      toolsListChanged: true,
      resourceSubscriptions: ["playbook://g/memory"],
    }, {
      toolsList: "a",
      promptsList: "p1",
      resourcesList: "r1",
      resources: { "playbook://g/memory": "1", "playbook://g/canvas": "x" },
    }, {
      toolsList: "b",
      promptsList: "p2",
      resourcesList: "r2",
      resources: { "playbook://g/memory": "2", "playbook://g/canvas": "y" },
    });
    expect(events).toEqual([
      {
        jsonrpc: "2.0",
        method: "notifications/tools/list_changed",
        params: { _meta: { [SUBSCRIPTION_ID_META]: 7 } },
      },
      {
        jsonrpc: "2.0",
        method: "notifications/resources/updated",
        params: { _meta: { [SUBSCRIPTION_ID_META]: 7 }, uri: "playbook://g/memory" },
      },
    ]);
  });
});

describe("listen SSE stream", () => {
  it("acks first, then diffs, then a graceful complete", async () => {
    let generation = 0;
    // A fake clock and an instant wait: on a busy runner the real 40ms budget
    // could be spent before the first poll, and no diff would be sent.
    let clock = 0;
    const response = listenSseResponse({
      id: 1,
      honored: { toolsListChanged: true },
      maxMs: 40,
      intervalMs: 10,
      keepaliveMs: 1_000,
      now: () => clock,
      wait: async () => { clock += 10; },
      snapshot: async () => ({ toolsList: generation++ === 0 ? "before" : "after" }),
    });
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    expect(response.headers.get("X-Accel-Buffering")).toBe("no");
    const messages = parseSseJson(await response.text()) as Array<{ method?: string; result?: { resultType?: string } }>;
    expect(messages[0]).toEqual(acknowledgedNotification(1, { toolsListChanged: true }));
    expect(messages.some((message) => message.method === "notifications/tools/list_changed")).toBe(true);
    expect(messages.at(-1)).toEqual(listenCompleteResult(1));
  });

  it("wakes a wait from the in-process bus", async () => {
    const started = Date.now();
    const waiting = waitMs(5_000, undefined, true);
    queueMicrotask(() => emitMcpChange({ tools: true }));
    await waiting;
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});
