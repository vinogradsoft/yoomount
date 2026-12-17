import {test as base, expect} from "@playwright/test";
import {createPreviewServer} from "../../scripts/serve-preview.mjs";

export const test = base.extend({
    server: [async ({}, use) => {
        const server = createPreviewServer({examples: true});
        await new Promise((ready, fail) => server.once("error", fail).listen(0, "127.0.0.1", ready));
        try {
            await use("http://127.0.0.1:" + server.address().port);
        } finally {
            server.closeAllConnections();
            server.close();
        }
    }, {scope: "worker"}],
    baseURL: async ({server}, use) => use(server),
    page: async ({page}, use) => {
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        page.on("response", response => {
            if (response.status() >= 400) errors.push(response.status() + " " + response.url());
        });
        await use(page);
        expect(errors, "Unexpected browser errors").toEqual([]);
    }
});
export {expect};
