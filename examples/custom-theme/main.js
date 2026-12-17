// Сохраняем роли, по которым ProgressBar находит шкалу и подпись.
const meter = {
    html: `<section class="meter" data-ym-role="progress-bar-root">
        <strong>Подготовка книги</strong>
        <output data-ym-role="progress-bar-label"></output>
        <div data-ym-role="progress-bar-track">
            <div data-ym-role="progress-bar-value"></div>
        </div>
    </section>`,
    roles: {
        track: '[data-ym-role="progress-bar-track"]',
        value: '[data-ym-role="progress-bar-value"]',
        label: '[data-ym-role="progress-bar-label"]'
    },
    requiredRoles: ["progress-bar-root", "progress-bar-track", "progress-bar-value", "progress-bar-label"]
};

const {frame} = await Yoomount.app.startYoomountApp({
    theme: {templates: {ProgressBar: meter}},
    layout: {children: [{component: "ProgressBar", role: "center", state: {value: 40}}]}
});

const [progress] = frame.getChildComponents();
document.querySelector("button").onclick = () => {
    progress.setValue(progress.getValue() === 100 ? 0 : progress.getValue() + 20);
};
