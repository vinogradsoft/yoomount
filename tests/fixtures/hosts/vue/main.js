import {createApp, h, onBeforeUnmount, onMounted, ref} from "vue";
import {connectEditor} from "../connect.js";

export function open(parent, source) {
    const view = createApp({
        setup() {
            const host = ref(null);
            let close;
            onMounted(() => {
                close = connectEditor(host.value, source);
            });
            onBeforeUnmount(() => close?.());
            return () => h("div", {ref: host});
        }
    });
    view.mount(parent);
    return () => view.unmount();
}
