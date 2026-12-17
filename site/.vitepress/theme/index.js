import DefaultTheme from "vitepress/theme";
import YoomountHome from "./YoomountHome.vue";
import ExampleGallery from "./ExampleGallery.vue";
import ExampleWorkspace from "./ExampleWorkspace.vue";
import DemoLink from "./DemoLink.vue";
import "./style.css";

export default {
    extends: DefaultTheme,
    enhanceApp({app}) {
        for (const [name, component] of Object.entries({YoomountHome, ExampleGallery, ExampleWorkspace, DemoLink})) {
            app.component(name, component);
        }
    }
};
