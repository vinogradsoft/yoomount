// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import TabbedPane from "../../../src/components/TabbedPane.js";
import TabbedPaneTransportAdapter from "../../../src/components/transport/TabbedPaneTransportAdapter.js";
import {TABBED_PANE_SELECT_TAB} from "../../../src/components/TabbedPaneIntentNames.js";

describe("TabbedPaneTransportAdapter", () => {

    it("translates transport select intent into semantic workspace selection", () => {
        let tabbedPane = new TabbedPane();
        let adapter = new TabbedPaneTransportAdapter(tabbedPane);
        vi.spyOn(tabbedPane, "selectContext").mockReturnValue(true);

        let handled = adapter.getTransportHandlers().accept[TABBED_PANE_SELECT_TAB]({
            meta: {
                contextId: "ctx-a"
            }
        });

        expect(handled).toBe(true);
        expect(tabbedPane.selectContext).toHaveBeenCalledWith("ctx-a");
    });

});
