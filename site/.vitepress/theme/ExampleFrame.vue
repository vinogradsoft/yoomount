<script setup>
import {onBeforeUnmount, ref} from "vue";
import {withBase} from "vitepress";

const props = defineProps({item: {type: Object, required: true}});
const height = ref(props.item.height);
let observer;
let pending;

function disconnect() {
    observer?.disconnect();
    cancelAnimationFrame(pending);
}

function fit(event) {
    disconnect();
    const doc = event.currentTarget.contentDocument;
    if (!doc?.body) return;

    // The workspace already provides a title and a way back to the gallery.
    // Keep local actions, including reset, theme and queue switches.
    const header = doc.querySelector("body > header, body > main > nav");
    const back = header?.querySelector('a[href$="/live/examples/"]');
    if (back) {
        back.remove();
        if (!header.querySelector("a, button, label")) header.remove();
    }

    // Full-window editor examples use the iframe as their viewport and keep
    // their configured height. Article-style demos grow with their content.
    const heading = doc.querySelector("body > main > h1");
    if (!heading) return;
    heading.nextElementSibling?.style.setProperty("margin-top", "18px");
    heading.remove();
    if (header?.isConnected) {
        header.style.justifyContent = "flex-end";
        header.style.paddingBlock = "12px";
    }
    const body = doc.body;
    if (doc.defaultView.getComputedStyle(body).display === "block") body.style.display = "flow-root";
    const resize = () => {
        const size = Math.ceil(body.getBoundingClientRect().height);
        if (size > 0) height.value = size;
    };
    resize();
    // A demo may size part of its UI in vh. Apply the next frame height
    // after the observer finishes measuring the current viewport.
    observer = new ResizeObserver(() => {
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(resize);
    });
    observer.observe(body);
}

onBeforeUnmount(disconnect);
</script>

<template>
    <iframe
        :src="withBase('/live/examples/' + item.id + '/')"
        :title="item.title"
        :style="{height: height + 'px'}"
        allowfullscreen
        @load="fit"
    />
</template>
