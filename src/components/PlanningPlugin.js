import ExecutionContextResolver from "../planning/ExecutionContextResolver";
import PlanRequestBuilder from "../planning/PlanRequestBuilder";
import PlanValidator from "../planning/PlanValidator";
import PlanExecutor from "../planning/PlanExecutor";
import PlanningRemoteAdapter from "../planning/PlanningRemoteAdapter";
import {
    createPlanningJobMessage,
    PLANNING_BUILD_REQUEST,
    PLANNING_ERROR,
    PLANNING_EXECUTE_PLAN,
    PLANNING_MESSAGE_DESCRIPTORS,
    PLANNING_LOCAL_COMPLETE,
    PLANNING_REMOTE_COMPLETE,
    PLANNING_PLAN_EXECUTED,
    PLANNING_PLAN_VALIDATED,
    PLANNING_REQUEST_BUILT,
    PLANNING_RUN_LOCAL,
    PLANNING_RUN_REMOTE,
    PLANNING_VALIDATE_PLAN
} from "../planning/PlanningMessageNames";

function normalizeNullableString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function normalizeMeta(message) {
    if (message != null && message.meta != null && typeof message.meta === "object") {
        return message.meta;
    }
    return {};
}

function normalizePlannerOutput(result) {
    if (Array.isArray(result)) {
        return {
            plan: result,
            explanation: null
        };
    }

    if (result != null && typeof result === "object") {
        if (Array.isArray(result.steps)) {
            return {
                plan: result,
                explanation: normalizeNullableString(result.explanation)
            };
        }

        if (result.plan != null) {
            return {
                plan: result.plan,
                explanation: normalizeNullableString(result.explanation)
            };
        }
    }

    throw new Error("Planner must return a plan object, a steps array, or {plan}");
}

function normalizePlanningResult(result) {
    let normalized = normalizePlannerOutput(result);
    let diagnostics = result != null && typeof result === "object" && Array.isArray(result.diagnostics)
        ? result.diagnostics
        : [];
    let status = result != null && typeof result === "object"
        ? normalizeNullableString(result.status)
        : null;

    return {
        plan: normalized.plan,
        explanation: normalized.explanation,
        diagnostics: diagnostics,
        status: status
    };
}

function pickMessageDescriptors(names = []) {
    let descriptors = {};

    for (let i = 0; i < names.length; i++) {
        let name = typeof names[i] === "string" ? names[i] : null;
        if (name == null || !Object.prototype.hasOwnProperty.call(PLANNING_MESSAGE_DESCRIPTORS, name)) {
            continue;
        }
        descriptors[name] = PLANNING_MESSAGE_DESCRIPTORS[name];
    }

    return descriptors;
}

function createErrorPayload(error, fallbackCode = "PLANNING_ERROR") {
    if (error instanceof Error) {
        return {
            code: normalizeNullableString(error.code) || fallbackCode,
            message: error.message
        };
    }

    return {
        code: fallbackCode,
        message: String(error)
    };
}

export default class PlanningPlugin {

    constructor({
        name = "PlanningPlugin",
        workspaceHost = null,
        capabilityResolver = null,
        resolver = null,
        workspaceHostCapabilityQuery = null,
        requestBuilder = null,
        validator = null,
        executor = null,
        planner = null,
        remoteAdapter = null
    } = {}) {
        this.name = name;
        this.sender = null;
        this.planner = null;
        this.remoteAdapter = null;
        this.resolver = resolver || new ExecutionContextResolver({
            workspaceHost: workspaceHost,
            capabilityResolver: capabilityResolver,
            workspaceHostCapabilityQuery: workspaceHostCapabilityQuery
        });
        this.requestBuilder = requestBuilder || new PlanRequestBuilder({
            resolver: this.resolver
        });
        this.validator = validator || new PlanValidator({
            resolver: this.resolver
        });
        this.executor = executor || new PlanExecutor({
            resolver: this.resolver,
            validator: this.validator
        });
        this.setWorkspaceHost(workspaceHost);
        this.setCapabilityResolver(capabilityResolver);
        this.setPlanner(planner);
        this.setRemoteAdapter(remoteAdapter);
    }

