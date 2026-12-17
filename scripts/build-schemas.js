const fs = require("node:fs");
const path = require("node:path");
const {createGenerator} = require("ts-json-schema-generator");

function createSchemas() {
    const generator = createGenerator({path: path.resolve(__dirname, "../types/config.d.mts")});
    return {
        "yoomount.schema.json": generator.createSchema("YoomountConfig"),
        "plugin.schema.json": generator.createSchema("PluginManifest")
    };
}

if (require.main === module) {
    const dist = path.resolve(__dirname, "../dist");
    fs.mkdirSync(dist, {recursive: true});
    for (const [name, schema] of Object.entries(createSchemas())) {
        fs.writeFileSync(path.join(dist, name), JSON.stringify(schema, null, 2) + "\n");
    }
}

module.exports = {createSchemas};
