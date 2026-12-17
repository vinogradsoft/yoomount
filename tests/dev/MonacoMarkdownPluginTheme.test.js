import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";

function readSource() {
    return readFileSync("playground/monaco/MonacoMarkdownPlugin.js", "utf8");
}

function readCss() {
    return readFileSync("playground/monaco/monacoMarkdownPlugin.css", "utf8");
}

describe("MonacoMarkdownPlugin theme", () => {

    it("uses a transparent Monaco theme instead of the built-in dark background", () => {
        let source = readSource();

        expect(source).toContain('const TRANSPARENT_THEME = "yoomount-transparent-dark";');
        expect(source).toContain("monaco.editor.defineTheme(TRANSPARENT_THEME");
        expect(source).toContain('"editor.background": "#00000000"');
        expect(source).toContain('"editorGutter.background": "#00000000"');
        expect(source).toContain("theme: TRANSPARENT_THEME");
        expect(source).not.toContain('theme: "vs-dark"');
    });

    it("keeps the dev Monaco wrapper shell transparent", () => {
        let css = readCss();
        let rootRule = css.match(/\.dev-monaco-markdown-plugin\s*\{[^}]*\}/);
        let editorOverrideRule = css.match(/\.dev-monaco-markdown-plugin \.monaco-editor,[\s\S]*?\.dev-monaco-markdown-plugin \.monaco-editor \.margin\s*\{[^}]*\}/);

        expect(rootRule).not.toBeNull();
        expect(rootRule[0]).toContain("background: transparent;");
        expect(rootRule[0]).not.toContain("#1e1e1e");
        expect(editorOverrideRule).not.toBeNull();
        expect(editorOverrideRule[0]).toContain("background: transparent !important;");
    });

});
