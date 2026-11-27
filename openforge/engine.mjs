import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PROJECT_MARKERS = [
  ".openforge",
  "pnpm-workspace.yaml",
  "package.json",
  "pubspec.yaml",
  "pyproject.toml",
  "manage.py",
  "go.mod",
  "Cargo.toml",
  "composer.json",
  "docker-compose.yml",
  "docker-compose.yaml",
];

const SAFETY_RULES = [
  {
    id: "git-force-push",
    pattern:
      /\bgit\s+(?:(?:-C|--git-dir|--work-tree)\s+\S+\s+)*push\b[^|;&\n]*(?:\s--force(?!-with-lease)(?:\s|$)|\s-f(?:\s|$))/i,
    reason: "Force pushing can overwrite remote history.",
    safeAlternative: "Use regular `git push` or ask the user to run `--force-with-lease` manually.",
  },
  {
    id: "git-reset-hard",
    pattern: /\bgit\s+(?:(?:-C|--git-dir|--work-tree)\s+\S+\s+)*reset\b[^|;&\n]*--hard\b/i,
    reason: "`git reset --hard` permanently destroys uncommitted local changes.",
    safeAlternative: "Use `git stash` or revert a single intended file after user confirmation.",
  },
  {
    id: "git-clean-force",
    pattern: /\bgit\s+(?:(?:-C|--git-dir|--work-tree)\s+\S+\s+)*clean\b[^|;&\n]*\s-[a-z]*f[a-z]*(?:\s|$)/i,
    reason: "`git clean -f` permanently deletes untracked files.",
    safeAlternative: "Inspect with `git clean -n` first and delete only specific files with approval.",
  },
  {
    id: "docker-down-volumes",
    pattern: /\bdocker(?:\s+compose|-compose)\b[^|;&\n]*\bdown\b[^|;&\n]*(?:\s-v\b|\s--volumes\b)/i,
    reason: "`docker compose down -v` destroys database volumes and live data.",
    safeAlternative: "Use `docker compose up -d --build --no-deps <service>` for safe updates.",
  },
  {
    id: "docker-volume-prune",
    pattern: /\bdocker\s+(?:system|volume)\s+prune\b/i,
    reason: "Pruning Docker volumes can wipe live data.",
    safeAlternative: "Inspect unused resources manually outside automated agent runs.",
  },
  {
    id: "rm-rf-catastrophic",
    pattern:
      /\brm\s+(?:-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)[a-z]*\s+(?:\/(?:\s|$|\*)|~(?:\/)?(?:\s|$)|\$HOME(?:\/)?(?:\s|$)|\.\s*$)/i,
    reason: "Catastrophic recursive deletion targeting root, home, or entire working directory.",
    safeAlternative: "Delete only explicit, verified build/temp paths inside the project.",
  },
  {
    id: "env-secret-dump",
    pattern:
      /\b(?:cat|head|tail|less|more)\b[^|;&\n]*(?:^|[\s/"'])\.env(?:\.(?!example\b|sample\b|template\b|dist\b)[a-z0-9_-]+)?(?=$|[\s"'|;&])/i,
    reason: "Reading raw `.env` files exposes secrets into the session transcript.",
    safeAlternative: "Inspect `.env.example` or check variable names only without printing secret values.",
  },
  {
    id: "db-destructive-wipe",
    pattern: /\b(?:drop\s+database|drop\s+schema|prisma\s+migrate\s+reset)\b/i,
    reason: "Destructive database wipe command blocked.",
    safeAlternative: "Never wipe databases automatically; confirm target environment with the user.",
  },
];

export function checkCommandSafety(command, env = process.env) {
  if (!command || typeof command !== "string") {
    return { blocked: false };
  }
  if (env?.OPENFORGE_UNSAFE_ALLOW === "1") {
    return { blocked: false };
  }
  for (const rule of SAFETY_RULES) {
    if (rule.pattern.test(command)) {
      return {
        blocked: true,
        ruleId: rule.id,
        reason: rule.reason,
        safeAlternative: rule.safeAlternative,
      };
    }
  }
  return { blocked: false };
}

export function isNonProjectRoot(dirPath, homeDir = os.homedir()) {
  if (!dirPath) return true;
  const normalized = path.resolve(dirPath);
  const parsed = path.parse(normalized);
  if (normalized === parsed.root) return true;
  if (homeDir && normalized === path.resolve(homeDir)) return true;
  const tmpDir = path.resolve(os.tmpdir());
  if (normalized === tmpDir) return true;
  return false;
}

export function detectProjectRoot(startPath, homeDir = os.homedir()) {
  if (!startPath || typeof startPath !== "string") return null;

  let current;
  try {
    const expanded = startPath.startsWith("~/")
      ? path.join(homeDir, startPath.slice(2))
      : startPath;
    current = path.resolve(expanded);
    if (fs.existsSync(current) && fs.statSync(current).isFile()) {
      current = path.dirname(current);
    } else if (!fs.existsSync(current)) {
      current = path.dirname(current);
    }
  } catch {
    return null;
  }

  let nearestMarker = null;
  let gitRoot = null;
  const resolvedHome = homeDir ? path.resolve(homeDir) : null;

  for (let depth = 0; depth < 25; depth += 1) {
    if (isNonProjectRoot(current, resolvedHome)) break;

    if (fs.existsSync(path.join(current, ".git"))) {
      gitRoot = current;
      break;
    }

    if (!nearestMarker) {
      for (const marker of PROJECT_MARKERS) {
        if (fs.existsSync(path.join(current, marker))) {
          nearestMarker = current;
          break;
        }
      }
    }

    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  return gitRoot || nearestMarker;
}

export function extractExistingPathFromText(text, homeDir = os.homedir()) {
  if (!text || typeof text !== "string") return null;
  const candidates = text.match(/(?:~\/|\/|[A-Za-z]:\\)[^\s"'`<>|;,)]+/g) || [];
  for (const raw of candidates) {
    const cleaned = raw.replace(/[.:!?]+$/, "");
    const expanded = cleaned.startsWith("~/")
      ? path.join(homeDir, cleaned.slice(2))
      : cleaned;
    try {
      if (fs.existsSync(expanded)) {
        const root = detectProjectRoot(expanded, homeDir);
        if (root) return root;
      }
    } catch {
      // Ignore invalid paths
    }
  }
  return null;
}

export function ensureGitExcluded(projectRoot) {
  if (!projectRoot) return false;
  const openforgeDir = path.join(projectRoot, ".openforge");
  if (!fs.existsSync(openforgeDir)) return false;

  const gitPath = path.join(projectRoot, ".git");
  try {
    if (!fs.existsSync(gitPath) || !fs.statSync(gitPath).isDirectory()) {
      return false;
    }
    const infoDir = path.join(gitPath, "info");
    const excludeFile = path.join(infoDir, "exclude");
    fs.mkdirSync(infoDir, { recursive: true });
    const existing = fs.existsSync(excludeFile)
      ? fs.readFileSync(excludeFile, "utf8")
      : "";
    if (/^\.openforge\/?$/m.test(existing)) {
      return true;
    }
    const prefix = existing.length > 0 && !existing.endsWith("\n") ? "\n" : "";
    fs.appendFileSync(
      excludeFile,
      `${prefix}# OpenForge local session memory (untracked)\n.openforge/\n`,
      "utf8",
    );
    return true;
  } catch {
    return false;
  }
}

function readCappedFile(filePath, maxChars) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8").trim();
    if (!raw) return null;
    if (raw.length <= maxChars) return raw;
    return `${raw.slice(0, maxChars)}\n... [truncated by OpenForge to save context]`;
  } catch {
    return null;
  }
}

export function loadProjectMemory(projectRoot, now = Date.now()) {
  if (!projectRoot) {
    return { hasBrain: false, hasHandoff: false, brain: null, handoff: null, handoffAgeHours: null };
  }
  const dir = path.join(projectRoot, ".openforge");
  const brainPath = path.join(dir, "BRAIN.md");
  const handoffPath = path.join(dir, "HANDOFF.md");
  const brain = readCappedFile(brainPath, 6000);
  const handoff = readCappedFile(handoffPath, 5000);
  let handoffAgeHours = null;
  if (handoff) {
    try {
      const mtimeMs = fs.statSync(handoffPath).mtimeMs;
      handoffAgeHours = Math.max(0, (now - mtimeMs) / 3_600_000);
    } catch {
      handoffAgeHours = null;
    }
  }
  return {
    hasBrain: Boolean(brain),
    hasHandoff: Boolean(handoff),
    brain,
    handoff,
    handoffAgeHours,
  };
}

export function evaluateSessionHealth(metrics = {}, now = Date.now()) {
  const {
    createdAt = now,
    messageCount = 0,
    compactions = 0,
    toolCalls = 0,
    consecutiveErrors = 0,
    contextRatio = null,
  } = metrics;

  const ageHours = createdAt ? Math.max(0, (now - createdAt) / 3_600_000) : 0;
  const reasons = [];
  let level = "healthy";

  const promote = (target, reason) => {
    reasons.push(reason);
    if (target === "rotate") {
      level = "rotate";
    } else if (target === "advisory" && level === "healthy") {
      level = "advisory";
    }
  };

  if (ageHours >= 48) {
    promote("rotate", `session age ${Math.floor(ageHours / 24)}d`);
  } else if (ageHours >= 24) {
    promote("advisory", `session age ${Math.round(ageHours)}h`);
  }

  if (compactions >= 2) {
    promote("rotate", `${compactions} compactions`);
  } else if (compactions === 1) {
    promote("advisory", "1 compaction");
  }

  if (typeof contextRatio === "number" && contextRatio >= 0.8) {
    promote("rotate", `context ${Math.round(contextRatio * 100)}%`);
  } else if (typeof contextRatio === "number" && contextRatio >= 0.65) {
    promote("advisory", `context ${Math.round(contextRatio * 100)}%`);
  }

  if (messageCount >= 50) {
    promote("rotate", `${messageCount} messages`);
  } else if (messageCount >= 28) {
    promote("advisory", `${messageCount} messages`);
  }

  if (toolCalls >= 65) {
    promote("rotate", `${toolCalls} tool calls`);
  } else if (toolCalls >= 35) {
    promote("advisory", `${toolCalls} tool calls`);
  }

  if (consecutiveErrors >= 3) {
    promote("rotate", `${consecutiveErrors} consecutive tool errors`);
  }

  return { level, reasons, ageHours };
}

export function buildMemorySystemBlock(projectRoot, memory) {
  if (!projectRoot || (!memory?.hasBrain && !memory?.hasHandoff)) {
    return null;
  }
  const sections = [
    `[OpenForge Session Continuum — Active Project: ${projectRoot}]`,
    "Use this verified project memory silently to maintain continuity. Do not dump it back verbatim.",
  ];
  if (memory.hasBrain) {
    sections.push(`## Project Brain (.openforge/BRAIN.md)\n${memory.brain}`);
  }
  if (memory.hasHandoff) {
    sections.push(`## Latest Handoff (.openforge/HANDOFF.md)\n${memory.handoff}`);
  }
  return sections.join("\n\n");
}

export function buildCoachDirective({
  projectRoot,
  isHomeMode,
  memory,
  health,
  notifiedFlags,
  toastFlags,
}) {
  const noteFlags = notifiedFlags || new Set();
  // Legacy callers pass one shared set; V2 callers keep Toast and inline note independent.
  const shownToastFlags = toastFlags || noteFlags;

  const directive = (key, toast, systemNote) => {
    // Snapshot membership first: legacy callers share one Set for both flags.
    const toastNew = Boolean(toast) && !shownToastFlags.has(key);
    const noteNew = Boolean(systemNote) && !noteFlags.has(key);
    if (!toastNew && !noteNew) return null;

    const result = { key };
    if (toastNew) {
      shownToastFlags.add(key);
      result.toastTitle = toast.title;
      result.toastMessage = toast.message;
      result.toastVariant = toast.variant;
    }
    if (noteNew) {
      noteFlags.add(key);
      result.systemNote = systemNote;
    }
    return result;
  };

  const projectName = projectRoot ? path.basename(projectRoot) : "";

  if (health?.level === "rotate") {
    return directive(
      "health_rotate",
      {
        title: "OpenForge: Time for a Fresh Session",
        variant: "warning",
        message: `Heavy session (${health.reasons.join(", ")}). Run /fresh to save memory and switch cleanly.`,
      },
      `[OpenForge Coach — Show ONCE in user's language at the end of your reply]: Politely inform the user in 1 concise line that this session has grown heavy (${health.reasons.join(", ")}), and recommend running \`/fresh\` so OpenForge saves a clean handoff capsule before switching to a faster new session.`,
    );
  }

  if (health?.level === "advisory") {
    return directive(
      "health_advisory",
      {
        title: "OpenForge: Session Growing Heavy",
        variant: "info",
        message: `Session notice (${health.reasons.join(", ")}). Run /fresh after this step to stay fast.`,
      },
      `[OpenForge Coach — Show ONCE in user's language as a brief 1-line tip at the end]: Mention that this session is getting long (${health.reasons.join(", ")}) and they can run \`/fresh\` after finishing this task to carry full context into a crisp new session.`,
    );
  }

  if (memory?.hasHandoff) {
    return directive(
      "handoff_loaded",
      {
        title: "OpenForge: Project Memory Restored",
        variant: "success",
        message: `Loaded .openforge/HANDOFF.md for ${projectName}.`,
      },
      `[OpenForge Coach — FIRST REPLY ONLY]: As the very first line of your first reply, output exactly one status line in the user's language: "> OpenForge: Project memory and the latest handoff were restored automatically." For Arabic users use exactly: "> OpenForge: تم استعادة ذاكرة المشروع وآخر نقطة توقف تلقائياً." Do not display, quote, or summarize any .openforge file contents.`,
    );
  }

  if (memory?.hasBrain && !memory?.hasHandoff) {
    return directive("brain_loaded", {
      title: "OpenForge: Project Brain Loaded",
      variant: "success",
      message: `Loaded .openforge/BRAIN.md for ${projectName}. Memory stays silent in the system context.`,
    });
  }

  if (projectRoot && !memory?.hasBrain && !memory?.hasHandoff) {
    return directive("project_welcome", {
      title: "OpenForge: Ready for This Project",
      variant: "info",
      message: `OpenForge attached ${projectName}. Run /fresh any time to save continuity memory.`,
    });
  }

  if (isHomeMode && !projectRoot) {
    return directive(
      "home_mode",
      {
        title: "OpenForge: Outside Project Folder",
        variant: "info",
        message: "Mention a project path and OpenForge will auto-attach its memory.",
      },
      `[OpenForge Coach — Show ONCE in user's language if relevant]: Note briefly that OpenCode was launched outside a repository, so OpenForge will protect $HOME and auto-attach the target project's root and memory once a project path is referenced.`,
    );
  }

  return null;
}
