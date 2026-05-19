export default class DraggableProgram {

    constructor(name) {
        this.setName(name)
    }

    getName() {
        return this.name;
    }

    setName(name) {
        this.name = name;
    }

    /**
     * По умолчанию не дает стартовать перетаскиванию
     * @param draggableHtmlElement html за который тащат
     * @param draggableComponent перетаскиваемы компонент
     * @returns {boolean} true - можно тащить, иначе false
     */
    dragCondition(draggableHtmlElement, draggableComponent) {
        return true;
    }

    /**
     * доп действия над перетаскиваемым компонентом
     * @param draggableComponent
     */
    dragend(draggableComponent) {
    }

    /**
     * @param draggableComponent компонент которого тащат
     * @param format 'text/plane' или другой вспомогательные данные чтобы может динамически картинку генерить. ну может назвать memo
     * @param setDragImageCallable e.dataTransfer.setDragImage
     */
    dragImage(draggableComponent, format, setDragImageCallable) {
    }

    /**
     * По умолчанию создает клон html перетаскиваемого компонента и помещает его в объект с ключом по роли
     * @param draggableComponent
     * @returns {Object<string, Element>}
     */
    createGhost(draggableComponent) {
        let element = draggableComponent.getHtml().get().cloneNode(true);
        return {
            default: element,
            draggable: element
        };
    }

    /**
     * По умолчанию объект (сортировка)
     * @param draggableComponent
     * @param format
     */
    convertFormat(draggableComponent, format) {
        /**
         * Пример того как можно конвертировать компонент в нужный формат
         */
        /* if (format === 'text/plane') {
             return component.getModel().get('content');
         }*/
        return draggableComponent;
    }

}
