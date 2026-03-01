import PlanningPlugin from "./PlanningPlugin";
import {ACTIVE_CONTEXT_ALIAS, LAST_OPENED_CONTEXT_ALIAS} from "../planning/PlanAliases";
import {WORKSPACE_INTENTS} from "./WorkspaceIntentNames";

export const TEMPLATE_HTML_PLANNING_GOALS = Object.freeze({
    REVIEW_ACTIVE_TEMPLATE: "template-html:review-active-template",
    SWITCH_TO_SOURCE: "template-html:switch-to-source",
    SWITCH_TO_CANVAS: "template-html:switch-to-canvas",
    OPEN_TEMPLATE: "template-html:open-template"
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

function createOpenTemplatePlan(request, input = {}) {
    let source = input.template != null && typeof input.template === "object"
        ? input.template
        : input;
    let title = isNonEmptyString(source.title) ? source.title : null;
    let resourceRef = isNonEmptyString(source.resourceRef) ? source.resourceRef : null;
    let projectData = source.projectData != null && typeof source.projectData === "object" ? source.projectData : {};
    let preferredViewId = isNonEmptyString(source.preferredViewId)
        ? source.preferredViewId
        : (isNonEmptyString(source.viewId) ? source.viewId : null);

    if (!isNonEmptyString(title)) {
        throw createPlanningError("TEMPLATE_HTML_TITLE_REQUIRED", "Template HTML planning requires title for OPEN_TEMPLATE");
    }

    if (!isNonEmptyString(resourceRef)) {
        throw createPlanningError("TEMPLATE_HTML_RESOURCE_REQUIRED", "Template HTML planning requires resourceRef for OPEN_TEMPLATE");
    }

    let openViewId = preferredViewId || findViewId(request, "visual", null) || findViewId(request, "source", null);
    let steps = [
        {
            type: "intent",
            name: WORKSPACE_INTENTS.OPEN_CONTEXT,
            meta: {
                title: title,
                resourceRef: resourceRef,
                documentType: "template-html",
                projectData: projectData,
                editorType: openViewId
            }
        }
    ];

    if (isNonEmptyString(preferredViewId) && preferredViewId !== openViewId) {
        steps.push({
            type: "intent",
            name: WORKSPACE_INTENTS.SET_ACTIVE_VIEW,
            meta: {
                contextRef: LAST_OPENED_CONTEXT_ALIAS,
                viewId: preferredViewId
            }
        });
    }

    return {
        steps: steps
    };
}

export function createTemplateHtmlPlanner() {
    return function planTemplateHtml(request, input = {}) {
        let goalType = normalizeGoalType(request, input);

        if (goalType === TEMPLATE_HTML_PLANNING_GOALS.SWITCH_TO_SOURCE) {
            let viewId = findViewId(request, "source", null);
            if (!isNonEmptyString(viewId)) {
                throw createPlanningError("TEMPLATE_HTML_SOURCE_VIEW_REQUIRED", "Template HTML planning requires a source view");
            }

            return {
                explanation: "Switch the active template to the source view.",
                plan: createSetActiveViewPlan(viewId)
            };
        }

        if (goalType === TEMPLATE_HTML_PLANNING_GOALS.SWITCH_TO_CANVAS) {
            let viewId = findViewId(request, "visual", null);
            if (!isNonEmptyString(viewId)) {
                throw createPlanningError("TEMPLATE_HTML_CANVAS_VIEW_REQUIRED", "Template HTML planning requires a canvas view");
            }

            return {
                explanation: "Switch the active template to the canvas view.",
                plan: createSetActiveViewPlan(viewId)
            };
        }

        if (goalType === TEMPLATE_HTML_PLANNING_GOALS.REVIEW_ACTIVE_TEMPLATE) {
            let viewId = findViewId(request, "source", null) || findViewId(request, "visual", null);
            if (!isNonEmptyString(viewId)) {
                throw createPlanningError("TEMPLATE_HTML_REVIEW_VIEW_REQUIRED", "Template HTML planning could not resolve a review view");
            }

            return {
                explanation: "Review the active template in the preferred editor view.",
                plan: createSetActiveViewPlan(viewId)
            };
        }

        if (goalType === TEMPLATE_HTML_PLANNING_GOALS.OPEN_TEMPLATE) {
            return {
                explanation: "Open the requested template resource.",
                plan: createOpenTemplatePlan(request, input)
            };
        }

        throw createPlanningError("TEMPLATE_HTML_GOAL_UNSUPPORTED", 'Template HTML planning does not support goal "' + String(goalType) + '"');
    };
}

export default class TemplateHtmlPlanningPlugin extends PlanningPlugin {

    constructor({
        name = "TemplateHtmlPlanningPlugin",
        planner = null,
        ...options
    } = {}) {
        super({
            name: name,
            planner: typeof planner === "function" ? planner : createTemplateHtmlPlanner(),
            ...options
        });
    }
}