    getName() {
        return this.name;
    }

    getType() {
        return "hidden";
    }

    setSender(sender) {
        this.sender = sender || null;

        if (this.getCapabilityResolver() == null) {
            let bus = this.sender != null && typeof this.sender.getBus === "function"
                ? this.sender.getBus()
                : null;
            let capabilityResolver = bus != null && typeof bus.getCapabilityResolver === "function"
                ? bus.getCapabilityResolver()
                : null;
            if (capabilityResolver != null) {
                this.setCapabilityResolver(capabilityResolver);
            }
        }
    }

    getSender() {
        return this.sender;
    }

    setWorkspaceHost(workspaceHost) {
        if (this.resolver != null && typeof this.resolver.setWorkspaceHost === "function") {
            this.resolver.setWorkspaceHost(workspaceHost);
        }
    }

    getWorkspaceHost() {
        return this.resolver != null && typeof this.resolver.getWorkspaceHost === "function"
            ? this.resolver.getWorkspaceHost()
            : null;
    }

    setCapabilityResolver(capabilityResolver) {
        if (this.resolver != null && typeof this.resolver.setCapabilityResolver === "function") {
            this.resolver.setCapabilityResolver(capabilityResolver);
        }
    }

    getCapabilityResolver() {
        return this.resolver != null && typeof this.resolver.getCapabilityResolver === "function"
            ? this.resolver.getCapabilityResolver()
            : null;
    }

    setWorkspaceHostCapabilityQuery(query = null) {
        if (this.resolver != null && typeof this.resolver.setWorkspaceHostCapabilityQuery === "function") {
            this.resolver.setWorkspaceHostCapabilityQuery(query);
        }
    }

    getWorkspaceHostCapabilityQuery() {
        return this.resolver != null && typeof this.resolver.getWorkspaceHostCapabilityQuery === "function"
            ? this.resolver.getWorkspaceHostCapabilityQuery()
            : null;
    }

    setResolver(resolver) {
        let workspaceHost = this.getWorkspaceHost();
        let capabilityResolver = this.getCapabilityResolver();
        let workspaceHostCapabilityQuery = this.getWorkspaceHostCapabilityQuery();
        this.resolver = resolver;

        if (this.resolver != null && typeof this.resolver.setWorkspaceHost === "function") {
            this.resolver.setWorkspaceHost(workspaceHost);
        }
        if (this.resolver != null && typeof this.resolver.setCapabilityResolver === "function") {
            this.resolver.setCapabilityResolver(capabilityResolver);
        }
        if (this.resolver != null && typeof this.resolver.setWorkspaceHostCapabilityQuery === "function") {
            this.resolver.setWorkspaceHostCapabilityQuery(workspaceHostCapabilityQuery);
        }

        if (this.requestBuilder != null && typeof this.requestBuilder.setResolver === "function") {
            this.requestBuilder.setResolver(resolver);
        }

        if (this.validator != null && typeof this.validator.setResolver === "function") {
            this.validator.setResolver(resolver);
        }

        if (this.executor != null && typeof this.executor.setResolver === "function") {
            this.executor.setResolver(resolver);
        }
    }

    getResolver() {
        return this.resolver;
    }

    setRequestBuilder(requestBuilder) {
        this.requestBuilder = requestBuilder;
        if (this.requestBuilder != null && typeof this.requestBuilder.setResolver === "function") {
            this.requestBuilder.setResolver(this.getResolver());
        }
    }

    getRequestBuilder() {
        return this.requestBuilder;
    }

    setValidator(validator) {
        this.validator = validator;
        if (this.validator != null && typeof this.validator.setResolver === "function") {
            this.validator.setResolver(this.getResolver());
        }
        if (this.executor != null && typeof this.executor.setValidator === "function") {
            this.executor.setValidator(validator);
        }
    }

    getValidator() {
        return this.validator;
    }

    setExecutor(executor) {
        this.executor = executor;
        if (this.executor != null && typeof this.executor.setResolver === "function") {
            this.executor.setResolver(this.getResolver());
        }
        if (this.executor != null && typeof this.executor.setValidator === "function") {
            this.executor.setValidator(this.getValidator());
        }
    }

