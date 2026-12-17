<script setup>
import {computed, ref} from "vue";
import {useCatalog} from "./useCatalog.js";
import ExampleFrame from "./ExampleFrame.vue";

const props = defineProps({example: {type: String, required: true}});
const {t, local, examples} = useCatalog();
const item = computed(() => examples.value.find(example => example.id === props.example));
const open = ref(false);
</script>

<template>
    <div class="ym-demo-link">
        <div>
            <button type="button" :aria-expanded="open" @click="open = !open">
                <span aria-hidden="true">{{ open ? "−" : "▶" }}</span>
                {{ open ? t("Закрыть демо", "Close demo") : t("Попробовать здесь", "Try it here") }}
            </button>
            <a :href="local('/examples/' + item.id + '.html')">{{ item.title }} {{ t("и код", "and source") }} →</a>
        </div>
        <div v-if="open" class="ym-preview">
            <ExampleFrame :item="item" />
        </div>
    </div>
</template>
