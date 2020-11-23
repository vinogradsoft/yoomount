import $ from "jquery";

export default class CssFactory {

    constructor() {
    }

    create(params) {
        if (!params.hasOwnProperty('css')) {
            return;
        }
        let css = params.css;

        let max = css.length;
        for (var i = 0; i < max; i++) {

            var link = $('<link/>');

            let item = css[i];

            for (var key in item) {
                let value = item[key];

                if (value === "noValue") {
                    link[0].setAttribute(key, "");
                } else {
                    link = $(link).attr(key, value);
                }
            }
            $('head').append(link);
        }
    }
}