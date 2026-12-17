<script setup>
import {computed, onBeforeUnmount, onMounted, ref} from "vue";
import {withBase} from "vitepress";
import {repo} from "../../catalog.mjs";
import {useCatalog} from "./useCatalog.js";
import ExampleFrame from "./ExampleFrame.vue";

const props = defineProps({
    example: {type: String, required: true},
    files: {type: String, required: true}
});
const {t, local, english, examples} = useCatalog();
const item = computed(() => examples.value.find(example => example.id === props.example));
const files = props.files.split(",");
const tabs = computed(() => t(["Демо", "Код", "Как это работает"], ["Demo", "Code", "How it works"]));
const tab = ref(0);
const started = ref(false);
const file = ref(0);
const revision = ref(0);
const nav = ref(null);
const url = withBase("/live/examples/" + props.example + "/");
const source = computed(() => repo + "/blob/main/examples/" + props.example + "/" + files[file.value]);

function fromHash() {
    const hash = location.hash.slice(1);
    const index = files.findIndex(name => "file-" + name === hash);
    if (index !== -1) file.value = index;
    tab.value = index !== -1 || hash === "code" ? 1 : hash === "explanation" ? 2 : 0;
    if (tab.value === 0) started.value = true;
}

function select(index, fileIndex = file.value) {
    if (index === 0) started.value = true;
    tab.value = index;
    file.value = fileIndex;
    const fragment = ["", "#file-" + files[file.value], "#explanation"][index];
    if (fragment === location.hash) return;
    const oldURL = location.href;
    history.replaceState(history.state, "", location.pathname + location.search + fragment);
    // Keep VitePress language links in sync with the selected source file.
    window.dispatchEvent(new HashChangeEvent("hashchange", {oldURL, newURL: location.href}));
}

function handleKeys(event) {
    const next = {ArrowRight: tab.value + 1, ArrowLeft: tab.value - 1, End: tabs.value.length - 1, Home: 0}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select((next + tabs.value.length) % tabs.value.length);
    nav.value.children[tab.value].focus();
}

function openSource(event) {
    const link = event.target.closest("a");
    if (!link || link.pathname !== location.pathname || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const index = files.findIndex(name => "#file-" + name === link.hash);
    if (index < 0) return;
    event.preventDefault();
    select(1, index);
}

onMounted(() => {
    fromHash();
    window.addEventListener("hashchange", fromHash);
});
onBeforeUnmount(() => window.removeEventListener("hashchange", fromHash));
</script>

<template>
    <main class="ym-page ym-workspace">
        <div class="ym-trail">
            <a :href="local('/examples/')">← {{ t("Все примеры", "All examples") }}</a>
            <span>{{ item.topic }}</span>
        </div>
        <h1>{{ item.title }}</h1>
        <p class="ym-intro-copy">{{ item.summary }}</p>

        <section class="ym-workbench">
            <header class="ym-toolbar">
                <div
                    ref="nav"
                    class="ym-tabs"
                    role="tablist"
                    :aria-label="t('Пример', 'Example')"
                    @keydown="handleKeys"
                >
                    <button
                        v-for="(name, index) in tabs"
                        :key="name"
                        type="button"
                        role="tab"
                        :aria-selected="tab === index"
                        :tabindex="tab === index ? 0 : -1"
                        :aria-controls="'demo-pane-' + index"
                        @click="select(index)"
                    >
                        {{ name }}
                    </button>
                </div>
                <div class="ym-controls">
                    <button
                        v-if="tab === 0"
                        :aria-label="t('Перезапустить пример', 'Restart demo')"
                        :title="t('Перезапустить пример', 'Restart demo')"
                        @click="revision++"
                        type="button"
                    >
                        ↻
                    </button>
                    <a :href="url" target="_blank" rel="noopener">{{ t("Открыть отдельно", "Open in new tab") }} ↗</a>
                </div>
            </header>
            <div v-show="tab === 0" id="demo-pane-0" role="tabpanel" :aria-label="tabs[0]" class="ym-preview">
                <ExampleFrame v-if="started" :key="revision" :item="item" />
            </div>
            <div v-show="tab === 1" id="demo-pane-1" role="tabpanel" :aria-label="tabs[1]">
                <div class="ym-files">
                    <button
                        v-for="(name, index) in files"
                        :key="name"
                        type="button"
                        :aria-pressed="file === index"
                        @click="select(1, index)"
                    >
                        {{ name }}
                    </button>
                    <a :href="source" target="_blank" rel="noopener">GitHub ↗</a>
                </div>
                <div class="vp-doc ym-source">
                    <slot :name="'file' + file"></slot>
                </div>
            </div>
            <div
                v-show="tab === 2"
                id="demo-pane-2"
                role="tabpanel"
                :aria-label="tabs[2]"
                class="vp-doc ym-explanation"
                @click="openSource"
            >
                <h2>{{ t("Попробуйте сами", "Try it yourself") }}</h2>
                <slot name="explanation"></slot>
                <h2>{{ t("Запуск на своём компьютере", "Run locally") }}</h2>
                <p v-if="english">
                    In the repository root, run <code>npm ci</code> and <code>npm run dev</code>. Open
                    <code>/examples/{{ item.id }}/</code> on the server printed in the terminal.
                </p>
                <p v-else>
                    В корне проекта выполните <code>npm ci</code> и <code>npm run dev</code>. Откройте адрес из
                    терминала и выберите «{{ item.title }}».
                </p>
            </div>
        </section>
        <div class="ym-workspace-links">
            <a :href="local('/' + item.guide + '.html')">{{ t("Подробное руководство", "Read the guide") }} →</a>
            <a :href="repo + '/tree/main/examples/' + item.id">{{ t("Исходники на GitHub", "Source on GitHub") }} ↗</a>
        </div>
    </main>
</template>
