import {computed} from "vue";
import {useData, withBase} from "vitepress";
import {examples as russianExamples} from "../../catalog.mjs";
import {englishExamples} from "../../english.mjs";

export function useCatalog() {
    const {localeIndex} = useData();
    const english = computed(() => localeIndex.value === "en");
    const t = (ru, en) => (english.value ? en : ru);
    const local = path => withBase(t("", "/en") + path);
    const examples = computed(() => t(russianExamples, englishExamples));
    return {t, local, english, examples};
}
