<script setup>
import {ref} from "vue";
import {withBase} from "vitepress";
import {examples} from "../../catalog.mjs";
import ExampleFrame from "./ExampleFrame.vue";

const props = defineProps({example: {type: String, required: true}});
const item = examples.find(example => example.id === props.example);
const open = ref(false);
</script>

<template>
    <div class="ym-demo-link">
        <div>
            <button type="button" :aria-expanded="open" @click="open = !open">
                <span aria-hidden="true">{{ open ? "−" : "▶" }}</span>
                {{ open ? "Закрыть демо" : "Попробовать здесь" }}
            </button>
            <a :href="withBase('/examples/' + item.id + '.html')">{{ item.title }} и код →</a>
        </div>
        <div v-if="open" class="ym-preview">
            <ExampleFrame :item="item" />
        </div>
    </div>
</template>
