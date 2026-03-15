import DnDProgram from "./DnDProgram";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "./DnDConstants";
import {createSingleTargetFeedback} from "./DnDFeedbackPresets";
import LinearPlacementResolver from "./LinearPlacementResolver";
import {createLinearReorderPreview} from "./DnDPreviewPresets";
import {createResolvedPlacementZone} from "./DnDZonePresets";
import Slot from "../components/Slot";

function normalizeString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function escapeAttributeValue(value) {
    return String(value)
        .replaceAll("\\", "\\\\")
        .replaceAll("\"", "\\\"");
}

function resolveSourceSlotId(session = null) {
    let payload = session != null ? session.payload : null;
    let data = payload != null ? payload.data : null;
    return normalizeString(data != null ? data.slotId : null);
}

export default class PalettesDnDProgram extends DnDProgram {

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
            return "palettes:" + componentId;
        }
        return "palettes:group";
    }

    getSlotsSurfaceId(component) {
        return this.getScopeId(component) + ":slots";
    }

    getSlotsSelector(component) {
        if (component != null && typeof component.getSpaceSelector === "function") {
            let selector = component.getSpaceSelector();
            if (typeof selector === "string" && selector.length > 0) {
                return selector;
            }
        }

        return '[data-ym-role="panel-slots"]';
    }

    getSlotSelector(slotId) {
        return '[id="' + escapeAttributeValue(slotId) + '"]';
    }

    getReorderPreviewSelector() {
        return '[data-ym-dnd-preview="true"].cmln-dnd-slot-reorder-preview';
    }

    resolveOwnedSourceSlot(component, session = null) {
        let sourceSlotId = resolveSourceSlotId(session);
        if (sourceSlotId == null || component == null || typeof component.getComponent !== "function") {
            return null;
        }

        let slot = component.getComponent(sourceSlotId);
        if (!(slot instanceof Slot) || slot.getParent() !== component) {
            return null;
        }

        return slot;
    }

    resolveReorderCandidates(component, session = null) {
        let sourceSlot = this.resolveOwnedSourceSlot(component, session);
        if (!(sourceSlot instanceof Slot) || component == null || typeof component.getSlots !== "function") {
            return [];
        }

        let sourceSlotId = sourceSlot.getId();
        let slots = component.getSlots();
        if (!Array.isArray(slots)) {
            return [];
        }

        return slots.filter((slot) => {
            let slotId = slot instanceof Slot && typeof slot.getId === "function" ? slot.getId() : null;
            return typeof slotId === "string" && slotId.length > 0 && slotId !== sourceSlotId;
        });
    }

    resolveEndPlacement(component, session = null) {
        let candidates = this.resolveReorderCandidates(component, session);
        if (candidates.length < 1) {
            return null;
        }

        let lastSlot = candidates[candidates.length - 1];
        let lastSlotId = typeof lastSlot.getId === "function" ? lastSlot.getId() : null;
        if (typeof lastSlotId !== "string" || lastSlotId.length < 1) {
            return null;
        }

        return {
            position: "end",
            targetId: this.getSlotsSurfaceId(component),
            targetSlotId: lastSlotId
        };
    }

    resolveSlotsDropPlacement(component, session, data = null, {allowEnd = true} = {}) {
        let candidates = this.resolveReorderCandidates(component, session);
        if (candidates.length < 1) {
            return null;
        }

        return this.listPlacementResolver.resolve(session, {
            data: data,
            candidates: candidates.map((slot) => ({
                id: slot.getId(),
                element: typeof document !== "undefined"
                    ? document.getElementById(slot.getId())
                    : null
            })),
            createBeforePlacement: (candidate) => ({
                position: "before",
                targetId: this.getSlotsSurfaceId(component),
                targetSelector: this.getSlotSelector(candidate.id),
                targetSlotId: candidate.id
            }),
            createEndPlacement: () => allowEnd ? this.resolveEndPlacement(component, session) : null
        });
    }

    createSlotReorderDecisionMeta(component, {targetId = null, targetSelector = null, position = "before"} = {}) {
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
                variant: isEnd ? "palette-end-target" : "palette-reorder-target"
            }),
            preview: createLinearReorderPreview({
                position: position,
                targetId: isEnd ? targetId : null,
                targetSelector: isEnd ? null : targetSelector,
                containerTargetId: this.getSlotsSurfaceId(component),
                axis: "vertical",
                className: "cmln-dnd-inline-preview cmln-dnd-slot-preview cmln-dnd-slot-reorder-preview",
                anchorClosestRole: "slot-root",
                hideSourceInFlow: true
            })
        };
    }

    acceptResolvedSlotPlacement(component, session, placement = null) {
        let sourceSlot = this.resolveOwnedSourceSlot(component, session);
        let sourceSlotId = sourceSlot instanceof Slot ? sourceSlot.getId() : null;
        let targetSlotId = placement != null ? normalizeString(placement.targetSlotId) : null;
        let position = placement != null && placement.position === "end" ? "end" : "before";

        if (sourceSlotId == null || targetSlotId == null) {
            return {
                accepted: false,
                reason: "unsupported-target"
            };
        }

        if (sourceSlotId === targetSlotId) {
            return {
                accepted: false,
                reason: "same-source"
            };
        }

        return {
            accepted: true,
            effect: DND_EFFECTS.MOVE,
            meta: this.createSlotReorderDecisionMeta(component, {
                targetId: placement.targetId,
                targetSelector: placement.targetSelector,
                position: position
            })
        };
    }

    dropResolvedSlotPlacement(component, session, placement = null) {
        let sourceSlot = this.resolveOwnedSourceSlot(component, session);
        let sourceSlotId = sourceSlot instanceof Slot ? sourceSlot.getId() : null;
        let targetSlotId = placement != null ? normalizeString(placement.targetSlotId) : null;
        let isEnd = placement != null && placement.position === "end";

        if (sourceSlotId == null || targetSlotId == null
            || component == null || typeof component.moveSlotById !== "function") {
            return {
                accepted: false,
                reason: "unsupported-target"
            };
        }

        let moved = component.moveSlotById(sourceSlotId, targetSlotId, isEnd ? "after" : "before");
        if (session != null && typeof session.id === "string") {
            this.listPlacementResolver.clear(session);
        }

        return {
            accepted: moved === true,
            moved: moved === true,
            result: {
                sourceSlotId: sourceSlotId,
                targetSlotId: targetSlotId,
                position: isEnd ? "end" : "before"
            }
        };
    }

    getZones(component) {
        return [
            createResolvedPlacementZone({
                id: this.getSlotsSurfaceId(component),
                role: "palette-slots",
                groupId: this.getScopeId(component),
                selector: ({component: owner}) => this.getSlotsSelector(owner),
                feedbackLabel: "Palette",
                payloadType: DND_CONTENT_TYPES.PLUGIN_SLOT,
                resolvePlacement: ({component: owner, session, data}) => this.resolveSlotsDropPlacement(owner, session, data, {
                    allowEnd: true
                }),
                acceptResolved: ({component: owner, session, placement}) => this.acceptResolvedSlotPlacement(owner, session, placement),
                dropResolved: ({component: owner, session, placement}) => this.dropResolvedSlotPlacement(owner, session, placement)
            })
        ];
    }

}
