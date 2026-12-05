// src/core/version.ts
export const VERSION = "0.5.0";
export const PACKAGE_NAME = "@openliate/liate";
export const LIATE_SPEC_VERSION = "1.0";

export const PROTOCOL_VERSIONS = {
  liate: "1.0",
  a2a: "1.0",
  otlp: "1.0",
} as const;

export type LiateRuntimeKind =
  | "bun"
  | "deno"
  | "node"
  | "fastly-compute"
  | "cloudflare-workers"
  | "edge-wasm"
  | "unknown";

export interface SemVerParts {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
  build?: string;
  raw: string;
}

export interface LiateRuntimeVersion {
  runtime: LiateRuntimeKind;
  runtimeVersion: string | null;
}

export interface LiateVersionInfo {
  name: string;
  version: string;
  semver: SemVerParts;
  runtime: LiateRuntimeKind;
  runtimeVersion: string | null;
  specVersion: string;
  protocols: typeof PROTOCOL_VERSIONS;
  userAgent: string;
}

const SEMVER_RE =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

const NUMERIC_IDENT_RE = /^(0|[1-9]\d*)$/;

/**
 * Strictly parses a SemVer 2.0.0 string, returning null when malformed.
 */
export function parseSemver(version: string): SemVerParts | null {
  if (typeof version !== "string") return null;
  const trimmed = version.trim();
  const match = SEMVER_RE.exec(trimmed);
  if (!match) return null;

  const prerelease = match[4] ? match[4].split(".") : [];
  for (const id of prerelease) {
    if (/^\d+$/.test(id) && !NUMERIC_IDENT_RE.test(id)) {
      return null;
    }
  }

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease,
    build: match[5],
    raw: trimmed.replace(/^v/, ""),
  };
}

/**
 * Returns true when the provided string is a valid SemVer 2.0.0 identifier.
 */
export function isValidSemver(version: string): boolean {
  return parseSemver(version) !== null;
}

/**
 * Compares two SemVer 2.0.0 strings according to SemVer precedence rules.
 * Returns -1 if a < b, 0 if a === b (ignoring build metadata), or 1 if a > b.
 */
export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const pa = parseSemver(a);
  if (!pa) {
    throw new Error(`[Liate Version Error]: Invalid SemVer string '${a}'.`);
  }
  const pb = parseSemver(b);
  if (!pb) {
    throw new Error(`[Liate Version Error]: Invalid SemVer string '${b}'.`);
  }

  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1;
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1;
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1;

  const aLen = pa.prerelease.length;
  const bLen = pb.prerelease.length;
  if (aLen === 0 && bLen === 0) return 0;
  if (aLen === 0) return 1;
  if (bLen === 0) return -1;

  const count = Math.max(aLen, bLen);
  for (let i = 0; i < count; i++) {
    const ai = pa.prerelease[i];
    const bi = pb.prerelease[i];
    if (ai === undefined) return -1;
    if (bi === undefined) return 1;
    if (ai === bi) continue;

    const aNum = NUMERIC_IDENT_RE.test(ai);
    const bNum = NUMERIC_IDENT_RE.test(bi);
    if (aNum && bNum) {
      return Number(ai) < Number(bi) ? -1 : 1;
    }
    if (aNum !== bNum) {
      return aNum ? -1 : 1;
    }
    return ai < bi ? -1 : 1;
  }

  return 0;
}

/**
 * Checks whether `current` meets or exceeds the specified `minimum` SemVer.
 */
export function satisfiesMinVersion(minimum: string, current: string = VERSION): boolean {
  return compareSemver(current, minimum) >= 0;
}

function matchesComparatorClause(current: string, clause: string): boolean {
  const match = /^(>=|<=|>|<|=|\^|~)?(.+)$/.exec(clause.trim());
  if (!match) {
    throw new Error(`[Liate Version Error]: Invalid version range clause '${clause}'.`);
  }
  const op = match[1] || "=";
  const target = match[2].trim();
  const parsedTarget = parseSemver(target);
  if (!parsedTarget) {
    throw new Error(`[Liate Version Error]: Invalid SemVer in range clause '${clause}'.`);
  }

  const cmp = compareSemver(current, parsedTarget.raw);
  switch (op) {
    case "=":
      return cmp === 0;
    case ">=":
      return cmp >= 0;
    case ">":
      return cmp > 0;
    case "<=":
      return cmp <= 0;
    case "<":
      return cmp < 0;
    case "~": {
      const upper = `${parsedTarget.major}.${parsedTarget.minor + 1}.0`;
      return cmp >= 0 && compareSemver(current, upper) < 0;
    }
    case "^": {
      let upper: string;
      if (parsedTarget.major > 0) {
        upper = `${parsedTarget.major + 1}.0.0`;
      } else if (parsedTarget.minor > 0) {
        upper = `0.${parsedTarget.minor + 1}.0`;
      } else {
        upper = `0.0.${parsedTarget.patch + 1}`;
      }
      return cmp >= 0 && compareSemver(current, upper) < 0;
    }
    default:
      throw new Error(`[Liate Version Error]: Unsupported comparator '${op}'.`);
  }
}

