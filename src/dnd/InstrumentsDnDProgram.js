import DnDProgram from "./DnDProgram";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "./DnDConstants";
import {createSingleTargetFeedback} from "./DnDFeedbackPresets";
import LinearPlacementResolver from "./LinearPlacementResolver";
import {createLinearReorderPreview} from "./DnDPreviewPresets";
import {createResolvedPlacementZone} from "./DnDZonePresets";
import Tool from "../components/Tool";

function normalizeString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function escapeAttributeValue(value) {
    return String(value)
        .replaceAll("\\", "\\\\")
        .replaceAll("\"", "\\\"");
}

function resolveSourceToolId(session = null) {
    let payload = session != null ? session.payload : null;
    let data = payload != null ? payload.data : null;
    return normalizeString(data != null ? data.toolId : null);
}

export default class InstrumentsDnDProgram extends DnDProgram {

    constructor() {
        super();
        this.listPlacementResolver = new LinearPlacementResolver({
            axis: "vertical",
            threshold: 0.5,
            forwardThreshold: 0.32,
            backwardThreshold: 0.32
        });
    }

    getScopeId(component) {
        let componentId = component != null && typeof component.getId === "function"
            ? component.getId()
            : null;
        if (typeof componentId === "string" && componentId.length > 0) {
            return "instruments:" + componentId;
        }
        return "instruments:group";
    }

    getToolsSurfaceId(component) {
        return this.getScopeId(component) + ":tools";
    }

    getToolsSelector(component) {
        if (component != null && typeof component.getSpaceSelector === "function") {
            let selector = component.getSpaceSelector();
            if (typeof selector === "string" && selector.length > 0) {
                return selector;
            }
        }

        return '[data-ym-role="panel-slots"]';
    }

    getToolSelector(toolId) {
        return '[id="' + escapeAttributeValue(toolId) + '"]';
    }

    getReorderPreviewSelector() {
        return '[data-ym-dnd-preview="true"].cmln-dnd-tool-reorder-preview';
    }

    resolveOwnedSourceTool(component, session = null) {
        let sourceToolId = resolveSourceToolId(session);
        if (sourceToolId == null || component == null || typeof component.getToolById !== "function") {
            return null;
        }

        let tool = component.getToolById(sourceToolId);
        if (!(tool instanceof Tool) || tool.getParent() !== component) {
            return null;
        }

        return tool;
    }

    resolveReorderCandidates(component, session = null) {
        let sourceTool = this.resolveOwnedSourceTool(component, session);
        if (!(sourceTool instanceof Tool) || component == null || typeof component.getTools !== "function") {
            return [];
        }

        let sourceToolId = sourceTool.getId();
        let tools = component.getTools();
        if (!Array.isArray(tools)) {
            return [];
        }

        return tools.filter((tool) => {
            let toolId = tool instanceof Tool && typeof tool.getId === "function" ? tool.getId() : null;
            return typeof toolId === "string" && toolId.length > 0 && toolId !== sourceToolId;
        });
    }

    resolveEndPlacement(component, session = null) {
        let candidates = this.resolveReorderCandidates(component, session);
        if (candidates.length < 1) {
            return null;
        }

        let lastTool = candidates[candidates.length - 1];
        let lastToolId = typeof lastTool.getId === "function" ? lastTool.getId() : null;
        if (typeof lastToolId !== "string" || lastToolId.length < 1) {
            return null;
        }

        return {
            position: "end",
            targetId: this.getToolsSurfaceId(component),
            targetToolId: lastToolId
        };
    }

    resolveToolsDropPlacement(component, session, data = null, {allowEnd = true} = {}) {
        let candidates = this.resolveReorderCandidates(component, session);
        if (candidates.length < 1) {
            return null;
        }

        return this.listPlacementResolver.resolve(session, {
            data: data,
            candidates: candidates.map((tool) => ({
                id: tool.getId(),
                element: typeof document !== "undefined"
                    ? document.getElementById(tool.getId())
                    : null
            })),
            createBeforePlacement: (candidate) => ({
                position: "before",
                targetId: this.getToolsSurfaceId(component),
                targetSelector: this.getToolSelector(candidate.id),
                targetToolId: candidate.id
            }),
            createEndPlacement: () => allowEnd ? this.resolveEndPlacement(component, session) : null
        });
    }

