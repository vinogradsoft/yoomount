let webpack = require("webpack");
let path = require("path");
let fs = require("fs");
let MiniCssExtractPlugin = require("mini-css-extract-plugin");

function createEntries() {
    let entries = {
        yoomount: "./src/Yoomount.js",
        "queue-worker": "./src/workers/QueueTransportWorker.js"
    };
    let devLocalEntryPath = path.resolve(__dirname, "./src/dev-local.js");

    if (fs.existsSync(devLocalEntryPath)) {
        entries["dev-local"] = "./src/dev-local.js";
    }

    return entries;
}

let conf = {
    entry: createEntries(),
    output: {
        path: path.resolve(__dirname, "./dist"),
        filename: "[name].js",
        library: {
            name: "Yoomount",
            type: "var"
        },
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
                test: /\.css$/,
                use: [MiniCssExtractPlugin.loader, "css-loader"],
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
    plugins: [
        new MiniCssExtractPlugin({
            filename: './style.css'
        })
    ]

};
module.exports = (env, option) => {
    let isProd = option.mode === "production";
    conf.entry = createEntries();
    conf.devtool = isProd ? false : "eval-source-map";
    return conf;
};
