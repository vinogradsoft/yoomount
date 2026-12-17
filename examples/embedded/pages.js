// Материалы двух книжек. Здесь только разметка и статический текст автора.
const trips = {
    sea: {
        title: "У кромки воды",
        note: "Лодки остались на песке. На отливе мы дошли до острова пешком, а назад уже пришлось плыть.",
        route: "Кемь → Рабочеостровск → Соловки",
        plan: "Сначала свериться с таблицей приливов. У причала взять велосипеды и доехать до мыса.",
        sky: "#dceeea", back: "#75b7b7", front: "#286578",
        far: "M0 110 Q60 55 160 90 T470 70 L500 78 V150 H0Z",
        near: "M0 110 Q90 85 170 115 T500 92 V150H0Z",
        detail: '<path fill="#fff7de" d="M120 108h52l-12 10h-30zm24-5h-22l22-34zm5-45 22 45h-22z"/>'
    },
    mountains: {
        title: "Пока держится свет",
        note: "Солнце ещё на склоне, а в долине уже темно. На тропинке пахнет кедром и тёплой хвоей.",
        route: "Чемал → Ороктой → Еланда",
        plan: "Оставить машину у моста. К смотровой площадке выйти пораньше, пока тропа в тени.",
        sky: "#ffe0c4", back: "#cd8062", front: "#614358",
        far: "M0 119 128 35 185 82 254 21 411 140 500 87V150H0Z",
        near: "M0 70 101 120 177 86 240 114 333 67 458 130 500 95V150H0Z",
        detail: '<path fill="#fff8eb" d="M92 59 128 35 162 63 126 50zm113 5 49-43 62 47-53-19-13 9-6-9z"/>'
    }
};

function page(trip, route) {
    return {
        component: "HtmlSurface",
        state: {documentHtml: `<style>
            body { margin:0; background:#fffef9; color:#223138; font:16px/1.48 Georgia,serif }
            svg { display:block; width:100%; height:116px }
            h2 { font-size:clamp(19px,5vw,25px); margin:18px 22px 5px; line-height:1.15 }
            p { margin:0 22px 12px }
        </style>
        <svg viewBox="0 0 500 145" preserveAspectRatio="none" aria-hidden="true">
            <rect width="500" height="145" fill="${trip.sky}"/>
            <circle cx="393" cy="58" r="34" fill="#ff935d"/>
            <path d="${trip.far}" fill="${trip.back}"/><path d="${trip.near}" fill="${trip.front}"/>
            ${trip.detail}
        </svg>
        <h2>${route ? trip.route : trip.title}</h2><p>${route ? trip.plan : trip.note}</p>`}
    };
}

export function notebook(id) {
    const trip = trips[id];
    return {
        layout: {children: [{
            component: "TabbedPane", role: "center",
            runtime: {
                pluginId: "Tabs", instanceId: "notes",
                transport: {accept: {
                    TABBED_PANE_SELECT_TAB: {family: "command"},
                    TABBED_PANE_MOVE_TAB: {family: "command"}
                }}
            },
            state: {
                activeContextId: "journal",
                contexts: [
                    {contextId: "journal", title: "Дневник", closable: false, content: page(trip, false)},
                    {contextId: "route", title: "Маршрут", closable: false, content: page(trip, true)}
                ]
            }
        }]}
    };
}
