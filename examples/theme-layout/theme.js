const {createDataRoleTemplate} = Yoomount.theme;

// В каждом варианте есть два места для шкалы. Роль center выбирает одно из них.
export function readerFrame(progressTarget) {
    return createDataRoleTemplate({
        html: `<div class="reader" data-ym-role="frame-root">
            <section class="preview">
                <div class="book">
                    <span>Путевые заметки</span>
                    <strong>Север</strong>
                    <div class="horizon" aria-hidden="true"></div>
                </div>
                <div class="progress" data-ym-role="book-progress"></div>
            </section>
            <aside>
                <div data-ym-role="reader-tools"></div>
                <div class="progress" data-ym-role="tools-progress"></div>
            </aside>
        </div>`,
        roles: {center: progressTarget, right: "reader-tools"},
        defaultRole: "center",
        requiredRoles: ["frame-root", "book-progress", "tools-progress", "reader-tools"]
    });
}

// Обоим ползункам нужна одна и та же область внутри панели.
const toolbar = createDataRoleTemplate({
    html: `<section data-ym-role="top-bar-root">
        <h2>Настройки книги</h2>
        <div data-ym-role="reader-fields"></div>
    </section>`,
    roles: {controls: "reader-fields"},
    defaultRole: "controls"
});

const slider = createDataRoleTemplate({
    html: `<div class="field" data-ym-role="slider-root">
        <label>
            <span data-ym-role="slider-label"></span>
            <input data-ym-role="slider-input" type="range" data-dnd-no-drag>
        </label>
        <output data-ym-role="slider-value"></output>
    </div>`,
    roles: {label: "slider-label", input: "slider-input", value: "slider-value"}
});

export const theme = {
    templatePack: "studio",
    templates: {Frame: readerFrame("book-progress"), TopBar: toolbar, Slider: slider}
};
