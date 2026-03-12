import {describe, expect, it, vi} from "vitest";
import EditorShell from "../../src/components/EditorShell.js";

describe("EditorShell", () => {

    it("syncs stored tab header controls to the attached tab api and clears the previous api on detach", () => {
        let shell = new EditorShell();
        let button = {
            getParent() {
                return null;
            }
        };
        let firstApi = {
            setHeaderControls: vi.fn(),
            clearHeaderControls: vi.fn()
        };
        let secondApi = {
            setHeaderControls: vi.fn(),
            clearHeaderControls: vi.fn()
        };

        shell.setTabHeaderControls([button]);
        shell.setTabApi(firstApi);

        expect(firstApi.setHeaderControls).toHaveBeenCalledWith([button]);
        expect(shell.getTabHeaderControls()).toEqual([button]);

        shell.setTabApi(secondApi);

        expect(firstApi.clearHeaderControls).toHaveBeenCalledTimes(1);
        expect(secondApi.setHeaderControls).toHaveBeenCalledWith([button]);

        shell.clearTabHeaderControls();

        expect(secondApi.clearHeaderControls).toHaveBeenCalledTimes(1);
        expect(shell.getTabHeaderControls()).toEqual([]);
    });

});
