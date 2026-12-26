/*
 * src/engine/platformAdapter.js — Host-Agnostic PlatformAdapter Implementations.
 *
 * Provides:
 *   - createMemoryPlatformAdapter(options): 100% zero-DOM adapter for Node tests
 *     and non-browser hosts (Harmony/native wrappers).
 *   - createBrowserPlatformAdapter(options): lazy browser adapter that only
 *     touches browser globals inside method calls (zero import-time side effects).
 *
 * Both implementations satisfy contractVersion: 1 and fail closed on consent
 * and draft secret persistence.
 */

import {
  CONTRACT_VERSION,
  UI_ERROR_CODES,
  createContractError,
  validatePlatformAdapter,
} from "./uiAdapterContract.js";

const DEFAULT_SECRET_KEY_RE = /(?:^|[_.:-])(?:key|secret|password|passphrase|priv(?:ate)?|mnemonic|seed|token)(?:$|[_.:-])/i;

function defaultSecretGuard(scope, key, value) {
  if (scope !== "drafts") return { ok: true, value };
  if (DEFAULT_SECRET_KEY_RE.test(String(key || ""))) {
    return { ok: false, reason: `Refusing to persist secret-like draft key "${key}"` };
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const field of Object.keys(value)) {
      if (DEFAULT_SECRET_KEY_RE.test(field)) {
        return { ok: false, reason: `Refusing to persist secret-like draft field "${field}"` };
      }
    }
  }
  return { ok: true, value };
}

function applySecretGuard(guard, scope, key, value) {
  const result = guard(scope, key, value);
  if (result === false) {
    throw createContractError(UI_ERROR_CODES.HOST_ERROR, `Secret policy rejected write to ${scope}:${key}`);
  }
  if (result && typeof result === "object" && result.ok === false) {
    throw createContractError(UI_ERROR_CODES.HOST_ERROR, result.reason || `Secret policy rejected write to ${scope}:${key}`);
  }
  return result && typeof result === "object" && "value" in result ? result.value : value;
}

function normalizeScope(scope) {
  if (scope !== "preferences" && scope !== "drafts") {
    throw createContractError(UI_ERROR_CODES.HOST_ERROR, `Invalid storage scope: ${String(scope)}`);
  }
  return scope;
}

export function createMemoryPlatformAdapter(options = {}) {
  const secretGuard = typeof options.secretGuard === "function" ? options.secretGuard : defaultSecretGuard;
  const stores = {
    preferences: new Map(Object.entries(options.initialPreferences || {})),
    drafts: new Map(Object.entries(options.initialDrafts || {})),
  };
  let clipboardText = typeof options.initialClipboard === "string" ? options.initialClipboard : "";
  let currentRoute = typeof options.initialRoute === "string" ? options.initialRoute : "#/";
  const routeSubscribers = new Set();

  const adapter = {
    contractVersion: CONTRACT_VERSION,
    capabilities: Object.freeze({
      storage: true,
      files: Boolean(options.files),
      clipboard: true,
      route: true,
      tasks: true,
      consentNetwork: typeof options.consent?.network === "function",
      consentMainThread: typeof options.consent?.mainThread === "function",
      environment: true,
    }),
    storage: {
      async read(scope, key) {
        return stores[normalizeScope(scope)].get(String(key)) ?? null;
      },
      async write(scope, key, value) {
        const s = normalizeScope(scope);
        const k = String(key);
        const safeValue = applySecretGuard(secretGuard, s, k, value);
        stores[s].set(k, safeValue);
      },
      async remove(scope, key) {
        stores[normalizeScope(scope)].delete(String(key));
      },
    },
    files: {
      async open(request) {
        if (typeof options.files?.open === "function") return options.files.open(request);
        return null;
      },
      async save(artifact) {
        if (typeof options.files?.save === "function") return Boolean(await options.files.save(artifact));
        return false;
      },
    },
    clipboard: {
      async readText() {
        return clipboardText;
      },
      async writeText(text) {
        clipboardText = String(text ?? "");
      },
    },
    route: {
      read() {
        return currentRoute;
      },
      navigate(nextRoute) {
        const normalized = String(nextRoute || "#/");
        if (normalized === currentRoute) return;
        currentRoute = normalized;
        for (const fn of [...routeSubscribers]) {
          try { fn(currentRoute); } catch { /* listener error isolated */ }
        }
      },
      subscribe(fn) {
        if (typeof fn !== "function") return () => {};
        routeSubscribers.add(fn);
        return () => { routeSubscribers.delete(fn); };
      },
    },
    tasks: {
      start(request) {
        if (typeof options.tasks?.start === "function") {
          return options.tasks.start(request);
        }
        let cancelled = false;
        let rejectCancelled = null;
        const result = new Promise((resolve, reject) => {
          rejectCancelled = reject;
          queueMicrotask(() => {
            if (cancelled) return;
            if (typeof options.runTask === "function") {
              Promise.resolve().then(() => options.runTask(request, () => cancelled)).then(resolve, reject);
            } else {
              reject(createContractError(UI_ERROR_CODES.CAPABILITY_MISSING, "No task runner configured"));
            }
          });
        });
        return {
          result,
          cancel() {
            if (cancelled) return;
            cancelled = true;
            if (rejectCancelled) {
              rejectCancelled(createContractError(UI_ERROR_CODES.CANCELLED, "Task cancelled", { cancelled: true }));
            }
          },
        };
      },
    },
    consent: {
      async network(request) {
        if (typeof options.consent?.network !== "function") return false;
        try { return Boolean(await options.consent.network(request)); } catch { return false; }
      },
      async mainThread(message) {
        if (typeof options.consent?.mainThread !== "function") return false;
        try { return Boolean(await options.consent.mainThread(message)); } catch { return false; }
      },
    },
    environment: {
      async inspect() {
        if (typeof options.environment?.inspect === "function") {
          return options.environment.inspect();
        }
        return { host: "memory", contractVersion: CONTRACT_VERSION };
      },
    },
  };

  return validatePlatformAdapter(adapter);
}

