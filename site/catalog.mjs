// Titles and short descriptions are shared by the gallery, the guides and example pages.
export const base = "/yoomount/";
export const repo = "https://github.com/vinogradsoft/yoomount";
export const examples = [
    {
        id: "basic-editor",
        title: "Две вкладки",
        group: "Основы",
        topic: "TabbedPane",
        guide: "getting-started",
        height: 370,
        summary: "Напишите черновик, перейдите в заметки и вернитесь. Попробуйте изменить порядок вкладок."
    },
    {
        id: "layout",
        title: "Редактор афиши",
        group: "Основы",
        topic: "SplitPane",
        guide: "guides/poster",
        height: 585,
        image: "editor",
        summary: "Выберите планету на афише и поменяйте её цвет в соседней панели."
    },
    {
        id: "embedded",
        title: "Две записные книжки",
        group: "Основы",
        topic: "app.mount",
        guide: "guides/embedding",
        height: 730,
        summary: "Закройте одну книжку и восстановите её на выбранной вкладке. Вторая останется открытой."
    },
    {
        id: "shared-model",
        title: "Одна модель, два графика",
        group: "Основы",
        topic: "AbstractModel",
        guide: "guides/shared-model",
        height: 760,
        image: "shared-model",
        summary: "Исправьте температуру на одном графике. Оба представления читают один объект."
    },
    {
        id: "custom-component",
        title: "Масштаб",
        group: "Расширения",
        topic: "ComponentFactory",
        guide: "guides/components",
        height: 315,
        summary: "Добавьте ползунку действие сброса и зарегистрируйте свой класс в фабрике."
    },
    {
        id: "custom-theme",
        title: "Индикатор готовности",
        group: "Расширения",
        topic: "ProgressBar",
        guide: "guides/themes",
        height: 370,
        summary: "Замените разметку шкалы прогресса и проверьте, какие части обновляет компонент."
    },
    {
        id: "theme-layout",
        title: "Тема окна",
        group: "Расширения",
        topic: "Frame",
        guide: "guides/theme-layout",
        height: 745,
        image: "theme-layout",
        summary: "Перенесите панель под обложку. Посмотрите, как роли связывают тему с конфигурацией."
    },
    {
        id: "custom-plugin",
        title: "Счётчик слов",
        group: "Расширения",
        topic: "ExternalPluginHost",
        guide: "guides/plugins",
        height: 400,
        summary: "Подключите текстовое поле как внешний плагин и добавьте пару слов в заметку."
    },
    {
        id: "rooms",
        title: "Комнаты и подписки",
        group: "Сообщения",
        topic: "Bus",
        guide: "guides/rooms",
        height: 795,
        image: "rooms",
        summary: "Сравните, кто получит показания трёх метеостанций при разных областях подписки."
    },
    {
        id: "lazy-plugin",
        title: "Ленивая загрузка плагина",
        group: "Сообщения",
        topic: "DeferredPluginEndpoint",
        guide: "guides/lazy-plugin",
        height: 810,
        image: "lazy-plugin",
        summary: "Отправьте точки маршрута через Worker. Проследите, как суррогат передаёт команды плагину."
    },
    {
        id: "replay",
        title: "Запись и повтор",
        group: "Сообщения",
        topic: "BusRecorder",
        guide: "guides/replay",
        height: 650,
        image: "replay",
        summary: "Запишите серию переходов и воспроизведите её с локальной очередью и через Worker."
    },
    {
        id: "devtools",
        title: "Сигналы с орбиты",
        group: "Сообщения",
        topic: "DevTools",
        guide: "guides/devtools",
        height: 865,
        image: "devtools",
        summary: "Проследите весь путь команды, найдите её получателя и повторите переключение каналов."
    },
    {
        id: "drag-and-drop",
        title: "Приём файлов",
        group: "Перетаскивание",
        topic: "FileDropZone",
        guide: "guides/drag-and-drop",
        height: 365,
        summary: "Перетащите файл или выберите его на диске. Сравните, какие расширения разрешены."
    },
    {
        id: "custom-dnd",
        title: "Порядок слайдов",
        group: "Перетаскивание",
        topic: "DraggableProgram",
        guide: "guides/custom-dnd",
        height: 695,
        image: "slide-preview",
        summary: "Переставьте слайды и посмотрите, почему обложка сохраняет первое место."
    },
    {
        id: "dnd-conversion",
        title: "Из каталога в программу",
        group: "Перетаскивание",
        topic: "DropZoneProgram",
        guide: "guides/dnd-conversion",
        height: 865,
        image: "dnd-conversion",
        summary: "Превратите карточку фильма в сеанс. Сравните поля двух моделей и посмотрите время начала."
    }
];

export const guides = [
    [
        "Начало работы",
        [
            ["Обзор документации", "overview"],
            ["Первые две вкладки", "getting-started"],
            ["От скрипта к ES-модулю", "guides/migration"],
            ["Встраивание в страницу", "guides/embedding"],
            ["JavaScript, React и Vue", "guides/frameworks"],
            ["TypeScript и JSON Schema", "guides/types"],
            ["Редактор афиши", "guides/poster"]
        ]
    ],
    [
        "Компоненты",
        [
            ["Как выбрать компонент", "components/"],
            ["Вкладки и документы", "components/tabs"],
            ["Компоновка окна", "components/layout"],
            ["Списки, деревья и таблицы", "components/collections"],
            ["Общая модель данных", "guides/shared-model"],
            ["Свой компонент", "guides/components"],
            ["Сохранение состояния", "guides/state"]
        ]
    ],
    [
        "Сообщения и плагины",
        [
            ["Как общаются компоненты", "guides/messages"],
            ["Комнаты и типы плагинов", "guides/rooms"],
            ["Очереди и Worker", "guides/queue"],
            ["Запись и повтор", "guides/replay"],
            ["Внешний плагин", "guides/plugins"],
            ["Ленивая загрузка", "guides/lazy-plugin"],
            ["DevTools", "guides/devtools"]
        ]
    ],
    [
        "Интерфейс",
        [
            ["Темы и шаблоны", "guides/themes"],
            ["Размещение компонентов", "guides/theme-layout"],
            ["Перетаскивание", "guides/drag-and-drop"],
            ["Своя программа DnD", "guides/custom-dnd"],
            ["Преобразование при переносе", "guides/dnd-conversion"]
        ]
    ],
    [
        "Справочник",
        [
            ["Стабильность API", "reference/stability"],
            ["Публичный API", "reference/api"],
            ["Поля конфигурации", "reference/config"],
            ["Роли в шаблонах", "reference/templates"],
            ["Методы и состояния DnD", "reference/dnd"],
            ["Если что-то не работает", "troubleshooting"],
            ["Устройство библиотеки", "contributing/architecture"]
        ]
    ]
];
