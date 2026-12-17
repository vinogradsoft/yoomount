<script setup>
import {withBase} from "vitepress";
import {examples, repo} from "../../catalog.mjs";
import ExampleCards from "./ExampleCards.vue";

const featured = ["shared-model", "dnd-conversion", "lazy-plugin"].map(id => examples.find(item => item.id === id));
</script>

<template>
    <main class="ym-page ym-home">
        <div class="ym-intro">
            <section>
                <p class="ym-eyebrow"><i></i> Библиотека на JavaScript</p>
                <h1>Соберите<br />свой редактор<br /><span>в браузере</span></h1>
                <p class="ym-intro-copy">
                    Вкладки, панели и перетаскивание уже готовы. Добавьте свои компоненты и свяжите их через общую
                    модель или шину сообщений.
                </p>
                <div class="ym-actions">
                    <a class="ym-primary" :href="withBase('/getting-started.html')"
                        >Начать с двух вкладок <span>→</span></a
                    >
                    <a class="ym-secondary" :href="withBase('/examples/')">Все примеры</a>
                </div>
            </section>
            <figure class="ym-showcase">
                <div class="ym-canvas">
                    <iframe title="Редактор афиши" :src="withBase('/live/examples/layout/?compact')"></iframe>
                </div>
                <figcaption>
                    <span>Выберите планету, введите <code>mint</code> в поле «Цвет» и нажмите <b>Set</b>.</span>
                    <a :href="withBase('/examples/layout.html')">Разобрать пример →</a>
                </figcaption>
            </figure>
        </div>

        <section class="ym-featured">
            <div class="ym-heading">
                <h2>Как это устроено</h2>
                <a :href="withBase('/examples/')">Все {{ examples.length }} примеров →</a>
            </div>
            <ExampleCards :items="featured" featured />
        </section>

        <section class="ym-paths">
            <div>
                <h2>Подключите к своему сайту</h2>
                <p>
                    Используйте обычный скрипт или ES-модуль. В пакете есть типы TypeScript и схемы JSON. У библиотеки
                    нет обязательных внешних зависимостей.
                </p>
                <a :href="withBase('/guides/embedding.html')">Встроить два редактора на страницу →</a>
            </div>
            <nav aria-label="Короткие маршруты">
                <a :href="withBase('/guides/types.html')">Подсказки для конфигурации <span>→</span></a>
                <a :href="withBase('/guides/devtools.html')">Знакомство с DevTools <span>→</span></a>
                <a :href="withBase('/reference/stability.html')">Стабильность API <span>→</span></a>
                <a :href="repo + '/blob/main/CONTRIBUTING.md'">Участие в разработке <span>↗</span></a>
            </nav>
        </section>
    </main>
</template>
