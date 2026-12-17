import path from "node:path";
import {defineConfig} from "vitepress";
import {base, guides, repo} from "../catalog.mjs";
import {prepareDocs} from "../../scripts/prepare-docs.mjs";

const translations = {
    button: {buttonText: "Поиск", buttonAriaLabel: "Поиск по документации"},
    modal: {
        displayDetails: "Показать подробности",
        resetButtonTitle: "Очистить",
        backButtonTitle: "Назад",
        noResultsText: "Ничего не найдено",
        footer: {
            selectText: "открыть",
            selectKeyAriaLabel: "Ввод",
            navigateText: "выбрать",
            navigateUpKeyAriaLabel: "Вверх",
            navigateDownKeyAriaLabel: "Вниз",
            closeText: "закрыть",
            closeKeyAriaLabel: "Отмена"
        }
    }
};

export default defineConfig({
    base,
    srcDir: "content",
    lang: "ru-RU",
    title: "Yoomount",
    description: "Библиотека JavaScript для редакторов в браузере. Вкладки, панели, модели, плагины и перетаскивание.",
    head: [
        ["link", {rel: "icon", type: "image/svg+xml", href: base + "brand/yoomount-icon.svg"}],
        ["meta", {name: "theme-color", content: "#2015ff"}]
    ],
    markdown: {
        theme: {light: "github-light", dark: "github-dark"},
        codeCopyButtonTitle: "Скопировать код"
    },
    themeConfig: {
        siteTitle: false,
        logo: {light: "/brand/yoomount.svg", dark: "/brand/yoomount-dark.svg", alt: "Yoomount"},
        nav: [
            {text: "Руководства", link: "/overview", activeMatch: "^/(overview|guides/|getting-started)"},
            {text: "Компоненты", link: "/components/"},
            {text: "Примеры", link: "/examples/"},
            {text: "Справочник", link: "/reference/api", activeMatch: "^/reference/"}
        ],
        sidebar: guides.map(([text, pages]) => ({
            text,
            items: pages.map(([text, slug]) => ({text, link: "/" + slug}))
        })),
        socialLinks: [{icon: "github", link: repo, ariaLabel: "GitHub"}],
        search: {provider: "local", options: {translations}},
        editLink: {pattern: page => page.frontmatter.editUrl, text: "Предложить правку на GitHub"},
        returnToTopLabel: "К началу",
        sidebarMenuLabel: "Разделы",
        darkModeSwitchLabel: "Тема",
        lightModeSwitchTitle: "Включить светлую тему",
        darkModeSwitchTitle: "Включить тёмную тему",
        skipToContentLabel: "К содержимому",
        outline: {level: [2, 3], label: "На этой странице"},
        docFooter: {prev: "Назад", next: "Дальше"},
        notFound: {
            title: "Страница не найдена",
            quote: "Поищите нужную тему в руководствах или откройте каталог примеров.",
            linkLabel: "На главную Yoomount",
            linkText: "На главную"
        },
        footer: {message: 'Yoomount · <a href="' + repo + '/blob/main/LICENSE">Лицензия ISC</a>'}
    },
    vite: {
        plugins: [
            {
                name: "yoomount-docs-sources",
                configureServer(server) {
                    // VitePress handles directory URLs as guide pages, even inside public/.
                    server.middlewares.use((request, response, next) => {
                        if (request.url.startsWith(base + "live/examples/")) {
                            request.url = request.url.replace(/\/(?=\?|$)/, "/index.html");
                        }
                        next();
                    });
                    const sources = ["docs", "examples", "dist"].map(name => path.resolve(name) + path.sep);
                    server.watcher.add(sources);
                    let timer;
                    const regenerate = file => {
                        if (!sources.some(dir => file.startsWith(dir))) return;
                        clearTimeout(timer);
                        timer = setTimeout(() => {
                            try {
                                prepareDocs({watch: true});
                            } catch (error) {
                                server.config.logger.error(error.message);
                            }
                        }, 120);
                    };
                    server.watcher.on("change", regenerate).on("add", regenerate);
                    server.httpServer?.once("close", () => clearTimeout(timer));
                }
            }
        ]
    }
});
