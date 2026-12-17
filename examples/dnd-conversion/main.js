import {Catalog, FilmCard, Schedule} from "./components.js";

const films = [
    {title: "Тихий берег", director: "Лена Соколова", year: 2025, minutes: 24, poster: "coast"},
    {title: "Перигей", director: "Тимур Нуров", year: 2024, minutes: 16, poster: "orbit"},
    {title: "Окна напротив", director: "Вера Ли", year: 2025, minutes: 32, poster: "windows"},
    {title: "После дождя", director: "Михаил Орлов", year: 2023, minutes: 21, poster: "rain"}
];

const board = Yoomount.theme.createDataRoleTemplate({
    html: `<div class="board" data-ym-role="frame-root">
        <div data-ym-role="catalog"></div>
        <div data-ym-role="schedule"></div>
    </div>`,
    roles: ["catalog", "schedule"]
});
const {frame} = await Yoomount.app.startYoomountApp({theme: {templates: {Frame: board}}});
const schedule = new Schedule();
const catalog = new Catalog(film => schedule.schedule(film));
frame.addTo("catalog", catalog);
frame.addTo("schedule", schedule);
for (const film of films) catalog.addTo("films", new FilmCard(film));
catalog.transform(catalog);

const keep = document.querySelector("#keep");
keep.onchange = () => { schedule.keepFilm = keep.checked; };
keep.onchange();
