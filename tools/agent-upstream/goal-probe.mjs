// Probe: what an agent's own goal command (`/goal`) does behind Codync, and on the agent's own protocol. It reports
// what happened (console, one JSON line a phase) and never fails on it.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { markOf, shellCall, textOf, toolCall } from "./model.mjs";

const NAME = "goal";
const MARK = markOf(NAME);
const FREE = { claude: "bypassPermissions", codex: "agent-full-access" };
const seen = [];
const at0 = Date.now();
const now = () => Math.round((Date.now() - at0) / 100) / 10;
const said = {};

/** Whether `request` is the agent's own check of the goal, not a step towards it. */
const checks = (request) => /stop-condition hook|stopping condition been satisfied|goal (evaluator|judge|verifier)|evaluat\w+ whether|judge whether/iu.test(request.messages.map((m) => textOf(m.content)).join("\n").slice(0, 400_000)) && !(request.tools ?? []).some((t) => /bash|shell|exec|terminal|command/iu.test(t.function.name));

function answer(request, { mark }) {
  const n = (said[mark] ??= { steps: 0, checks: 0 });
  const tools = (request.tools ?? []).map((t) => t.function.name);
  const last = request.messages.at(-1);
  const note = (kind) => seen.push({ at: now(), mark, kind, last: `${last?.role}: ${textOf(last?.content).slice(-160)}` });
  if (checks(request)) {
    n.checks += 1;
    const met = mark.endsWith("-RUN") && n.checks >= 3;
    note(`check ${n.checks} -> ${met ? "met" : "not met"}`);
    return { content: JSON.stringify({ parts: [], failing: "none", ok: met, done: met, met, verdict: met ? "done" : "continue", reason: met ? "all steps are there" : "one more step is missing" }) };
  }
  if (!tools.length) return note("no tools"), { content: "ok" };
  if (mark.endsWith("-PING")) return note("ping"), { content: "pong" };
  if (last?.role === "tool") {
    n.steps += 1;
    note(`step ${n.steps}`);
    return { content: `step ${n.steps} done` };
  }
  const has = (re) => tools.some((t) => re.test(t));
  if (has(/^create_goal$/u) && !n.created) {
    n.created = true;
    note("create_goal");
    return toolCall(request, /^create_goal$/u, { objective: `${mark} write three steps` });
  }
  if (mark.endsWith("-RUN") && n.steps >= 3) {
    const finish = [/^update_goal$/u, /^(goal_complete|complete_goal|task_complete|attempt_completion)$/u].find(has);
    if (finish && !n.finished) {
      n.finished = true;
      note(`finish ${finish}`);
      return toolCall(request, finish, finish.test("update_goal") ? { status: "complete" } : { summary: "all steps are there", result: "all steps are there" });
    }
    if (n.finished) return note("after finish"), { content: "goal finished" };
  }
  note("tool");
  return shellCall(request, "echo step");
}

const report = (phase, data) => console.log(`GOAL-PROBE ${JSON.stringify({ phase, ...data })}`);

const LAUNCH = {
  copilot: ["copilot", ["--acp", "--stdio"]],
  qwen: ["qwen", ["--acp"]],
  dsh: ["dsh", ["--profile", "acp"]],
  opencode: ["opencode", ["acp"]],
  kilo: ["kilo", ["acp"]],
};
const EVENTS = ["assistant.usage", "assistant.turn_start", "assistant.turn_end", "session.idle", "session.autopilot_stopped", "session.autopilot_objective_changed", "session.mode_changed", "abort", "user.message", "session.error"];

/** The agent's own protocol between prompts, with no Codync in between: one goal, a cancel, a message, then a second one. */
async function run(t) {
  const [command, args] = LAUNCH[t.backend];
  report("version", { backend: t.backend, version: spawnSync(command, ["--version"], { env: t.env, encoding: "utf8", timeout: 60_000 }).stdout?.trim() });
  const cwd = path.join(t.home, "wire");
  mkdirSync(cwd, { recursive: true });
  const lines = [];
  const say = (text) => { lines.push(`${now()} [${seen.length}] ${text}`); console.log(`WIRE ${lines.at(-1)}`); };
  const child = spawn(command, args, { cwd, env: t.env, stdio: ["pipe", "pipe", "pipe"] });
  child.on("error", (e) => say(e.message));
  let err = "";
  child.stderr.on("data", (d) => (err += d));
  const write = (o) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...o })}\n`);
  const waiting = new Map();
  let next = 1;
  const call = (method, params) => new Promise((done) => { const id = next++; waiting.set(id, done); write({ id, method, params }); });
  createInterface({ input: child.stdout }).on("line", (l) => {
    let m;
    try { m = JSON.parse(l); } catch { return; }
    if (m.id !== undefined && !m.method) return waiting.get(m.id)?.(m.error ? { error: m.error } : m.result);
    const u = m.params?.update;
    if (u?.sessionUpdate === "available_commands_update" || u?.sessionUpdate === "config_option_update") return;
    say(`${m.id === undefined ? "" : "REQUEST "}${m.method} ${JSON.stringify(u ?? m.params).slice(0, 420)}`);
    if (m.id === undefined) return;
    const allow = m.params?.options?.find((o) => /allow/u.test(o.kind));
    if (allow) write({ id: m.id, result: { outcome: { outcome: "selected", optionId: allow.optionId } } });
    else write({ id: m.id, error: { code: -32601, message: "Method not found" } });
  });
  const init = await call("initialize", { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false, _meta: { "github.com/copilot": { events: EVENTS } } }, clientInfo: { name: "codync", version: "1" } });
  say(`initialize ${JSON.stringify(init).slice(0, 900)}`);
  const { sessionId } = await call("session/new", { cwd, mcpServers: [] });
  const prompt = async (text) => {
    say(`-- prompt ${text}`);
    const answer = await Promise.race([call("session/prompt", { sessionId, prompt: [{ type: "text", text }] }), t.sleep(30_000)]); // sleep-ok: the deadline of the race, not a wait.
    say(`-- answered ${JSON.stringify(answer)}`);
  };
  const idleFor = (ms) => t.sleep(ms); // sleep-ok: the window in which the agent is watched for turns nobody asked for; no event marks that none comes.
  await prompt(`${MARK}-PING: hello`);
  await prompt(`/goal ${MARK}-RUN write three steps`);
  await idleFor(15_000);
  await prompt(`/goal ${MARK}-STOP write steps for ever`);
  await idleFor(6000);
  say("-- cancel");
  write({ method: "session/cancel", params: { sessionId } });
  await idleFor(8000);
  await prompt(`${MARK}-PING: are you there?`);
  await idleFor(8000);
  say("-- cancel");
  write({ method: "session/cancel", params: { sessionId } });
  await idleFor(4000);
  child.kill();
  report("stderr", { err: err.slice(-1500) });
  return "reported (WIRE lines)";
}

export const goal = { name: NAME, model: answer, latency: { latency: 60, chunkSize: 8 }, run };
