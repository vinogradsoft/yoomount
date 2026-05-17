const REQUIREMENT_ISSUE_STATUSES = Object.freeze([
    "missing",
    "ambiguous",
    "not-ready",
    "unknown"
]);

function cloneValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneValue(value[key]);
        }
        return result;
    }

    return value;
}

export function createCapabilityRequirementDiagnostic(requirement = null, providers = [], {
    resolverAvailable = true
} = {}) {
    let status = "missing";
    if (resolverAvailable !== true) {
        status = "unknown";
    } else if (providers.length > 1) {
        status = "ambiguous";
    } else if (providers.length === 1) {
        status = providers[0].ready === true
            ? "ready"
            : providers[0].deferred === true
                ? "deferred"
                : "not-ready";
    }

    return {
        requirement: cloneValue(requirement),
        status: status,
        providers: cloneValue(providers)
    };
}

export function describeCapabilityRequirement(requirement = null, capabilityResolver = null, options = {}) {
    let resolverAvailable = capabilityResolver != null && typeof capabilityResolver.describe === "function";
    let providers = resolverAvailable
        ? capabilityResolver.describe(requirement, {
            requireReady: false,
            allowDeferred: true,
            ...options
        })
        : [];

    return createCapabilityRequirementDiagnostic(
        requirement,
        Array.isArray(providers) ? providers : [],
        {
            resolverAvailable: resolverAvailable
        }
    );
}

export function describeCapabilityRequirements(requirements = {}, capabilityResolver = null, options = {}) {
    let required = requirements != null && Array.isArray(requirements.required)
        ? requirements.required
        : [];
    let optional = requirements != null && Array.isArray(requirements.optional)
        ? requirements.optional
        : [];

    return {
        required: required.map((requirement) => describeCapabilityRequirement(requirement, capabilityResolver, options)),
        optional: optional.map((requirement) => describeCapabilityRequirement(requirement, capabilityResolver, options))
    };
}

function normalizeIssueOptions(options = {}) {
    return {
        includeOptional: options != null && options.includeOptional === true,
        includeDeferred: options != null && options.includeDeferred === true
    };
}

export function isCapabilityRequirementIssue(diagnostic = null, options = {}) {
    let normalized = normalizeIssueOptions(options);
    let status = diagnostic != null ? diagnostic.status : null;
    if (REQUIREMENT_ISSUE_STATUSES.indexOf(status) !== -1) {
        return true;
    }

    return normalized.includeDeferred === true && status === "deferred";
}

export function filterCapabilityRequirementIssues(diagnostics = {}, options = {}) {
    let normalized = normalizeIssueOptions(options);
    let required = diagnostics != null && Array.isArray(diagnostics.required)
        ? diagnostics.required
        : [];
    let optional = diagnostics != null && Array.isArray(diagnostics.optional)
        ? diagnostics.optional
        : [];

    return {
        required: required.filter((diagnostic) => isCapabilityRequirementIssue(diagnostic, normalized)),
        optional: normalized.includeOptional === true
            ? optional.filter((diagnostic) => isCapabilityRequirementIssue(diagnostic, normalized))
            : []
    };
}

function summarizeRequirementList(diagnostics = []) {
    let summary = {
        total: diagnostics.length,
        ready: 0,
        deferred: 0,
        notReady: 0,
        missing: 0,
        ambiguous: 0,
        unknown: 0
    };

    for (let i = 0; i < diagnostics.length; i++) {
        let status = diagnostics[i] != null ? diagnostics[i].status : null;
        if (status === "ready") {
            summary.ready += 1;
        } else if (status === "deferred") {
            summary.deferred += 1;
        } else if (status === "not-ready") {
            summary.notReady += 1;
        } else if (status === "ambiguous") {
            summary.ambiguous += 1;
        } else if (status === "unknown") {
            summary.unknown += 1;
        } else {
            summary.missing += 1;
        }
    }

    return summary;
}

export function summarizeCapabilityRequirementDiagnostics(diagnostics = {}) {
    return {
        required: summarizeRequirementList(Array.isArray(diagnostics != null ? diagnostics.required : null)
            ? diagnostics.required
            : []),
        optional: summarizeRequirementList(Array.isArray(diagnostics != null ? diagnostics.optional : null)
            ? diagnostics.optional
            : [])
    };
}