export function createBrowserPlatformAdapter(options = {}) {
  const secretGuard = typeof options.secretGuard === "function" ? options.secretGuard : defaultSecretGuard;
  const storageKey = (scope, key) => `ebctf.${scope}.${String(key)}`;

  const getLocalStorage = () => {
    try {
      return typeof globalThis.localStorage !== "undefined" ? globalThis.localStorage : null;
    } catch {
      return null;
    }
  };

  const adapter = {
    contractVersion: CONTRACT_VERSION,
    capabilities: Object.freeze({
      storage: true,
      files: Boolean(options.files),
      clipboard: true,
      route: true,
      tasks: typeof options.tasks?.start === "function",
      consentNetwork: typeof options.consent?.network === "function",
      consentMainThread: typeof options.consent?.mainThread === "function",
      environment: true,
    }),
    storage: {
      async read(scope, key) {
        const s = normalizeScope(scope);
        if (typeof options.storage?.read === "function") return options.storage.read(s, key);
        const ls = getLocalStorage();
        if (!ls) return null;
        try {
          const raw = ls.getItem(storageKey(s, key));
          return raw === null ? null : JSON.parse(raw);
        } catch {
          return null;
        }
      },
      async write(scope, key, value) {
        const s = normalizeScope(scope);
        const k = String(key);
        const safeValue = applySecretGuard(secretGuard, s, k, value);
        if (typeof options.storage?.write === "function") {
          return options.storage.write(s, k, safeValue);
        }
        const ls = getLocalStorage();
        if (!ls) return;
        try {
          ls.setItem(storageKey(s, k), JSON.stringify(safeValue));
        } catch (err) {
          throw createContractError(UI_ERROR_CODES.HOST_ERROR, `Storage write failed: ${err?.message || err}`);
        }
      },
      async remove(scope, key) {
        const s = normalizeScope(scope);
        if (typeof options.storage?.remove === "function") return options.storage.remove(s, key);
        const ls = getLocalStorage();
        if (!ls) return;
        try { ls.removeItem(storageKey(s, key)); } catch { /* ignore */ }
      },
    },
    files: {
      async open(request) {
        if (typeof options.files?.open === "function") return options.files.open(request);
        return null;
      },
      async save(artifact) {
        if (typeof options.files?.save === "function") return Boolean(await options.files.save(artifact));
        return false;
      },
    },
    clipboard: {
      async readText() {
        if (typeof options.clipboard?.readText === "function") return options.clipboard.readText();
        const nav = globalThis.navigator;
        if (nav?.clipboard?.readText) return nav.clipboard.readText();
        throw createContractError(UI_ERROR_CODES.CAPABILITY_MISSING, "Clipboard readText unavailable");
      },
      async writeText(text) {
        if (typeof options.clipboard?.writeText === "function") return options.clipboard.writeText(text);
        const nav = globalThis.navigator;
        if (nav?.clipboard?.writeText) return nav.clipboard.writeText(String(text ?? ""));
        throw createContractError(UI_ERROR_CODES.CAPABILITY_MISSING, "Clipboard writeText unavailable");
      },
    },
    route: {
      read() {
        if (typeof options.route?.read === "function") return options.route.read();
        return globalThis.location?.hash || "#/";
      },
      navigate(nextRoute) {
        if (typeof options.route?.navigate === "function") return options.route.navigate(nextRoute);
        if (globalThis.location) globalThis.location.hash = String(nextRoute || "#/");
      },
      subscribe(fn) {
        if (typeof options.route?.subscribe === "function") return options.route.subscribe(fn);
        if (typeof globalThis.addEventListener !== "function" || typeof globalThis.removeEventListener !== "function") {
          return () => {};
        }
        const handler = () => fn(globalThis.location?.hash || "#/");
        globalThis.addEventListener("hashchange", handler);
        return () => globalThis.removeEventListener("hashchange", handler);
      },
    },
    tasks: {
      start(request) {
        if (typeof options.tasks?.start === "function") return options.tasks.start(request);
        throw createContractError(UI_ERROR_CODES.CAPABILITY_MISSING, "Task runner not configured on browser adapter");
      },
    },
    consent: {
      async network(request) {
        if (typeof options.consent?.network !== "function") return false;
        try { return Boolean(await options.consent.network(request)); } catch { return false; }
      },
      async mainThread(message) {
        if (typeof options.consent?.mainThread !== "function") return false;
        try { return Boolean(await options.consent.mainThread(message)); } catch { return false; }
      },
    },
    environment: {
      async inspect() {
        if (typeof options.environment?.inspect === "function") return options.environment.inspect();
        return {
          host: "browser",
          contractVersion: CONTRACT_VERSION,
          hasWorker: typeof globalThis.Worker === "function",
          language: globalThis.navigator?.language || "",
        };
      },
    },
  };

  return validatePlatformAdapter(adapter);
}
