import {examples, guides} from "./catalog.mjs";

// Keep the same page order, demo code and paths in both languages.
const groups = {
    "Начало работы": "Getting started",
    Компоненты: "Components",
    "Сообщения и плагины": "Messages and plugins",
    Интерфейс: "User interface",
    Справочник: "Reference",
    Основы: "Basics",
    Расширения: "Extensions",
    Сообщения: "Messages",
    Перетаскивание: "Drag and drop"
};

const titles = {
    overview: "Documentation overview",
    "getting-started": "Your first two tabs",
    "guides/migration": "From script to ES module",
    "guides/embedding": "Embed an editor",
    "guides/frameworks": "JavaScript, React and Vue",
    "guides/types": "TypeScript and JSON Schema",
    "guides/poster": "Poster editor",
    "components/": "Choose a component",
    "components/tabs": "Tabs and documents",
    "components/layout": "Window layout",
    "components/collections": "Lists, trees and tables",
    "guides/shared-model": "Share a data model",
    "guides/components": "Custom components",
    "guides/state": "Restore the workspace",
    "guides/messages": "How panels communicate",
    "guides/rooms": "Rooms and plugin types",
    "guides/queue": "Queues and Workers",
    "guides/replay": "Record and replay",
    "guides/plugins": "External plugins",
    "guides/lazy-plugin": "Lazy loading",
    "guides/devtools": "DevTools",
    "guides/themes": "Themes and templates",
    "guides/theme-layout": "Place child components",
    "guides/drag-and-drop": "Drag and drop",
    "guides/custom-dnd": "Custom drag behavior",
    "guides/dnd-conversion": "Convert on drop",
    "reference/stability": "API stability",
    "reference/api": "Browser API",
    "reference/config": "Configuration fields",
    "reference/templates": "Template roles",
    "reference/dnd": "DnD methods and states",
    troubleshooting: "Troubleshooting",
    "contributing/architecture": "How Yoomount works"
};

const captions = {
    "basic-editor": ["Two tabs", "Write a draft, switch to Notes and come back. Drag a tab to change the order."],
    layout: ["Poster editor", "Select a planet on the poster and change its color in the properties panel."],
    embedded: ["Two notebooks", "Close one notebook and reopen it on the same tab while the other stays open."],
    "shared-model": ["One model, two charts", "Edit one evening temperature. Both charts read the same object."],
    "custom-component": [
        "Zoom control",
        "Add a reset button to a slider and register your own class with the factory."
    ],
    "custom-theme": ["Progress meter", "Replace the markup and watch which parts of the meter change with each step."],
    "theme-layout": [
        "Reader theme",
        "Move the settings below the book cover. Follow each role from configuration to the page."
    ],
    "custom-plugin": ["Word counter", "Mount a text field as an external plugin and write a few words in the note."],
    rooms: [
        "Rooms and subscriptions",
        "Take readings at three weather stations. Predict which observers will hear each result."
    ],
    "lazy-plugin": [
        "Lazy plugin loading",
        "Send waypoints through a Worker and watch a surrogate hand the commands to the route planner."
    ],
    replay: [
        "Record and replay",
        "Record a series of tab switches and replay it with either a local queue or a Worker."
    ],
    devtools: ["Signals from orbit", "Trace a command, find its recipient and replay a channel change."],
    "drag-and-drop": ["File drop zone", "Drop a file or choose one from disk. See which file types the zone accepts."],
    "custom-dnd": ["Slide order", "Rearrange the slides, cancel a drag and see what keeps the cover in first place."],
    "dnd-conversion": [
        "From catalog to schedule",
        "Turn a film card into a screening. Compare the models and see the schedule change."
    ]
};

export const englishGuides = guides.map(([group, pages]) => [
    groups[group],
    pages.map(([, slug]) => [titles[slug], slug])
]);

export const englishExamples = examples.map(item => {
    const [title, summary] = captions[item.id];
    return {...item, title, summary, group: groups[item.group]};
});
