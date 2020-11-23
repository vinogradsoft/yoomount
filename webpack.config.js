var webpack = require("webpack");
let path = require("path");
let conf = {
    entry: "./src/Quantum.js",
    output: {
        path: path.resolve(__dirname, "./dist"),
        filename: "quantum.js",
        library: "Quantum",
        publicPath: "dist/"
    },
    module: {
        rules: [
            {
                test: /\.js$/,
                exclude: [/bower_components/, /node_modules/],
                loader: "babel-loader"
            },
            {
                test: /\.html$/i,
                loader: "html-loader"
            },
            {
                test: /\.css$/i,
                use: [
                    {loader: 'style-loader', options: {attributes: {id: 'id'}}},
                    {loader: 'css-loader'}
                ]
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
                test: /\.worker\.js$/,
                use: {loader: 'worker-loader'}
            }
        ]
    },
    plugins: [
        new webpack.ProvidePlugin({
            $: "./jquery-3.4.1",
            jQuery: "./jquery-3.4.1"
        })
    ],
    devtool: "source-map"
            //debug: true,
};
module.exports = (env, option) => {
    let mode = option.mode === "production";
    conf.devtool = mode ? "source-map" : "eval-sourcemap";
    conf.externals = {
        jquery: "jQuery"
    };
    return conf;
};
