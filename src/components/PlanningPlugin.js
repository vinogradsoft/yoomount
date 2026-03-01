import ExecutionContextResolver from "../planning/ExecutionContextResolver";
import PlanRequestBuilder from "../planning/PlanRequestBuilder";
import PlanValidator from "../planning/PlanValidator";
import PlanExecutor from "../planning/PlanExecutor";
import {
    PLANNING_BUILD_REQUEST,
    PLANNING_ERROR,
    PLANNING_EXECUTE_PLAN,
    PLANNING_LOCAL_COMPLETE,
    PLANNING_PLAN_EXECUTED,
    PLANNING_PLAN_VALIDATED,
    PLANNING_REQUEST_BUILT,
    PLANNING_RUN_LOCAL,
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
        tabbedPane = null,
        resolver = null,
        requestBuilder = null,
        validator = null,
        executor = null,
        planner = null
    } = {}) {
        this.name = name;
        this.sender = null;
        this.planner = null;
        this.tabbedPane = null;
        this.resolver = resolver || new ExecutionContextResolver(tabbedPane);
        this.requestBuilder = requestBuilder || new PlanRequestBuilder({
            resolver: this.resolver
        });
        this.validator = validator || new PlanValidator({
            resolver: this.resolver
        });
        this.executor = executor || new PlanExecutor({
            tabbedPane: tabbedPane,
            resolver: this.resolver,
            validator: this.validator
        });
        this.setTabbedPane(tabbedPane);
        this.setPlanner(planner);
    }

    getName() {
        return this.name;
    }

    getType() {
        return "hidden";
    }

    setSender(sender) {
        this.sender = sender;
    }

    getSender() {
        return this.sender;
    }

    setTabbedPane(tabbedPane) {
        this.tabbedPane = tabbedPane;

        if (this.resolver != null && typeof this.resolver.setTabbedPane === "function") {
            this.resolver.setTabbedPane(tabbedPane);
        }

        if (this.executor != null && typeof this.executor.setTabbedPane === "function") {
            this.executor.setTabbedPane(tabbedPane);
        }
    }

    getTabbedPane() {
        return this.tabbedPane;
    }

    setResolver(resolver) {
        this.resolver = resolver;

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
        if (this.executor != null && typeof this.executor.setTabbedPane === "function") {
            this.executor.setTabbedPane(this.getTabbedPane());
        }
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

    getAcceptMessageMap() {
        return {
            [PLANNING_BUILD_REQUEST]: this.buildRequestMessage,
            [PLANNING_VALIDATE_PLAN]: this.validatePlanMessage,
            [PLANNING_EXECUTE_PLAN]: this.executePlanMessage,
            [PLANNING_RUN_LOCAL]: this.runLocalPlanningMessage
        };
    }

    getSendMessageMap() {
        return [
            PLANNING_REQUEST_BUILT,
            PLANNING_PLAN_VALIDATED,
            PLANNING_PLAN_EXECUTED,
            PLANNING_LOCAL_COMPLETE,
            PLANNING_ERROR
        ];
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
            : normalizePlannerOutput(await this.resolvePlanner()(request, input, this));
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

    emit(name, meta) {
        let sender = this.getSender();
        if (sender == null || typeof sender.sendMessage !== "function") {
            return false;
        }

        return sender.sendMessage({
            head: "job",
            body: {
                name: name,
                meta: meta,
                priority: 1
            }
        });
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
