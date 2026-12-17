<script setup>
import {computed, onBeforeUnmount, onMounted, ref} from "vue";
import {withBase} from "vitepress";
import {examples, repo} from "../../catalog.mjs";

const props = defineProps({
    example: {type: String, required: true},
    files: {type: String, required: true}
});
const item = examples.find(example => example.id === props.example);
const files = props.files.split(",");
const tabs = ["Демо", "Код", "Как это работает"];
const tab = ref(0);
const file = ref(0);
const revision = ref(0);
const nav = ref(null);
const url = withBase("/live/examples/" + item.id + "/");
const source = computed(() => repo + "/blob/main/examples/" + item.id + "/" + files[file.value]);

function fromHash() {
    const hash = location.hash.slice(1);
    const index = files.findIndex(name => "file-" + name === hash);
    file.value = index === -1 ? 0 : index;
    tab.value = index !== -1 || hash === "code" ? 1 : hash === "explanation" ? 2 : 0;
}

function select(index, fileIndex = file.value) {
    tab.value = index;
    file.value = fileIndex;
    const fragment = ["", "#file-" + files[file.value], "#explanation"][index];
    history.replaceState(history.state, "", location.pathname + location.search + fragment);
}

function handleKeys(event) {
    const next = {ArrowRight: tab.value + 1, ArrowLeft: tab.value - 1, End: tabs.length - 1, Home: 0}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select((next + tabs.length) % tabs.length);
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
            <a :href="withBase('/examples/')">← Все примеры</a>
            <span>{{ item.topic }}</span>
        </div>
        <h1>{{ item.title }}</h1>
        <p class="ym-intro-copy">{{ item.summary }}</p>

        <section class="ym-workbench">
            <header class="ym-toolbar">
                <div ref="nav" class="ym-tabs" role="tablist" aria-label="Пример" @keydown="handleKeys">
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
                        aria-label="Перезапустить пример"
                        title="Перезапустить пример"
                        @click="revision++"
                        type="button"
                    >
                        ↻
                    </button>
                    <a :href="url" target="_blank" rel="noopener">Открыть отдельно ↗</a>
                </div>
            </header>
            <div v-show="tab === 0" id="demo-pane-0" role="tabpanel" :aria-label="tabs[0]" class="ym-preview">
                <iframe
                    :key="revision"
                    :src="url"
                    :title="item.title"
                    :style="{height: item.height + 'px'}"
                    allowfullscreen
                />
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
                <h2>Попробуйте сами</h2>
                <slot name="explanation"></slot>
                <h2>Запуск на своём компьютере</h2>
                <p>
                    В корне проекта выполните <code>npm ci</code> и <code>npm run dev</code>. Откройте адрес из
                    терминала и выберите «{{ item.title }}».
                </p>
            </div>
        </section>
        <div class="ym-workspace-links">
            <a :href="withBase('/' + item.guide + '.html')">Подробное руководство →</a>
            <a :href="repo + '/tree/main/examples/' + item.id">Исходники на GitHub ↗</a>
        </div>
    </main>
</template>
