import {
    mergeBusReplayRemapConfig,
    normalizeBusReplayRemapConfig
} from "./BusReplayRemap";
import {
    mergeReplayPolicyConfig,
    normalizeReplayPolicyConfig
} from "./ReplayPolicyConfig";

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function isRegistryLike(value) {
    return value != null &&
        typeof value.getDefaultMacroRecordAllowlist === "function" &&
        typeof value.createRecorderSession === "function" &&
        typeof value.createReplayValidationSession === "function" &&
        typeof value.createReplayRuntimeSession === "function";
}

function createSessionEntries(policyPacks, factoryName, context) {
    let entries = [];

    for (let i = 0; i < policyPacks.length; i++) {
        let pack = policyPacks[i];
        if (pack == null || typeof pack[factoryName] !== "function") {
            continue;
        }
        let session = pack[factoryName](context);
        if (session == null) {
            continue;
        }
        entries.push({
            pack: pack,
            session: session
        });
    }

    return entries;
}

function collectDefaultAllowlist(policyPacks, methodName, context = {}) {
    let names = new Set();
    let providerCount = 0;

    for (let i = 0; i < policyPacks.length; i++) {
        let pack = policyPacks[i];
        if (pack == null || typeof pack[methodName] !== "function") {
            continue;
        }

        providerCount++;
        let allowlist = pack[methodName](context);
        if (!Array.isArray(allowlist)) {
            continue;
        }

        for (let j = 0; j < allowlist.length; j++) {
            if (typeof allowlist[j] === "string" && allowlist[j].length > 0) {
                names.add(allowlist[j]);
            }
        }
    }

    return {
        providerCount: providerCount,
        names: Array.from(names)
    };
}

function collectDefaultReplayAllowlist(policyPacks, context = {}) {
    let names = new Set();
    let providerCount = 0;

    for (let i = 0; i < policyPacks.length; i++) {
        let pack = policyPacks[i];
        if (pack == null) {
            continue;
        }

        let method = typeof pack.getDefaultMacroReplayAllowlist === "function"
            ? pack.getDefaultMacroReplayAllowlist
            : typeof pack.getDefaultMacroRecordAllowlist === "function"
                ? pack.getDefaultMacroRecordAllowlist
                : null;
        if (method == null) {
            continue;
        }

        providerCount++;
        let allowlist = method.call(pack, context);
        if (!Array.isArray(allowlist)) {
            continue;
        }

        for (let j = 0; j < allowlist.length; j++) {
            if (typeof allowlist[j] === "string" && allowlist[j].length > 0) {
                names.add(allowlist[j]);
            }
        }
    }

    return {
        providerCount: providerCount,
        names: Array.from(names)
    };
}

class ReplayRecorderContributionSession {

    constructor(entries = []) {
        this.entries = entries;
    }

    annotateRecord(record) {
        for (let i = 0; i < this.entries.length; i++) {
            let session = this.entries[i].session;
            if (typeof session.annotateRecord === "function") {
                session.annotateRecord(record);
            }
        }
    }

    syncDispatchState(message) {
        for (let i = 0; i < this.entries.length; i++) {
            let session = this.entries[i].session;
            if (typeof session.syncDispatchState === "function") {
                session.syncDispatchState(message);
            }
        }
    }
}

class ReplayValidationContributionSession {

    constructor(entries = []) {
        this.entries = entries;
    }

    validate(item) {
        for (let i = 0; i < this.entries.length; i++) {
            let session = this.entries[i].session;
            if (typeof session.validate !== "function") {
                continue;
            }
            let error = session.validate(item);
            if (error != null) {
                return error;
            }
        }
        return null;
    }

    consume(item) {
        for (let i = 0; i < this.entries.length; i++) {
            let session = this.entries[i].session;
            if (typeof session.consume === "function") {
                session.consume(item);
            }
        }
    }
}

class ReplayRuntimeContributionSession {

    constructor(entries = []) {
        this.entries = entries;
    }

    snapshot() {
        let snapshots = [];

        for (let i = 0; i < this.entries.length; i++) {
            let session = this.entries[i].session;
            snapshots.push(typeof session.snapshot === "function" ? session.snapshot() : null);
        }

        return snapshots;
    }

    prepareEnvelope(item, raw) {
        let contexts = [];

        for (let i = 0; i < this.entries.length; i++) {
            let session = this.entries[i].session;
            contexts.push(typeof session.prepareEnvelope === "function"
                ? session.prepareEnvelope(item, raw)
                : null);
        }

        return contexts;
    }

