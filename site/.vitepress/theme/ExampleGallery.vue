<script setup>
import {computed, ref} from "vue";
import {useCatalog} from "./useCatalog.js";
import ExampleCards from "./ExampleCards.vue";

const {t, examples} = useCatalog();
const query = ref("");
const group = ref(0);
const groups = computed(() => [t("Все", "All"), ...new Set(examples.value.map(item => item.group))]);
const filtered = computed(() =>
    examples.value.filter(
        item =>
            (group.value === 0 || item.group === groups.value[group.value]) &&
            [item.title, item.topic, item.group, item.summary, item.id]
                .join(" ")
                .toLowerCase()
                .includes(query.value.trim().toLowerCase())
    )
);
</script>

<template>
    <main class="ym-page ym-gallery">
        <p class="ym-eyebrow"><i></i> {{ examples.length }} {{ t("работающих примеров", "live examples") }}</p>
        <h1>{{ t("Попробуйте Yoomount", "Try Yoomount") }}</h1>
        <p class="ym-intro-copy">
            {{
                t(
                    "Откройте демо и переключитесь на код. Когда вернётесь, всё останется как было.",
                    "Switch between a demo and its source without losing your changes. The walkthroughs explain the Russian controls in English."
                )
            }}
        </p>
        <div class="ym-filters">
            <div>
                <button
                    v-for="(name, index) in groups"
                    :key="name"
                    type="button"
                    :aria-pressed="group === index"
                    @click="group = index"
                >
                    {{ name }}
                </button>
            </div>
            <input
                type="search"
                v-model="query"
                :placeholder="t('Название или компонент', 'Title or component')"
                :aria-label="t('Найти пример', 'Find an example')"
            />
        </div>
        <ExampleCards v-if="filtered.length" :items="filtered" />
        <div class="ym-empty" v-else>
            <p>{{ t("Подходящих примеров нет.", "No examples match your filters.") }}</p>
            <button
                @click="
                    group = 0;
                    query = '';
                "
            >
                {{ t("Сбросить фильтры", "Reset filters") }}
            </button>
        </div>
    </main>
</template>
