import {describe, expect, it} from "vitest";
import PLUGIN_DEFINITION_REPLAY_POLICY_PACK from "../../src/bus/PluginDefinitionReplayPolicyPack.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";
import {createRuntimePluginDefinitionDescriptor} from "../../src/bus/RuntimePluginDefinitionDescriptor.js";
import EditorUndoRuntime from "../../src/components/EditorUndoRuntime.js";
import {
    EDITOR_UNDO_CAPTURE_SNAPSHOT,
    EDITOR_UNDO_REDO,
    EDITOR_UNDO_SNAPSHOT_CAPTURED,
    EDITOR_UNDO_UNDO
} from "../../src/components/EditorUndoRuntimeIntentNames.js";
import TaskRuntime from "../../src/components/TaskRuntime.js";
import {
    TASK_RUNTIME_CANCEL_TASK,
    TASK_RUNTIME_RUN_TASK,
    TASK_RUNTIME_TASK_COMPLETED
} from "../../src/components/TaskRuntimeIntentNames.js";

describe("runtime command replay policy", () => {

    it("contributes task and undo runtime commands without recording lifecycle facts", () => {
        let registry = new PluginDefinitionRegistry();
        registry.upsert(createRuntimePluginDefinitionDescriptor(new TaskRuntime({
            instanceId: "tasks",
            room: "workspace.tasks"
        })));
        registry.upsert(createRuntimePluginDefinitionDescriptor(new EditorUndoRuntime({
            instanceId: "undo",
            room: "workspace.undo"
        })));

        let bus = {
            getPluginDefinitionRegistry() {
                return registry;
            }
        };

        let recordAllowlist = PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist({bus});
        let replayAllowlist = PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist({bus});

        expect(recordAllowlist).toEqual(expect.arrayContaining([
            TASK_RUNTIME_RUN_TASK,
            TASK_RUNTIME_CANCEL_TASK,
            EDITOR_UNDO_CAPTURE_SNAPSHOT,
            EDITOR_UNDO_UNDO,
            EDITOR_UNDO_REDO
        ]));
        expect(replayAllowlist).toEqual(expect.arrayContaining([
            TASK_RUNTIME_RUN_TASK,
            TASK_RUNTIME_CANCEL_TASK,
            EDITOR_UNDO_CAPTURE_SNAPSHOT,
            EDITOR_UNDO_UNDO,
            EDITOR_UNDO_REDO
        ]));
        expect(recordAllowlist).not.toContain(TASK_RUNTIME_TASK_COMPLETED);
        expect(recordAllowlist).not.toContain(EDITOR_UNDO_SNAPSHOT_CAPTURED);
        expect(replayAllowlist).not.toContain(TASK_RUNTIME_TASK_COMPLETED);
        expect(replayAllowlist).not.toContain(EDITOR_UNDO_SNAPSHOT_CAPTURED);
    });

});
