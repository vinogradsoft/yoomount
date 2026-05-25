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
     * Имя drag handle/program, которое кладется в dataTransfer format.
     * Шаблонный data-dnd-draggable только включает DnD для корневого DOM-узла.
     * DropZoneProgram.getAcceptable() сравнивается не с этим именем, а с
     * draggableComponent.getName().
     *
     * По умолчанию не дает стартовать перетаскиванию.
     * @param draggableHtmlElement html за который тащат
     * @param draggableComponent перетаскиваемы компонент
     * @returns {boolean} true - можно тащить, иначе false
     */
    dragCondition(draggableHtmlElement, draggableComponent) {
        return false;
    }

    /**
     * Дополнительные действия над перетаскиваемым компонентом после dragend.
     * @param draggableComponent
     */
    dragend(draggableComponent) {
    }

    /**
     * Настройка нативной drag image. Не должна менять component tree.
     * @param draggableComponent компонент которого тащат
     * @param format dataTransfer format из DraggableProgram.getName()
     * @param setDragImageCallable e.dataTransfer.setDragImage
     * @param dragEvent native dragstart event
     * @param ghost role-keyed ghost object created by createGhost()
     */
    dragImage(draggableComponent, format, setDragImageCallable, dragEvent, ghost) {
    }

    /**
     * По умолчанию создает клон html перетаскиваемого компонента и помещает его в объект с ключом по роли.
     * Сложный компонент может вернуть несколько частей ghost-а:
     * {head: HTMLElement, body: HTMLElement, control: HTMLElement}.
     *
     * DnD engine делает созданные элементы pointer-inert и дальше перемещает их
     * между drop zones; он не должен повторно клонировать ghost при hover.
     * Common keys:
     * - `default` fallback для простой drop zone
     * - `draggable` основной визуальный элемент перетаскиваемого компонента
     * - role keys, например `items`, если drop zone хочет конкретную часть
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
     * Значение, которое попадет в dataTransfer под format из getName().
     * Для сортировки по умолчанию возвращается сам компонент.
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
