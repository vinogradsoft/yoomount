import {beforeEach, vi} from "vitest";
import {
    createContainerUiStub,
    createToolUiStub,
    resetComponentUiStubState
} from "./support/componentUiStubs.js";

if (typeof window === "undefined") {
    vi.mock("../src/components/ui/TabContainerUI.js", () => ({
        default: {
            createUi() {
                return createContainerUiStub({
                    defaultRole: "tabs"
                });
            }
        }
    }));

    vi.mock("../src/components/ui/TabUI.js", () => ({
        default: {
            createUi() {
                return createToolUiStub();
            }
        }
    }));
}

beforeEach(() => {
    resetComponentUiStubState();
});
