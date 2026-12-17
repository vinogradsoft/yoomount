// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import ColorPicker from "../../../src/components/ColorPicker.js";
import Frame from "../../../src/components/Frame.js";
import Instruments from "../../../src/components/Instruments.js";
import List from "../../../src/components/List.js";
import ModalDialog from "../../../src/components/ModalDialog.js";
import MenuBar from "../../../src/components/MenuBar.js";
import Palettes from "../../../src/components/Palettes.js";
import ProgressBar from "../../../src/components/ProgressBar.js";
import Slider from "../../../src/components/Slider.js";
import SplitPane from "../../../src/components/SplitPane.js";
import TabbedPane from "../../../src/components/TabbedPane.js";
import Table from "../../../src/components/Table.js";
import Tree from "../../../src/components/Tree.js";
import ExternalPluginHost from "../../../src/components/ExternalPluginHost.js";
import HtmlSelectionInspector from "../../../src/components/HtmlSelectionInspector.js";
import HtmlSurface from "../../../src/components/HtmlSurface.js";
import Component from "../../../src/components/Component.js";
import ComponentTransportParticipantFactory from "../../../src/components/transport/ComponentTransportParticipantFactory.js";
import ComponentTransportAdapter from "../../../src/components/transport/ComponentTransportAdapter.js";
import ColorPickerTransportAdapter from "../../../src/components/transport/ColorPickerTransportAdapter.js";
import FrameTransportAdapter from "../../../src/components/transport/FrameTransportAdapter.js";
import InstrumentsTransportAdapter from "../../../src/components/transport/InstrumentsTransportAdapter.js";
import ListTransportAdapter from "../../../src/components/transport/ListTransportAdapter.js";
import ModalDialogTransportAdapter from "../../../src/components/transport/ModalDialogTransportAdapter.js";
import MenuBarTransportAdapter from "../../../src/components/transport/MenuBarTransportAdapter.js";
import PalettesTransportAdapter from "../../../src/components/transport/PalettesTransportAdapter.js";
import ProgressBarTransportAdapter from "../../../src/components/transport/ProgressBarTransportAdapter.js";
import SliderTransportAdapter from "../../../src/components/transport/SliderTransportAdapter.js";
import SplitPaneTransportAdapter from "../../../src/components/transport/SplitPaneTransportAdapter.js";
import TabbedPaneTransportAdapter from "../../../src/components/transport/TabbedPaneTransportAdapter.js";
import TableTransportAdapter from "../../../src/components/transport/TableTransportAdapter.js";
import TreeTransportAdapter from "../../../src/components/transport/TreeTransportAdapter.js";
import ExternalPluginHostTransportAdapter from "../../../src/components/transport/ExternalPluginHostTransportAdapter.js";
import HtmlSelectionInspectorTransportAdapter from "../../../src/components/transport/HtmlSelectionInspectorTransportAdapter.js";
import HtmlSurfaceTransportAdapter from "../../../src/components/transport/HtmlSurfaceTransportAdapter.js";

class ProjectPanel extends Component {
}

class ProjectPanelTransportAdapter extends ComponentTransportAdapter {
}

describe("ComponentTransportParticipantFactory", () => {

    it("addresses a slider by its runtime name even if the class is minified", () => {
        class A extends Slider {}
        const slider = new A();
        const adapter = new ComponentTransportParticipantFactory().create(slider);
        expect(adapter.getPluginId()).toBe("Slider");
        expect(adapter.getPluginId()).toBe(slider.createRuntimeTarget().pluginId);
        slider.setRuntimePluginId("Hue");
        expect(adapter.getPluginId()).toBe("Hue");
    });

    it("creates canonical adapters for built-in domain owners", () => {
        let factory = new ComponentTransportParticipantFactory();

        expect(factory.create(new Frame())).toBeInstanceOf(FrameTransportAdapter);
        expect(factory.create(new TabbedPane())).toBeInstanceOf(TabbedPaneTransportAdapter);
        expect(factory.create(new MenuBar())).toBeInstanceOf(MenuBarTransportAdapter);
        expect(factory.create(new Palettes())).toBeInstanceOf(PalettesTransportAdapter);
        expect(factory.create(new SplitPane())).toBeInstanceOf(SplitPaneTransportAdapter);
        expect(factory.create(new Instruments())).toBeInstanceOf(InstrumentsTransportAdapter);
        expect(factory.create(new ColorPicker())).toBeInstanceOf(ColorPickerTransportAdapter);
        expect(factory.create(new List())).toBeInstanceOf(ListTransportAdapter);
        expect(factory.create(new ModalDialog())).toBeInstanceOf(ModalDialogTransportAdapter);
        expect(factory.create(new ProgressBar())).toBeInstanceOf(ProgressBarTransportAdapter);
        expect(factory.create(new Slider())).toBeInstanceOf(SliderTransportAdapter);
        expect(factory.create(new Table())).toBeInstanceOf(TableTransportAdapter);
        expect(factory.create(new Tree())).toBeInstanceOf(TreeTransportAdapter);
        expect(factory.create(new ExternalPluginHost())).toBeInstanceOf(ExternalPluginHostTransportAdapter);
        expect(factory.create(new HtmlSelectionInspector())).toBeInstanceOf(HtmlSelectionInspectorTransportAdapter);
        expect(factory.create(new HtmlSurface())).toBeInstanceOf(HtmlSurfaceTransportAdapter);
    });

    it("registers project-level component adapters without changing core defaults", () => {
        let factory = new ComponentTransportParticipantFactory({
            ProjectPanel: ProjectPanelTransportAdapter
        });
        let projectPanel = new ProjectPanel();
        let plainComponent = new Component();
        plainComponent.setName("ProjectPanel");

        expect(factory.create(projectPanel)).toBeInstanceOf(ProjectPanelTransportAdapter);
        expect(factory.create(plainComponent)).toBeInstanceOf(ProjectPanelTransportAdapter);
        expect(factory.create(new Component())).toBe(null);
    });

});