    createToolReorderDecisionMeta(component, {targetId = null, targetSelector = null, position = "before"} = {}) {
        if (typeof targetId !== "string" || targetId.length < 1) {
            return null;
        }

        let isEnd = position === "end";
        return {
            feedback: createSingleTargetFeedback({
                bodyTarget: targetId,
                targetId: null,
                targetSelector: this.getReorderPreviewSelector(),
                state: "accept",
                over: true,
                variant: isEnd ? "instrument-end-target" : "instrument-reorder-target"
            }),
            preview: createLinearReorderPreview({
                position: position,
                targetId: isEnd ? targetId : null,
                targetSelector: isEnd ? null : targetSelector,
                containerTargetId: this.getToolsSurfaceId(component),
                axis: "vertical",
                className: "cmln-dnd-inline-preview cmln-dnd-tool-preview cmln-dnd-tool-reorder-preview",
                anchorClosestRole: "tool-root",
                hideSourceInFlow: true
            })
        };
    }

    acceptResolvedToolPlacement(component, session, placement = null) {
        let sourceTool = this.resolveOwnedSourceTool(component, session);
        let sourceToolId = sourceTool instanceof Tool ? sourceTool.getId() : null;
        let targetToolId = placement != null ? normalizeString(placement.targetToolId) : null;
        let position = placement != null && placement.position === "end" ? "end" : "before";

        if (sourceToolId == null || targetToolId == null) {
            return {
                accepted: false,
                reason: "unsupported-target"
            };
        }

        if (sourceToolId === targetToolId) {
            return {
                accepted: false,
                reason: "same-source"
            };
        }

        return {
            accepted: true,
            effect: DND_EFFECTS.MOVE,
            meta: this.createToolReorderDecisionMeta(component, {
                targetId: placement.targetId,
                targetSelector: placement.targetSelector,
                position: position
            })
        };
    }

    dropResolvedToolPlacement(component, session, placement = null) {
        let sourceTool = this.resolveOwnedSourceTool(component, session);
        let sourceToolId = sourceTool instanceof Tool ? sourceTool.getId() : null;
        let targetToolId = placement != null ? normalizeString(placement.targetToolId) : null;
        let isEnd = placement != null && placement.position === "end";

        if (sourceToolId == null || targetToolId == null
            || component == null || typeof component.moveItemById !== "function") {
            return {
                accepted: false,
                reason: "unsupported-target"
            };
        }

        let moved = component.moveItemById(sourceToolId, targetToolId, isEnd ? "after" : "before");
        if (session != null && typeof session.id === "string") {
            this.listPlacementResolver.clear(session);
        }

        return {
            accepted: moved === true,
            moved: moved === true,
            result: {
                sourceToolId: sourceToolId,
                targetToolId: targetToolId,
                position: isEnd ? "end" : "before"
            }
        };
    }

    getZones(component) {
        return [
            createResolvedPlacementZone({
                id: this.getToolsSurfaceId(component),
                role: "instrument-tools",
                groupId: this.getScopeId(component),
                selector: ({component: owner}) => this.getToolsSelector(owner),
                feedbackLabel: "Instruments",
                payloadType: DND_CONTENT_TYPES.INSTRUMENT_TOOL,
                resolvePlacement: ({component: owner, session, data}) => this.resolveToolsDropPlacement(owner, session, data, {
                    allowEnd: true
                }),
                acceptResolved: ({component: owner, session, placement}) => this.acceptResolvedToolPlacement(owner, session, placement),
                dropResolved: ({component: owner, session, placement}) => this.dropResolvedToolPlacement(owner, session, placement)
            })
        ];
    }

}
