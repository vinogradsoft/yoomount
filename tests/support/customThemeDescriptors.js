export const CUSTOM_SLOT_TEMPLATE_DESCRIPTOR = Object.freeze({
    html: '<article class="custom-slot" data-ym-role="slot-root" data-dnd-draggable>'
        + '<div data-ym-role="slot-icon" data-dnd-draghandle="slot"></div>'
        + '<header data-ym-role="slot-head"><strong data-ym-role="slot-title"></strong></header>'
        + '<main data-ym-role="slot-content"></main>'
        + '<button type="button" data-ym-role="slot-resize-handle"></button>'
        + '</article>',
    roles: Object.freeze({
        head: '[data-ym-role="slot-head"]',
        control: '[data-ym-role="slot-content"]'
    }),
    defaultRole: "control",
    requiredRoles: Object.freeze([
        "slot-root",
        "slot-icon",
        "slot-head",
        "slot-title",
        "slot-content",
        "slot-resize-handle"
    ])
});