    getExecutor() {
        return this.executor;
    }

    setPlanner(planner) {
        this.planner = typeof planner === "function" ? planner : null;
    }

    getPlanner() {
        return this.planner;
    }

    setLocalPlanner(planner) {
        this.setPlanner(planner);
    }

    getLocalPlanner() {
        return this.getPlanner();
    }

    setRemoteAdapter(remoteAdapter) {
        if (remoteAdapter == null) {
            this.remoteAdapter = null;
            return;
        }

        if (typeof remoteAdapter === "function") {
            this.remoteAdapter = new PlanningRemoteAdapter({
                requestPlan: remoteAdapter
            });
            return;
        }

        if (typeof remoteAdapter.requestPlan === "function") {
            this.remoteAdapter = remoteAdapter;
            return;
        }

        this.remoteAdapter = null;
    }

    getRemoteAdapter() {
        return this.remoteAdapter;
    }

    setRemotePlanner(remotePlanner) {
        this.setRemoteAdapter(remotePlanner);
    }

    getRemotePlanner() {
        let remoteAdapter = this.getRemoteAdapter();
        return remoteAdapter != null && typeof remoteAdapter.requestPlan === "function"
            ? remoteAdapter.requestPlan.bind(remoteAdapter)
            : null;
    }

    getTransportMessageDescriptors() {
        return {
            accept: pickMessageDescriptors([
                PLANNING_BUILD_REQUEST,
                PLANNING_VALIDATE_PLAN,
                PLANNING_EXECUTE_PLAN,
                PLANNING_RUN_LOCAL,
                PLANNING_RUN_REMOTE
            ]),
            publish: pickMessageDescriptors([
                PLANNING_REQUEST_BUILT,
                PLANNING_PLAN_VALIDATED,
                PLANNING_PLAN_EXECUTED,
                PLANNING_LOCAL_COMPLETE,
                PLANNING_REMOTE_COMPLETE,
                PLANNING_ERROR
            ]),
            subscribe: {}
        };
    }

    getTransportHandlers() {
        return {
            accept: {
                [PLANNING_BUILD_REQUEST]: this.buildRequestMessage,
                [PLANNING_VALIDATE_PLAN]: this.validatePlanMessage,
                [PLANNING_EXECUTE_PLAN]: this.executePlanMessage,
                [PLANNING_RUN_LOCAL]: this.runLocalPlanningMessage,
                [PLANNING_RUN_REMOTE]: this.runRemotePlanningMessage
            },
            subscribe: {}
        };
    }

    buildRequest(input = {}) {
        return this.requestBuilder.build(input);
    }

    validatePlan({plan = null, contextId = null, allow = null} = {}) {
        return this.validator.validatePlan(plan, {
            contextId: contextId,
            allow: allow
        });
    }

    executePlan({plan = null, contextId = null, allow = null, validate = true} = {}) {
        return this.executor.execute(plan, {
            contextId: contextId,
            allow: allow,
            validate: validate
        });
    }

    async runLocalPlanning(input = {}) {
        let request = input.request != null ? input.request : this.buildRequest(input);
        let plannerResult = input.plan != null
            ? {
                plan: input.plan,
                explanation: normalizeNullableString(input.explanation)
            }
            : normalizePlanningResult(await this.resolvePlanner()(request, input, this));
        let plan = plannerResult.plan;
        let validation = this.validatePlan({
            plan: plan,
            contextId: request != null && request.refs != null ? request.refs.contextId : null,
            allow: input.allow
        });
        let execution = null;

        if (validation.ok && input.execute !== false) {
            execution = this.executePlan({
                plan: plan,
                contextId: request != null && request.refs != null ? request.refs.contextId : null,
                allow: input.allow,
                validate: false
            });
        }

        return {
            request: request,
            plan: plan,
            validation: validation,
            execution: execution,
            explanation: plannerResult.explanation
        };
    }

