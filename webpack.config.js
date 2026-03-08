let webpack = require("webpack");
let path = require("path");
let MiniCssExtractPlugin = require("mini-css-extract-plugin");

let conf = {
    entry: {
        browser: "./src/browser-default.js",
        yoomount: "./src/Yoomount.js",
        worker: "./src/workers/EventDispatcherWorker.js",
        eventqueue: "./src/workers/EventQueueWorker.js"
    },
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
    conf.devtool = isProd ? false : "eval-cheap-source-map";
    return conf;
};