/**
 * Evaluates a SemVer range (`>=0.5.0 <1.0.0`, `^0.5.0`, `~0.5.0`, or `0.5.0`).
 */
export function satisfiesVersionRange(current: string, range: string): boolean {
  if (typeof range !== "string" || !range.trim()) {
    throw new Error("[Liate Version Error]: Version range cannot be empty.");
  }
  const clauses = range
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
  if (clauses.length === 0) {
    throw new Error("[Liate Version Error]: Version range cannot be empty.");
  }
  return clauses.every((clause) => matchesComparatorClause(current, clause));
}

/**
 * Enforces an agent or plugin minimum/range requirement against `current` (defaults to `VERSION`).
 * Plain SemVer values without operators (e.g. `"0.5.0"`) require `current >= "0.5.0"`.
 */
export function assertMinVersion(
  requirement: string,
  subject = "agent",
  current: string = VERSION
): void {
  const trimmed = typeof requirement === "string" ? requirement.trim() : "";
  if (!trimmed) {
    throw new Error(`[Liate Version Error]: Empty version requirement declared for ${subject}.`);
  }

  const hasOperatorOrMulti = /^(>=|<=|>|<|=|\^|~)/.test(trimmed) || /[\s,]/.test(trimmed);
  const ok = hasOperatorOrMulti
    ? satisfiesVersionRange(current, trimmed)
    : satisfiesMinVersion(trimmed, current);

  if (!ok) {
    throw new Error(
      `[Liate Version Error]: ${subject} requires ${PACKAGE_NAME} ${hasOperatorOrMulti ? trimmed : `>=${trimmed}`}, but runtime is v${current}.`
    );
  }
}

/**
 * Detects the active JavaScript / WebAssembly runtime using pure Web-Standard globals.
 */
export function detectRuntimeEnvironment(): LiateRuntimeVersion {
  const g = globalThis as Record<string, any>;

  if (g.Bun && typeof g.Bun.version === "string") {
    return { runtime: "bun", runtimeVersion: g.Bun.version };
  }
  if (g.Deno && g.Deno.version && typeof g.Deno.version.deno === "string") {
    return { runtime: "deno", runtimeVersion: g.Deno.version.deno };
  }
  if (typeof g.fastly === "object" && g.fastly !== null) {
    return { runtime: "fastly-compute", runtimeVersion: null };
  }
  if (typeof g.navigator?.userAgent === "string" && g.navigator.userAgent === "Cloudflare-Workers") {
    return { runtime: "cloudflare-workers", runtimeVersion: null };
  }
  if (g.process && g.process.versions && typeof g.process.versions.node === "string") {
    return { runtime: "node", runtimeVersion: g.process.versions.node };
  }
  if (typeof fetch === "function" && typeof Response === "function") {
    return { runtime: "edge-wasm", runtimeVersion: null };
  }
  return { runtime: "unknown", runtimeVersion: null };
}

/**
 * Formats an HTTP User-Agent string carrying framework version and active runtime.
 */
export function getUserAgent(component?: string): string {
  const { runtime, runtimeVersion } = detectRuntimeEnvironment();
  const runtimeTag = runtimeVersion ? `${runtime}/${runtimeVersion}` : runtime;
  const suffix = component ? ` ${component.trim()}` : "";
  return `OpenLiate/${VERSION}${suffix} (${runtimeTag})`;
}

/**
 * Returns full framework version, parsed SemVer components, active runtime, and protocol versions.
 */
export function getVersionInfo(): LiateVersionInfo {
  const semver = parseSemver(VERSION);
  if (!semver) {
    throw new Error(`[Liate Version Error]: Corrupt internal VERSION constant '${VERSION}'.`);
  }
  const { runtime, runtimeVersion } = detectRuntimeEnvironment();
  return {
    name: PACKAGE_NAME,
    version: VERSION,
    semver,
    runtime,
    runtimeVersion,
    specVersion: LIATE_SPEC_VERSION,
    protocols: PROTOCOL_VERSIONS,
    userAgent: getUserAgent(),
  };
}

/**
 * Formats a concise human-readable version line for CLI banners and diagnostics.
 */
export function formatVersionBanner(verbose = false): string {
  const info = getVersionInfo();
  const rt = info.runtimeVersion ? `${info.runtime}/${info.runtimeVersion}` : info.runtime;
  if (!verbose) {
    return `Liate v${info.version} (${rt})`;
  }
  return [
    `Liate v${info.version} (${info.name})`,
    `runtime: ${rt}`,
    `spec: L·I·A·T·E v${info.specVersion} | A2A v${info.protocols.a2a} | OTLP v${info.protocols.otlp}`,
  ].join(" | ");
}
