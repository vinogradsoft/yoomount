import {createFeedback, createFeedbackTarget} from "./DnDFeedbackSpecFactory";

export function createSingleTargetFeedback({
    bodyTarget = null,
    targetId = null,
    targetSelector = null,
    state = "accept",
    over = false,
    variant = null
} = {}) {
    return createFeedback({
        bodyTarget: bodyTarget,
        targets: [
            createFeedbackTarget({
                id: targetId,
                selector: targetSelector,
                state: state,
                over: over,
                variant: variant
            })
        ]
    });
}

export function createPrimarySecondaryFeedback({
    bodyTarget = null,
    primaryTargetId = null,
    primaryTargetSelector = null,
    primaryState = "accept",
    primaryOver = true,
    primaryVariant = null,
    secondaryTargetId = null,
    secondaryTargetSelector = null,
    secondaryState = "accept",
    secondaryOver = false,
    secondaryVariant = null
} = {}) {
    return createFeedback({
        bodyTarget: bodyTarget,
        targets: [
            createFeedbackTarget({
                id: primaryTargetId,
                selector: primaryTargetSelector,
                state: primaryState,
                over: primaryOver,
                variant: primaryVariant
            }),
            createFeedbackTarget({
                id: secondaryTargetId,
                selector: secondaryTargetSelector,
                state: secondaryState,
                over: secondaryOver,
                variant: secondaryVariant
            })
        ]
    });
}

export function createTargetWithOutlineFeedback({
    bodyTarget = null,
    targetId = null,
    targetSelector = null,
    targetState = "accept",
    targetOver = true,
    targetVariant = null,
    outlineTargetId = null,
    outlineTargetSelector = null,
    outlineState = "accept",
    outlineOver = false,
    outlineVariant = "workspace-outline"
} = {}) {
    return createPrimarySecondaryFeedback({
        bodyTarget: bodyTarget,
        primaryTargetId: targetId,
        primaryTargetSelector: targetSelector,
        primaryState: targetState,
        primaryOver: targetOver,
        primaryVariant: targetVariant,
        secondaryTargetId: outlineTargetId,
        secondaryTargetSelector: outlineTargetSelector,
        secondaryState: outlineState,
        secondaryOver: outlineOver,
        secondaryVariant: outlineVariant
    });
}