    async runRemotePlanning(input = {}) {
        let request = input.request != null ? input.request : this.buildRequest(input);
        let plannerResult = input.plan != null
            ? {
                plan: input.plan,
                explanation: normalizeNullableString(input.explanation),
                diagnostics: Array.isArray(input.diagnostics) ? input.diagnostics : [],
                status: normalizeNullableString(input.status)
            }
            : normalizePlanningResult(await this.resolveRemoteAdapter().requestPlan(request, input, this));
        let plan = plannerResult.plan;
        let validation = this.validatePlan({
            plan: plan,
            contextId: request != null && request.refs != null ? request.refs.contextId : null,
            allow: input.allow
        });
        let execution = null;

        if (validation.ok && input.execute !== false) {
            execution = this.executePlan({
                plan: plan,
                contextId: request != null && request.refs != null ? request.refs.contextId : null,
                allow: input.allow,
                validate: false
            });
        }

        return {
            request: request,
            plan: plan,
            validation: validation,
            execution: execution,
            explanation: plannerResult.explanation,
            diagnostics: plannerResult.diagnostics,
            status: plannerResult.status || "ok"
        };
    }

    buildRequestMessage(message) {
        this.runPlanningStage({
            phase: "build-request",
            input: normalizeMeta(message),
            successMessageName: PLANNING_REQUEST_BUILT,
            handler: (input) => {
                let request = this.buildRequest(input);
                return {
                    requestId: request.requestId,
                    request: request
                };
            }
        });
    }

    validatePlanMessage(message) {
        this.runPlanningStage({
            phase: "validate-plan",
            input: normalizeMeta(message),
            successMessageName: PLANNING_PLAN_VALIDATED,
            handler: (input) => {
                let validation = this.validatePlan(input);
                return {
                    requestId: normalizeNullableString(input.requestId) || normalizeNullableString(input.request != null ? input.request.requestId : null),
                    plan: input.plan || null,
                    validation: validation
                };
            }
        });
    }

    executePlanMessage(message) {
        this.runPlanningStage({
            phase: "execute-plan",
            input: normalizeMeta(message),
            successMessageName: PLANNING_PLAN_EXECUTED,
            handler: (input) => {
                let execution = this.executePlan(input);
                return {
                    requestId: normalizeNullableString(input.requestId) || normalizeNullableString(input.request != null ? input.request.requestId : null),
                    plan: input.plan || null,
                    execution: execution
                };
            }
        });
    }

    runLocalPlanningMessage(message) {
        this.runPlanningStage({
            phase: "run-local",
            input: normalizeMeta(message),
            successMessageName: PLANNING_LOCAL_COMPLETE,
            handler: (input) => this.runLocalPlanning(input)
        });
    }

    runRemotePlanningMessage(message) {
        this.runPlanningStage({
            phase: "run-remote",
            input: normalizeMeta(message),
            successMessageName: PLANNING_REMOTE_COMPLETE,
            handler: (input) => this.runRemotePlanning(input)
        });
    }

    runPlanningStage({phase, input, successMessageName, handler}) {
        Promise.resolve()
            .then(() => handler(input))
            .then((meta) => {
                this.emit(successMessageName, meta);
            })
            .catch((error) => {
                this.emitPlanningError(phase, error, input);
            });
    }

    resolvePlanner() {
        let planner = this.getPlanner();
        if (typeof planner !== "function") {
            throw new Error("PlanningPlugin planner is not configured");
        }
        return planner;
    }

    resolveRemoteAdapter() {
        let remoteAdapter = this.getRemoteAdapter();
        if (remoteAdapter == null || typeof remoteAdapter.requestPlan !== "function") {
            throw new Error("PlanningPlugin remote adapter is not configured");
        }
        return remoteAdapter;
    }

    emit(name, meta) {
        let sender = this.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        return sender.sendMessage(createPlanningJobMessage(name, meta, {
            priority: 1
        }));
    }

    emitPlanningError(phase, error, input) {
        this.emit(PLANNING_ERROR, {
            phase: phase,
            requestId: normalizeNullableString(input != null ? input.requestId : null)
                || normalizeNullableString(input != null && input.request != null ? input.request.requestId : null),
            error: createErrorPayload(error)
        });
    }
}
