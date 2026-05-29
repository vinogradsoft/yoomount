let path = require("path");
let fs = require("fs");

function createEntries() {
    let entries = {
        yoomount: {
            import: "./src/Yoomount.js",
            library: {
                name: "Yoomount",
                type: "var"
            }
        },
        "queue-worker": "./src/workers/QueueTransportWorker.js"
    };
    let devLocalEntryPath = path.resolve(__dirname, "./src/dev-local.js");
    let devMonacoEntryPath = path.resolve(__dirname, "./src/dev/monaco/MonacoMarkdownPlugin.js");

    if (fs.existsSync(devLocalEntryPath)) {
        entries["dev-local"] = "./src/dev-local.js";
    }

    if (fs.existsSync(devMonacoEntryPath)) {
        entries["dev-monaco-plugin"] = "./src/dev/monaco/MonacoMarkdownPlugin.js";
    }

    return entries;
}

let conf = {
    entry: createEntries(),
    output: {
        path: path.resolve(__dirname, "./dist"),
        filename: "[name].js",
        publicPath: "/dist/"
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
                use: [
                    {
                        loader: 'file-loader'
                    }
                ]
            },
            {
                test: /\.svg$/,
                loader: 'svg-inline-loader'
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
        static: {
            directory: path.resolve(__dirname, "./"),
        },
        hot: true,
        open: false,
    },
    plugins: []

};
module.exports = (env, option) => {
    let isProd = option.mode === "production";
    conf.entry = createEntries();
    conf.devtool = isProd ? false : "eval-source-map";
    return conf;
};
