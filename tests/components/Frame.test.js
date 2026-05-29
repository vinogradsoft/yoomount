// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Frame from "../../src/components/Frame.js";
import {
    FRAME_BEGIN_OPERATION_NOTICE,
    FRAME_CLEAR_OPERATION_NOTICES,
    FRAME_END_OPERATION_NOTICE
} from "../../src/components/FrameIntentNames.js";

function getRoot(frame) {
    let html = frame.getHtml();
    return html != null && typeof html.get === "function"
        ? html.get()
        : null;
}

describe("Frame", () => {

    it("applies operation notices to frame background state", () => {
        let frame = new Frame();
        let root = getRoot(frame);

        expect(root).toBeInstanceOf(Element);
        expect(root.classList.contains("blue-rotate")).toBe(false);
        expect(root.getAttribute("data-ym-state-operation-notice")).toBe(null);

        expect(frame.beginOperationNotice("indexing", "rgb(0 148 207 / 0.16)")).toBe(true);
        expect(frame.hasOperationNotice("indexing")).toBe(true);
        expect(frame.getActiveOperationNotice()).toMatchObject({
            id: "indexing",
            color: "rgb(0 148 207 / 0.16)"
        });
        expect(root.classList.contains("blue-rotate")).toBe(true);
        expect(root.getAttribute("data-ym-state-operation-notice")).toBe("true");
        expect(root.style.getPropertyValue("--bg-main-accent").trim()).toBe("rgb(0 148 207 / 0.16)");

        expect(frame.beginOperationNotice({
            id: "build",
            color: "rgb(255 170 40 / 0.16)",
            data: {
                source: "smoke"
            }
        })).toBe(true);
        expect(frame.getOperationNotices().map((notice) => notice.id)).toEqual(["indexing", "build"]);
        expect(frame.getActiveOperationNotice()).toMatchObject({
            id: "build",
            color: "rgb(255 170 40 / 0.16)",
            data: {
                source: "smoke"
            }
        });
        expect(root.style.getPropertyValue("--bg-main-accent").trim()).toBe("rgb(255 170 40 / 0.16)");

        expect(frame.endOperationNotice("build")).toBe(true);
        expect(frame.getActiveOperationNotice()).toMatchObject({
            id: "indexing",
            color: "rgb(0 148 207 / 0.16)"
        });
        expect(root.classList.contains("blue-rotate")).toBe(true);
        expect(root.style.getPropertyValue("--bg-main-accent").trim()).toBe("rgb(0 148 207 / 0.16)");

        expect(frame.endOperationNotice("indexing")).toBe(true);
        expect(frame.getActiveOperationNotice()).toBe(null);
        expect(root.classList.contains("blue-rotate")).toBe(false);
        expect(root.getAttribute("data-ym-state-operation-notice")).toBe(null);
        expect(root.style.getPropertyValue("--bg-main-accent")).toBe("");
    });

    it("keeps restarted operation notice as the latest active notice", () => {
        let frame = new Frame();

        frame.beginOperationNotice("indexing", "rgb(0 148 207 / 0.16)");
        frame.beginOperationNotice("build", "rgb(255 170 40 / 0.16)");
        frame.beginOperationNotice("indexing", "rgb(220 80 255 / 0.16)");

        expect(frame.getOperationNotices().map((notice) => notice.id)).toEqual(["build", "indexing"]);
        expect(frame.getActiveOperationNotice()).toMatchObject({
            id: "indexing",
            color: "rgb(220 80 255 / 0.16)"
        });

        frame.clearOperationNotices();
        expect(frame.getOperationNotices()).toEqual([]);
        expect(frame.getActiveOperationNotice()).toBe(null);
    });

    it("requests operation notice changes through frame messages with local fallback", () => {
        let frame = new Frame();
        let sent = [];
        frame.setRuntimeIdentity({
            pluginId: "RootFrame",
            instanceId: "rootFrame",
            room: "workspace.frame"
        });
        frame.setSender({
            sendMessage(message) {
                sent.push(message);
            }
        });

        expect(frame.requestBeginOperationNotice({
            id: "indexing",
            color: "rgb(0 148 207 / 0.16)",
            data: {
                phase: "scan"
            }
        })).toBe(true);
        expect(frame.getActiveOperationNotice()).toBe(null);
        expect(sent[0]).toMatchObject({
            head: "job",
            body: {
                name: FRAME_BEGIN_OPERATION_NOTICE,
                family: "command",
                room: "workspace.frame",
                semantic: "transient",
                transient: true,
                meta: {
                    noticeId: "indexing",
                    color: "rgb(0 148 207 / 0.16)",
                    data: {
                        phase: "scan"
                    },
                    target: {
                        pluginId: "RootFrame",
                        instanceId: "rootFrame"
                    }
                }
            }
        });

        expect(frame.requestEndOperationNotice("indexing")).toBe(true);
        expect(sent[1]).toMatchObject({
            body: {
                name: FRAME_END_OPERATION_NOTICE,
                meta: {
                    noticeId: "indexing",
                    target: {
                        pluginId: "RootFrame",
                        instanceId: "rootFrame"
                    }
                }
            }
        });

        expect(frame.requestClearOperationNotices()).toBe(true);
        expect(sent[2]).toMatchObject({
            body: {
                name: FRAME_CLEAR_OPERATION_NOTICES,
                meta: {
                    target: {
                        pluginId: "RootFrame",
                        instanceId: "rootFrame"
                    }
                }
            }
        });

        frame.setSender(null);
        expect(frame.requestBeginOperationNotice("local", "rgb(255 170 40 / 0.16)")).toBe(true);
        expect(frame.getActiveOperationNotice()).toMatchObject({
            id: "local",
            color: "rgb(255 170 40 / 0.16)"
        });
    });

});
