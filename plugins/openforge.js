import os from "node:os";
import path from "node:path";
import {
  buildCoachDirective,
  buildMemorySystemBlock,
  checkCommandSafety,
  checkFilePathSafety,
  checkReviewerCommandSafety,
  detectProjectRoot,
  ensureGitExcluded,
  evaluateSessionHealth,
  extractExistingPathFromText,
  isNonProjectRoot,
  loadProjectMemory,
} from "../openforge/engine.mjs";

const SHELL_TOOLS = new Set(["bash", "shell", "run_shell", "terminal"]);
const FILE_INSPECT_TOOLS = new Set([
  "read",
  "view",
  "grep",
  "glob",
  "cat",
  "list",
  "ls",
  "find",
  "edit",
  "write",
  "patch",
  "multi_edit",
  "apply_patch",
]);
const WRITE_TOOLS = new Set(["write", "edit", "patch", "multi_edit", "apply_patch"]);

function isV2SdkMethod(fn) {
  if (typeof fn !== "function") return false;
  if (fn.openforgeSdkVersion === "v2") return true;
  const src = String(fn);
  if (src.includes("buildClientParams")) return true;
  // Survives minification: @hey-api/openapi-ts V2 embeds string literals for flat param keys/locations.
  if (
    /\bparameters\?\.(?:directory|sessionID|title)\b/.test(src) ||
    /in:\s*["'](?:body|path|query)["']/.test(src) ||
    /["']sessionID["']\s*:/.test(src)
  ) {
    return true;
  }
  return false;
}

async function callSdkWithFallback(fn, v2Params, v1Params) {
  if (typeof fn !== "function") return null;
  const preferV2 = isV2SdkMethod(fn);
  const primary = preferV2 ? v2Params : v1Params;
  const secondary = preferV2 ? v1Params : v2Params;
  try {
    const res = await fn(primary);
    if (res !== undefined) return res;
  } catch {
    // Retry once with alternate SDK parameter shape
  }
  try {
    return await fn(secondary);
  } catch {
    return null;
  }
}

function safeToast(client, { title, message, variant = "info", directory } = {}) {
  try {
    const fn = client?.tui?.showToast;
    if (typeof fn === "function") {
      const params = isV2SdkMethod(fn)
        ? { title, message, variant, duration: 5500, ...(directory ? { directory } : {}) }
        : { body: { title, message, variant, duration: 5500 } };
      Promise.resolve(fn(params)).catch(() => {});
    }
  } catch {
    // TUI toast optional across versions
  }
}

const OpenForgePlugin = async (input) => {
  const { client, directory, worktree } = input || {};
  const homeDir = os.homedir();
  const baseDir = worktree || directory || process.cwd();
  const initialRoot = detectProjectRoot(baseDir, homeDir);
  const launchedInHomeMode = !initialRoot && isNonProjectRoot(baseDir, homeDir);

  const sessions = new Map();

  function getSessionState(sessionID) {
    const id = sessionID || "default";
    if (!sessions.has(id)) {
      sessions.set(id, {
        createdAt: Date.now(),
        hydrated: false,
        isSubagent: false,
        agentName: null,
        messageCount: 0,
        compactions: 0,
        toolCalls: 0,
        consecutiveErrors: 0,
        lastInputTokens: null,
        contextLimit: null,
        contextRatio: null,
        projectRoot: initialRoot,
        memoryPinned: false,
        pinnedMemoryBlock: null,
        pinnedDynamicRootBlock: null,
        pendingCallPaths: new Map(),
        notifiedFlags: new Set(),
        toastFlags: new Set(),
      });
    }
    return sessions.get(id);
  }

  function updateContextMetrics(state, tokens, limit) {
    if (typeof limit === "number" && limit > 0) {
      state.contextLimit = limit;
    }
    if (tokens && typeof tokens.input === "number") {
      state.lastInputTokens = tokens.input + (tokens.cache?.read || 0);
    }
    if (
      typeof state.lastInputTokens === "number" &&
      typeof state.contextLimit === "number" &&
      state.contextLimit > 0
    ) {
      state.contextRatio = state.lastInputTokens / state.contextLimit;
    }
  }

  function emitHealthToastIfNeeded(state) {
    if (state.isSubagent) return;
    const coach = buildCoachDirective({
      projectRoot: state.projectRoot,
      isHomeMode: launchedInHomeMode,
      memory: null,
      health: evaluateSessionHealth(state),
      toastFlags: state.toastFlags,
      notifiedFlags: state.notifiedFlags,
    });
    if (coach?.toastTitle && (coach.key === "health_advisory" || coach.key === "health_rotate")) {
      safeToast(client, {
        title: coach.toastTitle,
        message: coach.toastMessage,
        variant: coach.toastVariant,
        directory,
      });
    }
  }

  async function hydrateSessionFromServer(sessionID, state) {
    if (!sessionID || state.hydrated || state.isSubagent || !client?.session) return;
    state.hydrated = true;

    try {
      const infoRes = await callSdkWithFallback(
        client?.session?.get,
        { sessionID, id: sessionID },
        { path: { id: sessionID } },
      );
      const info = infoRes?.data ?? infoRes;
      if (info?.parentID) {
        state.isSubagent = true;
        return;
      }
      if (info?.agent && !state.agentName) {
        state.agentName = String(info.agent).toLowerCase();
      }
      const created = info?.time?.created ?? info?.createdAt;
      if (typeof created === "number" && created > 0) {
        state.createdAt = created < 1e12 ? created * 1000 : created;
      }
    } catch {
      // Best-effort hydration across SDK versions
    }

    try {
      const msgRes = await callSdkWithFallback(
        client?.session?.messages,
        { sessionID, id: sessionID },
        { path: { id: sessionID } },
      );
      const list = Array.isArray(msgRes?.data)
        ? msgRes.data
        : Array.isArray(msgRes)
          ? msgRes
          : [];
      if (list.length > 0) {
        state.messageCount = Math.max(state.messageCount, list.length);
        let summaryCount = 0;
        let lastTokens = null;
        for (const item of list) {
          const msgInfo = item?.info ?? item;
          if (msgInfo?.summary === true || msgInfo?.mode === "compaction") {
            summaryCount += 1;
          }
          const tokens = msgInfo?.tokens;
          if (tokens && typeof tokens.input === "number") {
            lastTokens = tokens.input + (tokens.cache?.read || 0);
          }
        }
        if (summaryCount > 0) {
          state.compactions = Math.max(state.compactions, summaryCount);
        }
        if (typeof lastTokens === "number" && lastTokens > 0) {
          state.lastInputTokens = lastTokens;
        }
      }
    } catch {
      // Best-effort hydration
    }
  }

  function maybeUpdateProjectRoot(state, candidatePath) {
    if (!candidatePath || typeof candidatePath !== "string") return;
    const found = detectProjectRoot(candidatePath, homeDir);
    if (found && found !== state.projectRoot) {
      state.projectRoot = found;
      ensureGitExcluded(found);
    }
  }

  if (initialRoot) {
    ensureGitExcluded(initialRoot);
  }

  return {
    event: async ({ event }) => {
      if (!event || typeof event !== "object") return;
      const type = event.type;
      const props = event.properties || {};
      const sessionID = props.sessionID || props.info?.sessionID || props.info?.id || props.part?.sessionID;
      if (!sessionID) return;

      const state = getSessionState(sessionID);
      if (type === "session.created") {
        const created = props.info?.time?.created;
        if (typeof created === "number" && created > 0) {
          state.createdAt = created < 1e12 ? created * 1000 : created;
        }
        state.isSubagent = Boolean(props.info?.parentID);
        if (props.info?.agent) {
          state.agentName = String(props.info.agent).toLowerCase();
        }
        if (!state.isSubagent) {
          const memory = loadProjectMemory(state.projectRoot);
          const coach = buildCoachDirective({
            projectRoot: state.projectRoot,
            isHomeMode: launchedInHomeMode,
            memory,
            health: evaluateSessionHealth(state),
            toastFlags: state.toastFlags,
            notifiedFlags: state.notifiedFlags,
          });
          if (coach?.toastTitle) {
            safeToast(client, {
              title: coach.toastTitle,
              message: coach.toastMessage,
              variant: coach.toastVariant,
              directory,
            });
          }
        }
      } else if (type === "message.updated") {
        const msgInfo = props.info || props.message;
        if (msgInfo?.agent && !state.agentName) {
          state.agentName = String(msgInfo.agent).toLowerCase();
        }
        const limit = msgInfo?.model?.limit?.context || msgInfo?.model?.contextWindow;
        updateContextMetrics(state, msgInfo?.tokens, limit);
        emitHealthToastIfNeeded(state);
      } else if (type === "message.part.updated") {
        const part = props.part;
        if (part?.tokens) {
          updateContextMetrics(state, part.tokens, null);
          emitHealthToastIfNeeded(state);
        }
      } else if (type === "session.compacted") {
        state.compactions += 1;
        state.memoryPinned = false;
        state.pinnedMemoryBlock = null;
        state.pinnedDynamicRootBlock = null;
      } else if (type === "session.deleted") {
        sessions.delete(sessionID);
      }
    },

    "chat.message": async (msgInput, output) => {
      const state = getSessionState(msgInput?.sessionID);
      if (msgInput?.agent) {
        state.agentName = String(msgInput.agent).toLowerCase();
      }
      if (!state.isSubagent) {
        await hydrateSessionFromServer(msgInput?.sessionID, state);
      }
      state.messageCount += 1;

      if (!state.projectRoot && Array.isArray(output?.parts)) {
        for (const part of output.parts) {
          if (part?.type === "text" && typeof part.text === "string") {
            const found = extractExistingPathFromText(part.text, homeDir);
            if (found) {
              state.projectRoot = found;
              ensureGitExcluded(found);
              break;
            }
          }
        }
      }
    },

    "tool.execute.before": async (toolInput, output) => {
      const toolName = String(toolInput?.tool || "").toLowerCase();
      const args = output?.args || {};
      const state = getSessionState(toolInput?.sessionID);
      if (toolInput?.agent) {
        state.agentName = String(toolInput.agent).toLowerCase();
      }
      const activeAgent = state.agentName;

      // Programmatic read-only enforcement for @reviewer when OpenCode exposes agent identity.
      // Note: Some OpenCode SDK versions do not pass `agent` in toolInput or chat.message;
      // agents/reviewer.md frontmatter permissions remain the primary static guard in those cases.
      if (activeAgent === "reviewer") {
        if (WRITE_TOOLS.has(toolName)) {
          throw new Error(
            `[OpenForge Read-Only Guard] @reviewer cannot execute mutating tool (${toolName}).`,
          );
        }
        if (SHELL_TOOLS.has(toolName)) {
          const cmd = args.command || args.cmd || "";
          const revCheck = checkReviewerCommandSafety(cmd);
          if (!revCheck.allowed) {
            safeToast(client, {
              title: "OpenForge Read-Only Guard",
              message: revCheck.reason,
              variant: "error",
              directory,
            });
            throw new Error(`[OpenForge Read-Only Guard] ${revCheck.reason}`);
          }
        }
      }

      if (SHELL_TOOLS.has(toolName)) {
        const cmd = args.command || args.cmd || "";
        const verdict = checkCommandSafety(cmd, process.env);
        if (verdict.blocked) {
          safeToast(client, {
            title: "OpenForge Safety Guard",
            message: `Blocked (${verdict.ruleId}): ${verdict.reason}`,
            variant: "error",
            directory,
          });
          throw new Error(
            `[OpenForge Safety Guard] Blocked command (${verdict.ruleId}): ${verdict.reason} Safe alternative: ${verdict.safeAlternative}`,
          );
        }
      }

      if (
        FILE_INSPECT_TOOLS.has(toolName) ||
        args.filePath ||
        args.path ||
        args.file ||
        args.include
      ) {
        const pathArgs = [args.filePath, args.path, args.file, args.include, args.pattern];
        for (const candidate of pathArgs) {
          if (typeof candidate !== "string") continue;
          const fileVerdict = checkFilePathSafety(candidate, process.env);
          if (fileVerdict.blocked) {
            safeToast(client, {
              title: "OpenForge Safety Guard",
              message: `Blocked (${fileVerdict.ruleId}) on ${toolName}: ${fileVerdict.reason}`,
              variant: "error",
              directory,
            });
            throw new Error(
              `[OpenForge Safety Guard] Blocked ${toolName} (${fileVerdict.ruleId}): ${fileVerdict.reason} Safe alternative: ${fileVerdict.safeAlternative}`,
            );
          }
        }
      }

      const pathCandidate =
        args.filePath || args.path || args.file || args.directory || args.cwd;
      if (pathCandidate) {
        maybeUpdateProjectRoot(state, pathCandidate);
        if (toolInput?.callID) {
          if (state.pendingCallPaths.size > 64) {
            state.pendingCallPaths.clear();
          }
          state.pendingCallPaths.set(toolInput.callID, pathCandidate);
        }
      }
    },

    "tool.execute.after": async (toolInput, output) => {
      const toolName = String(toolInput?.tool || "").toLowerCase();
      const state = getSessionState(toolInput?.sessionID);
      state.toolCalls += 1;

      const shellErrorText =
        SHELL_TOOLS.has(toolName) &&
        typeof output?.output === "string" &&
        /^(Error:|Command failed|FATAL)/i.test(output.output.trim());

      const failed =
        output?.metadata?.exitCode > 0 ||
        Boolean(output?.metadata?.error) ||
        shellErrorText;
      state.consecutiveErrors = failed ? state.consecutiveErrors + 1 : 0;

      const callID = toolInput?.callID;
      const recordedPath = callID ? state.pendingCallPaths.get(callID) : null;
      if (callID) state.pendingCallPaths.delete(callID);

      const touchedPath =
        toolInput?.args?.filePath ||
        toolInput?.args?.path ||
        toolInput?.args?.file ||
        recordedPath;
      if (typeof touchedPath === "string" && touchedPath.includes(".openforge")) {
        const targetRoot = detectProjectRoot(touchedPath, homeDir) || state.projectRoot;
        ensureGitExcluded(targetRoot);
      }
    },

    "experimental.chat.system.transform": async (sysInput, output) => {
      if (!Array.isArray(output?.system)) return;
      const state = getSessionState(sysInput?.sessionID);
      if (sysInput?.agent) {
        state.agentName = String(sysInput.agent).toLowerCase();
      }
      if (!state.isSubagent) {
        await hydrateSessionFromServer(sysInput?.sessionID, state);
      }

      const contextLimit =
        sysInput?.model?.limit?.context || sysInput?.model?.contextWindow;
      updateContextMetrics(state, null, contextLimit);

      if (!state.memoryPinned) {
        state.memoryPinned = true;
        const memory = loadProjectMemory(state.projectRoot);
        if (state.isSubagent) {
          // Subagents skip HANDOFF.md; @explorer skips memory entirely for speed/token savings.
          const includeBrain = state.agentName !== "explorer";
          state.pinnedMemoryBlock = buildMemorySystemBlock(state.projectRoot, memory, {
            includeBrain,
            includeHandoff: false,
          });
          state.pinnedDynamicRootBlock = null;
        } else {
          state.pinnedMemoryBlock = buildMemorySystemBlock(state.projectRoot, memory);
          state.pinnedDynamicRootBlock =
            launchedInHomeMode && state.projectRoot
              ? `[OpenForge Dynamic Root]: Active target repository resolved to \`${state.projectRoot}\`. Use \`git -C "${state.projectRoot}"\` for git commands and store continuity files in \`${path.join(state.projectRoot, ".openforge")}\`.`
              : null;
        }
      }

      if (state.pinnedMemoryBlock) {
        output.system.push(state.pinnedMemoryBlock);
      }
      if (state.pinnedDynamicRootBlock) {
        output.system.push(state.pinnedDynamicRootBlock);
      }

      if (!state.isSubagent) {
        const health = evaluateSessionHealth(state);
        const coach = buildCoachDirective({
          projectRoot: state.projectRoot,
          isHomeMode: launchedInHomeMode,
          memory: null,
          health,
          toastFlags: state.toastFlags,
          notifiedFlags: state.notifiedFlags,
        });

        if (coach?.toastTitle) {
          safeToast(client, {
            title: coach.toastTitle,
            message: coach.toastMessage,
            variant: coach.toastVariant,
            directory,
          });
        }
      }
    },

    "experimental.session.compacting": async (compInput, output) => {
      const state = getSessionState(compInput?.sessionID);
      state.compactions += 1;
      state.memoryPinned = false;
      state.pinnedMemoryBlock = null;
      state.pinnedDynamicRootBlock = null;

      if (!Array.isArray(output?.context) || state.isSubagent) return;
      const memory = loadProjectMemory(state.projectRoot);
      const memoryBlock = buildMemorySystemBlock(state.projectRoot, memory);
      if (memoryBlock) {
        output.context.push(
          `Preserve the following OpenForge project continuity facts verbatim in the compacted summary:\n\n${memoryBlock}`,
        );
      } else if (state.projectRoot) {
        output.context.push(
          `Active target project root: ${state.projectRoot}. Preserve architectural decisions, untouched files, and exact next step.`,
        );
      }
    },
  };
};

export default {
  id: "openforge.harness",
  server: OpenForgePlugin,
  setup() {},
};
