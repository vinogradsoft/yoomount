import {test as base, expect} from "@playwright/test";
import {startTestServer} from "../../scripts/serve-preview.mjs";

export const test = base.extend({
    server: [
        async ({}, use) => {
            const {server, origin} = await startTestServer();
            try {
                await use(origin);
            } finally {
                server.closeAllConnections();
                server.close();
            }
        },
        {scope: "worker"}
    ],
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
