import type {Runtime} from "./index.mjs";

export type Section = "Components" | "Plugins" | "Rooms" | "Messages" | "Timeline" | "Replay" | "DnD";

export interface DevToolsOptions {
    /** Provide the same copy of Yoomount when using the classic script. */
    api?: typeof import("./index.mjs");
    section?: Section;
    /** Number of recent send and dispatch records to retain. Defaults to 200. */
    limit?: number;
    /** Only these command names may be replayed. Empty by default. */
    allowReplay?: readonly string[];
}

export interface DevTools {
    show(section: Section): void;
    refresh(): void;
    destroy(): boolean;
}

export function attachDevTools(
    editor: Runtime,
    target: string | HTMLElement,
    options?: DevToolsOptions
): Promise<DevTools>;
