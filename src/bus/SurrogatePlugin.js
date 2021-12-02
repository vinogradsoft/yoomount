
export default class SurrogatePlugin {
//TODO: SurrogatePlugin
    constructor() {
        this.icon = '<div>i</div>';
        this.menuText = 'файл.сохранить как.json';
        this.uri = '';
        this.name = 'name';
        this.type = 'type';
        this.subscribs = ['myName'];
        this.integrity = "sha384-FodIiaRlWbwU2IwBPjkmfaWKn51UJmxr5KeQb7KwK/lYvFcRxKXaoKCEk1ECH9qZ";
        this.loaded = false;
        this.description = '';
        this.title = '';
        this.dependencyJs = [];
        this.dependencyCss = [];

        this.pluginsEnvironment = new Map();
    }

    getName() {
        return this.name;
    }

    getSubscribeMessageMap() {
        return this.subscribs;
    }

    getAcceptMessageMap() {

    }

    getSendMessageMap() {

    }

    accept(message) {

    }

    extract(name) {

    }

    /*---------------------------*/

    getIcon() {
        return this.icon;
    }

    getType() {
        return this.type;
    }

    getDescription() {
        return this.description;
    }

    getTitle() {
        return this.title;
    }

    /*---------------------------*/

    htmlInserted(component) {

    }

    htmlRemoved(component) {

    }

}