<script setup>
import {useCatalog} from "./useCatalog.js";

const {local} = useCatalog();

defineProps({items: {type: Array, required: true}, featured: Boolean});
</script>

<template>
    <div class="ym-cards">
        <a v-for="item in items" :key="item.id" class="ym-card" :href="local('/examples/' + item.id + '.html')">
            <div v-if="featured" class="ym-illustration" :class="item.id" aria-hidden="true">
                <svg v-if="item.id === 'shared-model'" viewBox="0 0 360 128">
                    <path d="M49 99H311 M49 30H311 M49 65H311" stroke="#2219CC" opacity=".16" stroke-dasharray="3 5" />
                    <g v-for="(height, i) in [23, 42, 34, 66, 48, 80, 57]" :key="i">
                        <rect :x="60 + i * 38" :y="102 - height" width="13" :height="height" rx="3" fill="#5f57ff" />
                    </g>
                    <path
                        d="M66 68 104 42 142 49 180 25 218 57 256 41 294 19"
                        stroke="#1b1960"
                        stroke-width="3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        fill="none"
                    />
                    <circle cx="218" cy="57" r="7" stroke="white" stroke-width="3" fill="#ff681e" />
                </svg>
                <svg v-else-if="item.id === 'dnd-conversion'" viewBox="0 0 360 128">
                    <g transform="rotate(-8 100 66)">
                        <rect x="72" y="23" width="63" height="83" rx="6" fill="#ff6326" />
                        <circle cx="103" cy="60" r="19" fill="#20204b" />
                        <path d="m99 52 12 8-12 8Z" fill="white" />
                        <path d="M84 91H121" stroke="white" stroke-width="4" stroke-linecap="round" />
                    </g>
                    <path
                        d="M159 58Q171 47 190 59M184 49 192 60 179 61"
                        stroke="#25234f"
                        stroke-width="2.5"
                        fill="none"
                        stroke-linecap="round"
                    />
                    <g transform="rotate(6 260 70)">
                        <rect x="208" y="40" width="98" height="59" rx="6" fill="#25234f" />
                        <path d="M278 40V99" stroke="#ffe5d2" stroke-dasharray="4 4" stroke-width="2" />
                        <path
                            d="M222 56H264 M222 68H253 M222 83H237"
                            stroke="white"
                            stroke-width="4"
                            stroke-linecap="round"
                        />
                        <path d="M288 52V87 M294 52V87" stroke="#ff9765" stroke-width="3" />
                    </g>
                </svg>
                <svg v-else viewBox="0 0 360 128">
                    <g fill="none" stroke="#91caba" stroke-width="1" opacity=".7">
                        <path
                            v-for="n in 7"
                            :key="n"
                            :d="'M-20 ' + n * 18 + ' Q65 ' + (n * 5 - 30) + ' 161 ' + (n * 18 - 17) + ' T390 ' + n * 14"
                        />
                    </g>
                    <path
                        d="M55 92Q118 83 122 57T193 67C243 103 235 30 301 33"
                        fill="none"
                        stroke="#173f43"
                        stroke-width="4"
                        stroke-linecap="round"
                        stroke-dasharray="6 7"
                    />
                    <g fill="#1b6661" stroke="white" stroke-width="3">
                        <circle cx="55" cy="92" r="7" />
                        <circle cx="122" cy="57" r="7" />
                        <circle cx="193" cy="67" r="7" />
                    </g>
                    <path d="M280 36a21 21 0 1 1 42 0c0 14-21 34-21 34s-21-20-21-34" fill="#ff621a" />
                    <circle cx="301" cy="36" r="7" fill="white" />
                </svg>
            </div>
            <div class="ym-card-copy">
                <span class="ym-topic">{{ item.topic }} <span aria-hidden="true">↗</span></span>
                <h3>{{ item.title }}</h3>
                <p>{{ item.summary }}</p>
            </div>
        </a>
    </div>
</template>
