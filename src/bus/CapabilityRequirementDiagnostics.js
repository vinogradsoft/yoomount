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
