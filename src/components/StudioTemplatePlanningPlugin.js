import PlanningPlugin from "./PlanningPlugin";
import {ACTIVE_CONTEXT_ALIAS, LAST_OPENED_CONTEXT_ALIAS} from "../planning/PlanAliases";
import {WORKSPACE_INTENTS} from "./WorkspaceIntentNames";

export const STUDIO_TEMPLATE_PLANNING_GOALS = Object.freeze({
    REVIEW_ACTIVE_TEMPLATE: "studio-template:review-active-template",
    SWITCH_TO_SOURCE: "studio-template:switch-to-source",
    SWITCH_TO_CANVAS: "studio-template:switch-to-canvas",
    OPEN_TEMPLATE: "studio-template:open-template"
});

function isNonEmptyString(value) {
    return typeof value === "string" && value.length > 0;
}

function normalizeGoalType(request, input = {}) {
    if (isNonEmptyString(input.goalType)) {
        return input.goalType;
    }

    if (input.goal != null && typeof input.goal === "object" && isNonEmptyString(input.goal.type)) {
        return input.goal.type;
    }

    if (request != null && request.goal != null && isNonEmptyString(request.goal.type)) {
        return request.goal.type;
    }

    return null;
}

function createPlanningError(code, message) {
    let error = new Error(message);
    error.code = code;
    return error;
}

function getViews(request) {
    return request != null && request.capabilities != null && Array.isArray(request.capabilities.views)
        ? request.capabilities.views
        : [];
}

function findViewId(request, expectedType, fallback = null) {
    let views = getViews(request);

    for (let i = 0; i < views.length; i++) {
        let view = views[i];
        if (view != null && view.type === expectedType && isNonEmptyString(view.viewId)) {
            return view.viewId;
        }
    }

    for (let i = 0; i < views.length; i++) {
        let view = views[i];
        if (view != null && view.viewId === expectedType) {
            return view.viewId;
        }
    }

    return fallback;
}

function createSetActiveViewPlan(viewId) {
    return {
        steps: [
            {
                type: "intent",
                name: WORKSPACE_INTENTS.SET_ACTIVE_VIEW,
                meta: {
                    contextRef: ACTIVE_CONTEXT_ALIAS,
                    viewId: viewId
                }
            }
        ]
    };
}

function normalizeOpenInput(input = {}) {
    let source = input.template != null && typeof input.template === "object"
        ? input.template
        : input;
    let preferredViewId = isNonEmptyString(source.preferredViewId)
        ? source.preferredViewId
        : (isNonEmptyString(source.viewId) ? source.viewId : null);

    return {
        title: isNonEmptyString(source.title) ? source.title : null,
        resourceRef: isNonEmptyString(source.resourceRef) ? source.resourceRef : null,
        projectData: source.projectData != null && typeof source.projectData === "object" ? source.projectData : {},
        preferredViewId: preferredViewId
    };
}

function createOpenTemplatePlan(request, input = {}) {
    let openInput = normalizeOpenInput(input);
    if (!isNonEmptyString(openInput.title)) {
        throw createPlanningError("STUDIO_TEMPLATE_TITLE_REQUIRED", "Studio template planning requires title for OPEN_TEMPLATE");
    }

    if (!isNonEmptyString(openInput.resourceRef)) {
        throw createPlanningError("STUDIO_TEMPLATE_RESOURCE_REQUIRED", "Studio template planning requires resourceRef for OPEN_TEMPLATE");
    }

    let openViewId = openInput.preferredViewId || findViewId(request, "visual", null) || findViewId(request, "source", null);
    let steps = [
        {
            type: "intent",
            name: WORKSPACE_INTENTS.OPEN_CONTEXT,
            meta: {
                title: openInput.title,
                resourceRef: openInput.resourceRef,
                documentType: "studio-template",
                projectData: openInput.projectData,
                editorType: openViewId
            }
        }
    ];

    if (isNonEmptyString(openInput.preferredViewId) && openInput.preferredViewId !== openViewId) {
        steps.push({
            type: "intent",
            name: WORKSPACE_INTENTS.SET_ACTIVE_VIEW,
            meta: {
                contextRef: LAST_OPENED_CONTEXT_ALIAS,
                viewId: openInput.preferredViewId
            }
        });
    }

    return {
        steps: steps
    };
}

export function createStudioTemplatePlanner() {
    return function planStudioTemplate(request, input = {}) {
        let goalType = normalizeGoalType(request, input);

        if (goalType === STUDIO_TEMPLATE_PLANNING_GOALS.SWITCH_TO_SOURCE) {
            let viewId = findViewId(request, "source", null);
            if (!isNonEmptyString(viewId)) {
                throw createPlanningError("STUDIO_TEMPLATE_SOURCE_VIEW_REQUIRED", "Studio template planning requires a source view");
            }

            return {
                explanation: "Switch the active Studio template to the source view.",
                plan: createSetActiveViewPlan(viewId)
            };
        }

        if (goalType === STUDIO_TEMPLATE_PLANNING_GOALS.SWITCH_TO_CANVAS) {
            let viewId = findViewId(request, "visual", null);
            if (!isNonEmptyString(viewId)) {
                throw createPlanningError("STUDIO_TEMPLATE_CANVAS_VIEW_REQUIRED", "Studio template planning requires a canvas view");
            }

            return {
                explanation: "Switch the active Studio template to the canvas view.",
                plan: createSetActiveViewPlan(viewId)
            };
        }

        if (goalType === STUDIO_TEMPLATE_PLANNING_GOALS.REVIEW_ACTIVE_TEMPLATE) {
            let viewId = findViewId(request, "visual", null) || findViewId(request, "source", null);
            if (!isNonEmptyString(viewId)) {
                throw createPlanningError("STUDIO_TEMPLATE_REVIEW_VIEW_REQUIRED", "Studio template planning could not resolve a review view");
            }

            return {
                explanation: "Review the active Studio template in the canvas-first editor view.",
                plan: createSetActiveViewPlan(viewId)
            };
        }

        if (goalType === STUDIO_TEMPLATE_PLANNING_GOALS.OPEN_TEMPLATE) {
            return {
                explanation: "Open the requested Studio template resource.",
                plan: createOpenTemplatePlan(request, input)
            };
        }

        throw createPlanningError("STUDIO_TEMPLATE_GOAL_UNSUPPORTED", 'Studio template planning does not support goal "' + String(goalType) + '"');
    };
}

export default class StudioTemplatePlanningPlugin extends PlanningPlugin {

    constructor({
        name = "StudioTemplatePlanningPlugin",
        planner = null,
        ...options
    } = {}) {
        super({
            name: name,
            planner: typeof planner === "function" ? planner : createStudioTemplatePlanner(),
            ...options
        });
    }
}
