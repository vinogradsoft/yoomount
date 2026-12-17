<script setup>
import {ref} from "vue";
import {withBase} from "vitepress";
import {examples} from "../../catalog.mjs";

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
            <iframe
                :title="item.title"
                :src="withBase('/live/examples/' + item.id + '/')"
                :style="{height: Math.min(item.height, 670) + 'px'}"
                allowfullscreen
            />
        </div>
    </div>
</template>
