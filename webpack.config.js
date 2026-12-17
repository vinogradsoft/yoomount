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
                type: "var"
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
    return {
        entry: createEntries(env),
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
                : {directory: path.resolve(__dirname, "examples"), publicPath: ["/", "/examples"]},
            hot: true,
            open: false,
        },
        plugins: [
            function studioStyles(compiler) {
                compiler.hooks.thisCompilation.tap("StudioStyles", (compilation) => {
                    const file = path.resolve(__dirname, "src/themes/studio/style.css");
                    compilation.fileDependencies.add(file);
                    compilation.hooks.processAssets.tap("StudioStyles", () => {
                        const css = new compiler.webpack.sources.RawSource(fs.readFileSync(file));
                        compilation.emitAsset("yoomount.css", css);
                    });
                });
            }
        ],
        devtool: isProd ? false : "eval-source-map"
    };
};
