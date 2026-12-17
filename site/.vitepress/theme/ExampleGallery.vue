<script setup>
import {computed, ref} from "vue";
import {examples} from "../../catalog.mjs";
import ExampleCards from "./ExampleCards.vue";

const query = ref("");
const group = ref("Все");
const groups = ["Все", ...new Set(examples.map(item => item.group))];
const filtered = computed(() =>
    examples.filter(
        item =>
            (group.value === "Все" || item.group === group.value) &&
            [item.title, item.topic, item.group, item.summary, item.id]
                .join(" ")
                .toLowerCase()
                .includes(query.value.trim().toLowerCase())
    )
);
</script>

<template>
    <main class="ym-page ym-gallery">
        <p class="ym-eyebrow"><i></i> {{ examples.length }} работающих примеров</p>
        <h1>Попробуйте Yoomount</h1>
        <p class="ym-intro-copy">Откройте демо и переключитесь на код. Когда вернётесь, всё останется как было.</p>
        <div class="ym-filters">
            <div>
                <button
                    v-for="name in groups"
                    :key="name"
                    type="button"
                    :aria-pressed="group === name"
                    @click="group = name"
                >
                    {{ name }}
                </button>
            </div>
            <input type="search" v-model="query" placeholder="Название или компонент" aria-label="Найти пример" />
        </div>
        <ExampleCards v-if="filtered.length" :items="filtered" />
        <div class="ym-empty" v-else>
            <p>Подходящих примеров нет.</p>
            <button
                @click="
                    group = 'Все';
                    query = '';
                "
            >
                Сбросить фильтры
            </button>
        </div>
    </main>
</template>
