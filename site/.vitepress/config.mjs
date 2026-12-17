import path from "node:path";
import {defineConfig} from "vitepress";
import {base, guides, repo} from "../catalog.mjs";
import {englishGuides} from "../english.mjs";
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

function navigation(english) {
    const prefix = english ? "/en/" : "/";
    const t = (ru, en) => (english ? en : ru);
    const sections = english ? englishGuides : guides;
    return {
        nav: [
            {
                text: t("Руководства", "Guides"),
                link: prefix + "overview",
                activeMatch: "^" + prefix + "(overview|guides/|getting-started)"
            },
            {text: t("Компоненты", "Components"), link: prefix + "components/"},
            {text: t("Примеры", "Examples"), link: prefix + "examples/"},
            {
                text: t("Справочник", "Reference"),
                link: prefix + "reference/api",
                activeMatch: "^" + prefix + "reference/"
            }
        ],
        sidebar: sections.map(([text, pages]) => ({
            text,
            items: pages.map(([text, slug]) => ({text, link: prefix + slug}))
        })),
        editLink: {pattern: page => page.frontmatter.editUrl, text: t("Предложить правку на GitHub", "Edit on GitHub")},
        langMenuLabel: t("Выбрать язык", "Change language"),
        returnToTopLabel: t("К началу", "Back to top"),
        sidebarMenuLabel: t("Разделы", "Menu"),
        darkModeSwitchLabel: t("Тема", "Appearance"),
        lightModeSwitchTitle: t("Включить светлую тему", "Switch to light theme"),
        darkModeSwitchTitle: t("Включить тёмную тему", "Switch to dark theme"),
        skipToContentLabel: t("К содержимому", "Skip to content"),
        outline: {level: [2, 3], label: t("На этой странице", "On this page")},
        docFooter: {prev: t("Назад", "Previous"), next: t("Дальше", "Next")},
        notFound: {
            title: t("Страница не найдена", "Page not found"),
            quote: t(
                "Поищите нужную тему в руководствах или откройте каталог примеров.",
                "Search the guides or browse the examples."
            ),
            linkLabel: t("На главную Yoomount", "Yoomount home"),
            linkText: t("На главную", "Go home"),
            link: prefix
        },
        footer: {
            message: 'Yoomount · <a href="' + repo + '/blob/main/LICENSE">' + t("Лицензия ISC", "ISC license") + "</a>"
        }
    };
}

export default defineConfig({
    base,
    srcDir: "content",
    lang: "ru-RU",
    title: "Yoomount",
    description: "Библиотека JavaScript для редакторов в браузере. Вкладки, панели, модели, плагины и перетаскивание.",
    locales: {
        root: {label: "Русский", lang: "ru-RU", themeConfig: navigation(false)},
        en: {
            label: "English",
            lang: "en-US",
            description:
                "A JavaScript library for building browser editors with tabs, panels, shared models, plugins and drag and drop.",
            themeConfig: navigation(true)
        }
    },
    head: [
        ["link", {rel: "icon", type: "image/svg+xml", href: base + "brand/yoomount-icon.svg"}],
        ["meta", {name: "theme-color", content: "#2015ff"}]
    ],
    markdown: {
        theme: {light: "github-light", dark: "github-dark"},
        config(md) {
            // VitePress carries the fragment across languages. Keep native permalinks
            // and let each heading answer to the translated section's id as well.
            md.renderer.rules.heading_open = (tokens, index, options, env, renderer) => {
                const tag = renderer.renderToken(tokens, index, options);
                const outline = env.frontmatter?.translatedOutline;
                if (!outline) return tag;
                env.translatedIds ??= md
                    .parse(outline, {})
                    .filter(token => token.type === "heading_open")
                    .map(token => token.attrGet("id"));
                const id = env.translatedIds.shift();
                return !id || id === tokens[index].attrGet("id")
                    ? tag
                    : tag + `<span aria-hidden="true" id="${md.utils.escapeHtml(id)}"></span>`;
            };
            const fence = md.renderer.rules.fence;
            md.renderer.rules.fence = (tokens, index, options, env, renderer) => {
                const html = fence(tokens, index, options, env, renderer);
                return env.relativePath?.startsWith("en/")
                    ? html
                    : html.replace('title="Copy Code"', 'title="Скопировать код"');
            };
        }
    },
    themeConfig: {
        siteTitle: false,
        logo: {light: "/brand/yoomount.svg", dark: "/brand/yoomount-dark.svg", alt: "Yoomount"},
        socialLinks: [{icon: "github", link: repo, ariaLabel: "GitHub"}],
        search: {provider: "local", options: {locales: {root: {translations}}}}
    },
    vite: {
        plugins: [
            {
                name: "yoomount-docs-sources",
                configureServer(server) {
                    prepareDocs({watch: true});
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
