<script setup>
import {computed} from "vue";
import {withBase} from "vitepress";
import {repo} from "../../catalog.mjs";
import {useCatalog} from "./useCatalog.js";
import ExampleCards from "./ExampleCards.vue";

const {t, local, english, examples} = useCatalog();
const featured = computed(() =>
    ["shared-model", "dnd-conversion", "lazy-plugin"].map(id => examples.value.find(item => item.id === id))
);
</script>

<template>
    <main class="ym-page ym-home">
        <div class="ym-intro">
            <section>
                <p class="ym-eyebrow"><i></i> {{ t("Библиотека на JavaScript", "JavaScript library") }}</p>
                <h1 v-if="english">Build your<br />own editor<br /><span>in the browser</span></h1>
                <h1 v-else>Соберите<br />свой редактор<br /><span>в браузере</span></h1>
                <p class="ym-intro-copy">
                    {{
                        t(
                            "Вкладки, панели и перетаскивание уже готовы. Добавьте свои компоненты и свяжите их через общую модель или шину сообщений.",
                            "Start with tabs, panels and drag and drop. Add your own components and connect them through a shared model or the message bus."
                        )
                    }}
                </p>
                <div class="ym-actions">
                    <a class="ym-primary" :href="local('/getting-started.html')">
                        {{ t("Начать с двух вкладок", "Start with two tabs") }} <span>→</span>
                    </a>
                    <a class="ym-secondary" :href="local('/examples/')">{{ t("Все примеры", "All examples") }}</a>
                </div>
            </section>
            <figure class="ym-showcase">
                <div class="ym-canvas">
                    <iframe
                        :title="t('Редактор афиши', 'Poster editor')"
                        :src="withBase('/live/examples/layout/?compact')"
                    ></iframe>
                </div>
                <figcaption>
                    <span v-if="english">Select the planet, enter <code>mint</code> in Цвет and click <b>Set</b>.</span>
                    <span v-else>Выберите планету, введите <code>mint</code> в поле «Цвет» и нажмите <b>Set</b>.</span>
                    <a :href="local('/examples/layout.html')">{{ t("Разобрать пример", "Explore the demo") }} →</a>
                </figcaption>
            </figure>
        </div>

        <section class="ym-featured">
            <div class="ym-heading">
                <h2>{{ t("Как это устроено", "How it works") }}</h2>
                <a :href="local('/examples/')"
                    >{{ t(`Все ${examples.length} примеров`, `All ${examples.length} examples`) }} →</a
                >
            </div>
            <ExampleCards :items="featured" featured />
        </section>

        <section class="ym-paths">
            <div>
                <h2>{{ t("Подключите к своему сайту", "Add it to your site") }}</h2>
                <p>
                    {{
                        t(
                            "Используйте обычный скрипт или ES-модуль. В пакете есть типы TypeScript и схемы JSON. У библиотеки нет обязательных внешних зависимостей.",
                            "Use a classic script or an ES module. The package includes TypeScript declarations and JSON schemas and has no runtime dependencies."
                        )
                    }}
                </p>
                <a :href="local('/guides/embedding.html')"
                    >{{ t("Встроить два редактора на страницу", "Embed two editors on one page") }} →</a
                >
            </div>
            <nav :aria-label="t('Короткие маршруты', 'Quick links')">
                <a :href="local('/guides/frameworks.html')"
                    >{{ t("JavaScript, React и Vue", "JavaScript, React and Vue") }} <span>→</span></a
                >
                <a :href="local('/guides/types.html')"
                    >{{ t("Подсказки для конфигурации", "Configuration hints") }} <span>→</span></a
                >
                <a :href="local('/guides/devtools.html')"
                    >{{ t("Знакомство с DevTools", "Explore DevTools") }} <span>→</span></a
                >
                <a :href="local('/reference/stability.html')"
                    >{{ t("Стабильность API", "API stability") }} <span>→</span></a
                >
                <a :href="repo + '/blob/main/CONTRIBUTING.md'"
                    >{{ t("Участие в разработке", "Contributing") }} <span>↗</span></a
                >
            </nav>
        </section>
    </main>
</template>