    async waitForEffect(item, beforeSnapshots = [], envelopeContexts = []) {
        for (let i = 0; i < this.entries.length; i++) {
            let session = this.entries[i].session;
            if (typeof session.waitForEffect !== "function") {
                continue;
            }
            await session.waitForEffect(
                item,
                Array.isArray(beforeSnapshots) ? beforeSnapshots[i] : null,
                Array.isArray(envelopeContexts) ? envelopeContexts[i] : null
            );
        }
    }

    consume(item, envelopeContexts = []) {
        for (let i = 0; i < this.entries.length; i++) {
            let session = this.entries[i].session;
            if (typeof session.consume === "function") {
                session.consume(item, Array.isArray(envelopeContexts) ? envelopeContexts[i] : null);
            }
        }
    }
}

export default class ReplayContributionRegistry {

    constructor({policyPacks = []} = {}) {
        this.policyPacks = Array.isArray(policyPacks) ? policyPacks.filter(Boolean) : [];
    }

    getPolicyPacks() {
        return this.policyPacks.slice();
    }

    getDefaultMacroRecordAllowlist(context = {}) {
        let collected = collectDefaultAllowlist(this.policyPacks, "getDefaultMacroRecordAllowlist", context);
        let policy = this.getRecorderPolicyConfig(context);
        return mergeReplayPolicyConfig({
            allow: collected.names
        }, {
            allow: policy.allow
        }).allow;
    }

    getDefaultMacroReplayAllowlist(context = {}) {
        let collected = collectDefaultReplayAllowlist(this.policyPacks, context);

        let policy = this.getReplayPolicyConfig(context);
        return mergeReplayPolicyConfig({
            allow: collected.names
        }, {
            allow: policy.allow
        }).allow;
    }

    getRecorderPolicyConfig(context = {}) {
        let policy = null;

        for (let i = 0; i < this.policyPacks.length; i++) {
            let pack = this.policyPacks[i];
            if (pack == null || typeof pack.getRecorderPolicyConfig !== "function") {
                continue;
            }

            policy = mergeReplayPolicyConfig(policy, pack.getRecorderPolicyConfig(context));
        }

        return normalizeReplayPolicyConfig(policy);
    }

    getReplayPolicyConfig(context = {}) {
        let policy = null;

        for (let i = 0; i < this.policyPacks.length; i++) {
            let pack = this.policyPacks[i];
            if (pack == null || typeof pack.getReplayPolicyConfig !== "function") {
                continue;
            }

            policy = mergeReplayPolicyConfig(policy, pack.getReplayPolicyConfig(context));
        }

        return normalizeReplayPolicyConfig(policy);
    }

    getReplayRemapConfig(context = {}) {
        let remap = null;

        for (let i = 0; i < this.policyPacks.length; i++) {
            let pack = this.policyPacks[i];
            if (pack == null || typeof pack.getReplayRemapConfig !== "function") {
                continue;
            }

            remap = mergeBusReplayRemapConfig(remap, pack.getReplayRemapConfig(context));
        }

        return normalizeBusReplayRemapConfig(remap);
    }

    createRecorderSession(context = {}) {
        return new ReplayRecorderContributionSession(
            createSessionEntries(this.policyPacks, "createRecorderSession", context)
        );
    }

    createReplayValidationSession(context = {}) {
        return new ReplayValidationContributionSession(
            createSessionEntries(this.policyPacks, "createReplayValidationSession", context)
        );
    }

    createReplayRuntimeSession(context = {}) {
        return new ReplayRuntimeContributionSession(
            createSessionEntries(this.policyPacks, "createReplayRuntimeSession", context)
        );
    }
}

export function createReplayContributionRegistry({policyPacks = []} = {}) {
    return new ReplayContributionRegistry({
        policyPacks: policyPacks
    });
}

export function resolveReplayContributionRegistry(source = null, {
    fallback = null,
    defaultPolicyPacks = []
} = {}) {
    if (isRegistryLike(source)) {
        return source;
    }

    if (isPlainObject(source)) {
        if (isRegistryLike(source.replayContributionRegistry)) {
            return source.replayContributionRegistry;
        }
        if (isRegistryLike(source.contributionRegistry)) {
            return source.contributionRegistry;
        }
        if (Array.isArray(source.replayPolicyPacks)) {
            return createReplayContributionRegistry({
                policyPacks: source.replayPolicyPacks
            });
        }
    }

    if (isRegistryLike(fallback)) {
        return fallback;
    }

    if (Array.isArray(defaultPolicyPacks) && defaultPolicyPacks.length > 0) {
        return createReplayContributionRegistry({
            policyPacks: defaultPolicyPacks
        });
    }

    return createReplayContributionRegistry();
}
