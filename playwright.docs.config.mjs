import browser from "./playwright.config.mjs";

export default {...browser, testMatch: "**/*.site.mjs"};
