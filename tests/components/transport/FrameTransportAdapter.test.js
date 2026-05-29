// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Frame from "../../../src/components/Frame.js";
import {
    FRAME_BEGIN_OPERATION_NOTICE,
    FRAME_CLEAR_OPERATION_NOTICES,
    FRAME_END_OPERATION_NOTICE,
    FRAME_INTENT_FAMILY,
    resolveFrameIntentDescriptor
} from "../../../src/components/FrameIntentNames.js";
import FrameTransportAdapter from "../../../src/components/transport/FrameTransportAdapter.js";

describe("FrameTransportAdapter", () => {

    it("declares operation notice messages as transient commands", () => {
        [
            FRAME_BEGIN_OPERATION_NOTICE,
            FRAME_END_OPERATION_NOTICE,
            FRAME_CLEAR_OPERATION_NOTICES
        ].forEach((name) => {
            expect(resolveFrameIntentDescriptor(name)).toEqual({
                family: FRAME_INTENT_FAMILY,
                semantic: "transient",
                transient: true,
                recordable: false,
                replayable: false
            });
        });

        let adapter = new FrameTransportAdapter(new Frame());
        [
            FRAME_BEGIN_OPERATION_NOTICE,
            FRAME_END_OPERATION_NOTICE,
            FRAME_CLEAR_OPERATION_NOTICES
        ].forEach((name) => {
            expect(adapter.getTransportMessageDescriptors().accept[name]).toMatchObject({
                family: "command",
                semantic: "transient",
                transient: true,
                recordable: false,
                replayable: false
            });
        });
    });

    it("updates frame operation notices through the root api", () => {
        let frame = new Frame();
        let adapter = new FrameTransportAdapter(frame);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[FRAME_BEGIN_OPERATION_NOTICE]({
            meta: {
                noticeId: "indexing",
                color: "rgb(0 148 207 / 0.16)",
                data: {
                    phase: "scan"
                }
            }
        })).toBe(true);
        expect(frame.getActiveOperationNotice()).toMatchObject({
            id: "indexing",
            color: "rgb(0 148 207 / 0.16)",
            data: {
                phase: "scan"
            }
        });

        expect(handlers[FRAME_BEGIN_OPERATION_NOTICE]({
            meta: {
                notice: {
                    id: "build",
                    color: "rgb(255 170 40 / 0.16)"
                }
            }
        })).toBe(true);
        expect(frame.getOperationNotices().map((notice) => notice.id)).toEqual(["indexing", "build"]);

        expect(handlers[FRAME_END_OPERATION_NOTICE]({
            meta: {
                noticeId: "build"
            }
        })).toBe(true);
        expect(frame.getActiveOperationNotice()).toMatchObject({
            id: "indexing"
        });

        expect(handlers[FRAME_CLEAR_OPERATION_NOTICES]({
            meta: {}
        })).toBe(true);
        expect(frame.getOperationNotices()).toEqual([]);
    });

    it("rejects non-canonical payload locations", () => {
        let frame = new Frame();
        let adapter = new FrameTransportAdapter(frame);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[FRAME_BEGIN_OPERATION_NOTICE]({
            payload: {
                noticeId: "indexing"
            }
        })).toBe(false);
        expect(handlers[FRAME_BEGIN_OPERATION_NOTICE]({
            noticeId: "indexing"
        })).toBe(false);
        expect(frame.getOperationNotices()).toEqual([]);

        frame.beginOperationNotice("indexing");
        expect(handlers[FRAME_END_OPERATION_NOTICE]({
            payload: {
                noticeId: "indexing"
            }
        })).toBe(false);
        expect(frame.hasOperationNotice("indexing")).toBe(true);
    });

});
