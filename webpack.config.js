let webpack = require("webpack");
let path = require("path");
let MiniCssExtractPlugin = require("mini-css-extract-plugin");

let conf = {
    entry: "./src/Quantum.js",
    output: {
        path: path.resolve(__dirname, "./dist"),
        filename: "quantum.js",
            library: "Quantum",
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
        new webpack.ProvidePlugin({
            $: 'jquery',
            jQuery: 'jquery',
        }),
        new MiniCssExtractPlugin({
            filename: './style.css'
        })
    ]

};
module.exports = (env, option) => {
    let isProd = option.mode === "production";
    conf.devtool = isProd ? false : "eval-cheap-source-map";
    conf.externals = {
        jquery: "jQuery"
    };
    return conf;
};
