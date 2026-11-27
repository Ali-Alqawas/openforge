import os from "node:os";
import path from "node:path";
import {
  buildCoachDirective,
  buildMemorySystemBlock,
  checkCommandSafety,
  detectProjectRoot,
  ensureGitExcluded,
  evaluateSessionHealth,
  extractExistingPathFromText,
  isNonProjectRoot,
  loadProjectMemory,
} from "../openforge/engine.mjs";

const SHELL_TOOLS = new Set(["bash", "shell", "run_shell", "terminal"]);

function isV2SdkMethod(fn) {
  return typeof fn === "function" && String(fn).includes("buildClientParams");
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
        messageCount: 0,
        compactions: 0,
        toolCalls: 0,
        consecutiveErrors: 0,
        contextRatio: null,
        projectRoot: initialRoot,
        notifiedFlags: new Set(),
        toastFlags: new Set(),
      });
    }
    return sessions.get(id);
  }

  async function hydrateSessionFromServer(sessionID, state) {
    if (!sessionID || state.hydrated || !client?.session) return;
    state.hydrated = true;

    try {
      const getFn = client?.session?.get;
      const getParams = isV2SdkMethod(getFn)
        ? { sessionID, id: sessionID }
        : { path: { id: sessionID } };
      const infoRes = await getFn?.(getParams);
      const info = infoRes?.data ?? infoRes;
      const created = info?.time?.created ?? info?.createdAt;
      if (typeof created === "number" && created > 0) {
        state.createdAt = created < 1e12 ? created * 1000 : created;
      }
    } catch {
      // Best-effort hydration across SDK versions
    }

    try {
      const messagesFn = client?.session?.messages;
      const msgParams = isV2SdkMethod(messagesFn)
        ? { sessionID, id: sessionID }
        : { path: { id: sessionID } };
      const msgRes = await messagesFn?.(msgParams);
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
      const sessionID = props.sessionID || props.info?.id;
      if (!sessionID) return;

      const state = getSessionState(sessionID);
      if (type === "session.created") {
        const created = props.info?.time?.created;
        if (typeof created === "number" && created > 0) {
          state.createdAt = created < 1e12 ? created * 1000 : created;
        }
        // Subagents share the parent conversation; only the main session announces itself.
        if (!props.info?.parentID) {
          const memory = loadProjectMemory(state.projectRoot);
          const coach = buildCoachDirective({
            projectRoot: state.projectRoot,
            isHomeMode: launchedInHomeMode,
            memory,
            health: evaluateSessionHealth(state),
            toastFlags: state.toastFlags,
            // Toast fires now, before the first message; inline note is deferred to system.transform.
            notifiedFlags: new Set(),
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
      } else if (type === "session.compacted") {
        state.compactions += 1;
      } else if (type === "session.deleted") {
        sessions.delete(sessionID);
      }
    },

    "chat.message": async (msgInput, output) => {
      const state = getSessionState(msgInput?.sessionID);
      await hydrateSessionFromServer(msgInput?.sessionID, state);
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

      const pathCandidate =
        args.filePath || args.path || args.file || args.directory || args.cwd;
      if (pathCandidate) {
        maybeUpdateProjectRoot(state, pathCandidate);
      }
    },

    "tool.execute.after": async (toolInput, output) => {
      const state = getSessionState(toolInput?.sessionID);
      state.toolCalls += 1;

      const failed =
        output?.metadata?.exitCode > 0 ||
        output?.metadata?.error ||
        (typeof output?.output === "string" &&
          /^(Error:|Command failed|FATAL)/i.test(output.output.trim()));
      state.consecutiveErrors = failed ? state.consecutiveErrors + 1 : 0;

      const touchedPath =
        toolInput?.args?.filePath || toolInput?.args?.path || toolInput?.args?.file;
      if (typeof touchedPath === "string" && touchedPath.includes(".openforge")) {
        const targetRoot = detectProjectRoot(touchedPath, homeDir) || state.projectRoot;
        ensureGitExcluded(targetRoot);
      }
    },

    "experimental.chat.system.transform": async (sysInput, output) => {
      if (!Array.isArray(output?.system)) return;
      const state = getSessionState(sysInput?.sessionID);
      await hydrateSessionFromServer(sysInput?.sessionID, state);

      const contextLimit =
        sysInput?.model?.limit?.context || sysInput?.model?.contextWindow;
      if (
        typeof state.lastInputTokens === "number" &&
        typeof contextLimit === "number" &&
        contextLimit > 0
      ) {
        state.contextRatio = state.lastInputTokens / contextLimit;
      }

      const memory = loadProjectMemory(state.projectRoot);
      const memoryBlock = buildMemorySystemBlock(state.projectRoot, memory);
      if (memoryBlock) {
        output.system.push(memoryBlock);
      }

      if (launchedInHomeMode && state.projectRoot) {
        output.system.push(
          `[OpenForge Dynamic Root]: Active target repository resolved to \`${state.projectRoot}\`. Use \`git -C "${state.projectRoot}"\` for git commands and store continuity files in \`${path.join(state.projectRoot, ".openforge")}\`.`,
        );
      }

      const health = evaluateSessionHealth(state);
      const coach = buildCoachDirective({
        projectRoot: state.projectRoot,
        isHomeMode: launchedInHomeMode,
        memory,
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
      if (coach?.systemNote) {
        output.system.push(coach.systemNote);
      }
    },

    "experimental.session.compacting": async (compInput, output) => {
      const state = getSessionState(compInput?.sessionID);
      state.compactions += 1;

      if (!Array.isArray(output?.context)) return;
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
