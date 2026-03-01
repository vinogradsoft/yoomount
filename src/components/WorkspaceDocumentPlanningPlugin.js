import PlanningPlugin from "./PlanningPlugin";
import {ACTIVE_CONTEXT_ALIAS, LAST_OPENED_CONTEXT_ALIAS} from "../planning/PlanAliases";
import {WORKSPACE_INTENTS} from "./WorkspaceIntentNames";

export const WORKSPACE_DOCUMENT_PLANNING_GOALS = Object.freeze({
    REVIEW_ACTIVE_DOCUMENT: "workspace-document:review-active-document",
    SWITCH_TO_SOURCE: "workspace-document:switch-to-source",
    SWITCH_TO_VISUAL: "workspace-document:switch-to-visual",
    OPEN_RESOURCE: "workspace-document:open-resource"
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

function resolveReviewViewId(request) {
    let digest = request != null && request.stateDigest != null && typeof request.stateDigest === "object"
        ? request.stateDigest
        : {};
    let currentViewId = isNonEmptyString(digest.activeViewId) ? digest.activeViewId : null;
    let sourceViewId = findViewId(request, "source", null);
    let visualViewId = findViewId(request, "visual", null);

    if (digest.kind === "json-menu-resource" || digest.source === "json-menu") {
        return sourceViewId || currentViewId;
    }

    if (digest.contentType === "plugin-slot" || isNonEmptyString(digest.pluginName)) {
        return visualViewId || currentViewId;
    }

    if (sourceViewId != null) {
        return sourceViewId;
    }

    if (visualViewId != null) {
        return visualViewId;
    }

    return currentViewId;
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
    let source = input.document != null && typeof input.document === "object"
        ? input.document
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

function createOpenResourcePlan(request, input = {}) {
    let openInput = normalizeOpenInput(input);
    if (!isNonEmptyString(openInput.title)) {
        throw createPlanningError("WORKSPACE_DOCUMENT_TITLE_REQUIRED", "Workspace document planning requires title for OPEN_RESOURCE");
    }

    if (!isNonEmptyString(openInput.resourceRef)) {
        throw createPlanningError("WORKSPACE_DOCUMENT_RESOURCE_REQUIRED", "Workspace document planning requires resourceRef for OPEN_RESOURCE");
    }

    let openViewId = openInput.preferredViewId || findViewId(request, "visual", null) || findViewId(request, "source", null);
    let steps = [
        {
            type: "intent",
            name: WORKSPACE_INTENTS.OPEN_CONTEXT,
            meta: {
                title: openInput.title,
                resourceRef: openInput.resourceRef,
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

export function createWorkspaceDocumentPlanner() {
    return function planWorkspaceDocument(request, input = {}) {
        let goalType = normalizeGoalType(request, input);

        if (goalType === WORKSPACE_DOCUMENT_PLANNING_GOALS.SWITCH_TO_SOURCE) {
            let viewId = findViewId(request, "source", null);
            if (!isNonEmptyString(viewId)) {
                throw createPlanningError("WORKSPACE_DOCUMENT_SOURCE_VIEW_REQUIRED", "Workspace document planning requires a source view");
            }

            return {
                explanation: "Switch the active workspace document to the source view.",
                plan: createSetActiveViewPlan(viewId)
            };
        }

        if (goalType === WORKSPACE_DOCUMENT_PLANNING_GOALS.SWITCH_TO_VISUAL) {
            let viewId = findViewId(request, "visual", null);
            if (!isNonEmptyString(viewId)) {
                throw createPlanningError("WORKSPACE_DOCUMENT_VISUAL_VIEW_REQUIRED", "Workspace document planning requires a visual view");
            }

            return {
                explanation: "Switch the active workspace document to the visual view.",
                plan: createSetActiveViewPlan(viewId)
            };
        }

        if (goalType === WORKSPACE_DOCUMENT_PLANNING_GOALS.REVIEW_ACTIVE_DOCUMENT) {
            let viewId = resolveReviewViewId(request);
            if (!isNonEmptyString(viewId)) {
                throw createPlanningError("WORKSPACE_DOCUMENT_REVIEW_VIEW_REQUIRED", "Workspace document planning could not resolve a review view");
            }

            return {
                explanation: "Review the active workspace document in the preferred editor view.",
                plan: createSetActiveViewPlan(viewId)
            };
        }

        if (goalType === WORKSPACE_DOCUMENT_PLANNING_GOALS.OPEN_RESOURCE) {
            return {
                explanation: "Open the requested workspace document resource.",
                plan: createOpenResourcePlan(request, input)
            };
        }

        throw createPlanningError("WORKSPACE_DOCUMENT_GOAL_UNSUPPORTED", 'Workspace document planning does not support goal "' + String(goalType) + '"');
    };
}

export default class WorkspaceDocumentPlanningPlugin extends PlanningPlugin {

    constructor({
        name = "WorkspaceDocumentPlanningPlugin",
        planner = null,
        ...options
    } = {}) {
        super({
            name: name,
            planner: typeof planner === "function" ? planner : createWorkspaceDocumentPlanner(),
            ...options
        });
    }
}
