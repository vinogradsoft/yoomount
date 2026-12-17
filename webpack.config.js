let path = require("path");
let fs = require("fs");

function shouldBuildDevEntries(env = {}) {
    return env.target === "dev" || env.target === "ide";
}

function createCoreEntries() {
    return {
        yoomount: {
            import: "./src/Yoomount.js",
            library: {
                name: "Yoomount",
                type: "window"
            }
        },
        "queue-worker": "./src/workers/QueueTransportWorker.js"
    };
}

function createDevEntries(env) {
    let entries = {};
    let devLocalEntryPath = path.resolve(__dirname, "./src/dev-local.js");
    let devMonacoEntryPath = path.resolve(__dirname, "./playground/monaco/MonacoMarkdownPlugin.js");

    if (env.target === "dev" && fs.existsSync(devLocalEntryPath)) {
        entries["dev-local"] = "./src/dev-local.js";
    }

    if (fs.existsSync(devMonacoEntryPath)) {
        entries["dev-monaco-plugin"] = "./playground/monaco/MonacoMarkdownPlugin.js";
    }

    return entries;
}

function createEntries(env = {}) {
    return Object.assign(
        createCoreEntries(),
        shouldBuildDevEntries(env) ? createDevEntries(env) : {}
    );
}

module.exports = (env = {}, option = {}) => {
    let isProd = option.mode === "production";
    const browser = {
        name: "browser",
        entry: createEntries(env),
        performance: shouldBuildDevEntries(env) ? false : {maxAssetSize: 1250000, maxEntrypointSize: 1250000},
        optimization: {
            // Keep the runtime import of a plugin URL intact when an application bundles the ESM file again.
            minimizeOptions: {javascript: {compress: {passes: 2}, format: {comments: /webpackIgnore|@vite-ignore/}}}
        },
        output: {
            path: path.resolve(__dirname, "./dist"),
            filename: "[name].js",
            publicPath: "/dist/",
            clean: true
        },
        module: {
            rules: [
                {
                    test: /\.js$/,
                    exclude: [/bower_components/, /node_modules/],
                    loader: "babel-loader"
                },
                {
                    test: /\.(png|jpe?g|gif)$/i,
                    type: "asset/resource"
                },
                {
                    test: /\.svg$/i,
                    type: "asset/source"
                },
                {
                    test: /\.html$/i,
                    loader: "html-loader",
                },
                {
                    test: /\.css$/i,
                    use: ["style-loader", "css-loader"]
                },
                {
                    test: /\.(ttf|woff2?|eot)$/i,
                    type: "asset/resource",
                    generator: {
                        filename: "assets/[name][ext][query]"
                    }
                },
            ]
        },
        devServer: {
            host: "127.0.0.1",
            port: 0,
            static: env.target === "ide"
                ? {directory: path.resolve(__dirname, "playground"), publicPath: ["/", "/playground"]}
                : [
                    {directory: path.resolve(__dirname, "examples"), publicPath: ["/", "/examples"]},
                    {directory: path.resolve(__dirname, "docs/assets/brand"), publicPath: "/docs/assets/brand"}
                ],
            hot: true,
            open: false,
        },
        plugins: [
            function standaloneFiles(compiler) {
                compiler.hooks.thisCompilation.tap("StandaloneFiles", compilation => {
                    const assets = [
                        ["src/themes/studio/style.css", "yoomount.css"],
                        ...["index.mjs", "session.mjs", "views.mjs", "devtools.css"]
                            .map(name => ["devtools/" + name, "devtools/" + name])
                    ];
                    compilation.hooks.processAssets.tap("StandaloneFiles", () => {
                        for (const [source, output] of assets) {
                            const file = path.resolve(__dirname, source);
                            compilation.fileDependencies.add(file);
                            compilation.emitAsset(output, new compiler.webpack.sources.RawSource(fs.readFileSync(file)));
                        }
                    });
                });
            }
        ],
        devtool: isProd ? false : "eval-source-map"
    };
    if (!isProd || shouldBuildDevEntries(env)) return browser;

    // Only the first compiler cleans dist and emits the stylesheet and the Worker.
    return [browser, {
        name: "esm",
        dependencies: ["browser"],
        entry: "./src/Yoomount.js",
        module: browser.module,
        performance: browser.performance,
        optimization: browser.optimization,
        experiments: {outputModule: true},
        output: {
            path: browser.output.path,
            filename: "yoomount.mjs",
            module: true,
            library: {type: "module"}
        },
        devtool: false
    }];
};
