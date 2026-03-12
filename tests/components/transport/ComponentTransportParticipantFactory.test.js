// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Instruments from "../../../src/components/Instruments.js";
import MenuBar from "../../../src/components/MenuBar.js";
import Palettes from "../../../src/components/Palettes.js";
import TabbedPane from "../../../src/components/TabbedPane.js";
import {createComponentTransportParticipant} from "../../../src/components/transport/ComponentTransportParticipantFactory.js";
import InstrumentsTransportAdapter from "../../../src/components/transport/InstrumentsTransportAdapter.js";
import MenuBarTransportAdapter from "../../../src/components/transport/MenuBarTransportAdapter.js";
import PalettesTransportAdapter from "../../../src/components/transport/PalettesTransportAdapter.js";
import TabbedPaneTransportAdapter from "../../../src/components/transport/TabbedPaneTransportAdapter.js";

describe("ComponentTransportParticipantFactory", () => {

    it("creates canonical adapters for built-in domain owners", () => {
        expect(createComponentTransportParticipant(new TabbedPane())).toBeInstanceOf(TabbedPaneTransportAdapter);
        expect(createComponentTransportParticipant(new MenuBar())).toBeInstanceOf(MenuBarTransportAdapter);
        expect(createComponentTransportParticipant(new Palettes())).toBeInstanceOf(PalettesTransportAdapter);
        expect(createComponentTransportParticipant(new Instruments())).toBeInstanceOf(InstrumentsTransportAdapter);
    });

});
