// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import ComponentFactory from "../../src/bootstrap/ComponentFactory.js";
import ColorPicker from "../../src/components/ColorPicker.js";
import Component from "../../src/components/Component.js";
import DockArea from "../../src/components/DockArea.js";
import ExternalPluginHost from "../../src/components/ExternalPluginHost.js";
import FileDropZone from "../../src/components/FileDropZone.js";
import HtmlSnippet from "../../src/components/HtmlSnippet.js";
import HtmlSelectionInspector from "../../src/components/HtmlSelectionInspector.js";
import HtmlSurface from "../../src/components/HtmlSurface.js";
import List from "../../src/components/List.js";
import ModalDialog from "../../src/components/ModalDialog.js";
import ProgressBar from "../../src/components/ProgressBar.js";
import Slider from "../../src/components/Slider.js";
import SplitPane from "../../src/components/SplitPane.js";
import Table from "../../src/components/Table.js";
import Tree from "../../src/components/Tree.js";

class ProjectPanel extends Component {
}

class StaticNamedPanel extends Component {
}

StaticNamedPanel.componentName = "StaticNamedPanel";

describe("ComponentFactory", () => {

    it("keeps built-in components and allows platform users to register project components", () => {
        let factory = new ComponentFactory();

        factory.register("ProjectPanel", ProjectPanel);
        factory.register(StaticNamedPanel);

        expect(factory.has("TabbedPane")).toBe(true);
        expect(factory.create("ColorPicker")).toBeInstanceOf(ColorPicker);
        expect(factory.create("DockArea")).toBeInstanceOf(DockArea);
        expect(factory.create("ExternalPluginHost")).toBeInstanceOf(ExternalPluginHost);
        expect(factory.create("FileDropZone")).toBeInstanceOf(FileDropZone);
        expect(factory.create("HtmlSnippet")).toBeInstanceOf(HtmlSnippet);
        expect(factory.create("HtmlSelectionInspector")).toBeInstanceOf(HtmlSelectionInspector);
        expect(factory.create("HtmlSurface")).toBeInstanceOf(HtmlSurface);
        expect(factory.create("List")).toBeInstanceOf(List);
        expect(factory.create("ModalDialog")).toBeInstanceOf(ModalDialog);
        expect(factory.create("ProgressBar")).toBeInstanceOf(ProgressBar);
        expect(factory.create("Slider")).toBeInstanceOf(Slider);
        expect(factory.create("SplitPane")).toBeInstanceOf(SplitPane);
        expect(factory.create("Table")).toBeInstanceOf(Table);
        expect(factory.create("Tree")).toBeInstanceOf(Tree);
        expect(factory.has("ProjectPanel")).toBe(true);
        expect(factory.has("StaticNamedPanel")).toBe(true);
        expect(factory.create("ProjectPanel")).toBeInstanceOf(ProjectPanel);
        expect(factory.create("StaticNamedPanel")).toBeInstanceOf(StaticNamedPanel);
    });

    it("registers component maps passed to the constructor", () => {
        let factory = new ComponentFactory({
            ProjectPanel: ProjectPanel
        });

        expect(factory.create("ProjectPanel")).toBeInstanceOf(ProjectPanel);
    });

});
