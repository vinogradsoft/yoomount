import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    FRAME_BEGIN_OPERATION_NOTICE,
    FRAME_CLEAR_OPERATION_NOTICES,
    FRAME_END_OPERATION_NOTICE,
    resolveFrameIntentDescriptor
} from "../FrameIntentNames";
import {
    normalizeFrameOperationNotice,
    normalizeFrameOperationNoticeId
} from "../Frame";

export default class FrameTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "FRAME_RUNTIME"
        });
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [FRAME_BEGIN_OPERATION_NOTICE]: resolveFrameIntentDescriptor(FRAME_BEGIN_OPERATION_NOTICE),
                [FRAME_END_OPERATION_NOTICE]: resolveFrameIntentDescriptor(FRAME_END_OPERATION_NOTICE),
                [FRAME_CLEAR_OPERATION_NOTICES]: resolveFrameIntentDescriptor(FRAME_CLEAR_OPERATION_NOTICES)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [FRAME_BEGIN_OPERATION_NOTICE]: this.acceptBeginOperationNotice.bind(this),
                [FRAME_END_OPERATION_NOTICE]: this.acceptEndOperationNotice.bind(this),
                [FRAME_CLEAR_OPERATION_NOTICES]: this.acceptClearOperationNotices.bind(this)
            }
        };
    }

    acceptBeginOperationNotice(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let noticeInput = payload.notice != null && typeof payload.notice === "object"
            ? payload.notice
            : {
                id: payload.noticeId || payload.id,
                color: payload.color,
                data: payload.data
            };
        let notice = normalizeFrameOperationNotice(noticeInput);
        return notice != null && component != null && typeof component.beginOperationNotice === "function"
            ? component.beginOperationNotice(notice)
            : false;
    }

    acceptEndOperationNotice(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let noticeId = normalizeFrameOperationNoticeId(payload.noticeId || payload.id);
        return noticeId != null && component != null && typeof component.endOperationNotice === "function"
            ? component.endOperationNotice(noticeId)
            : false;
    }

    acceptClearOperationNotices() {
        let component = this.getComponent();
        return component != null && typeof component.clearOperationNotices === "function"
            ? component.clearOperationNotices()
            : false;
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }
}
