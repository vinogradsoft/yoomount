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
     * Browser DataTransfer formats written on dragstart. DraggableProgram.getName()
     * is the platform program format and is always included by DragEngine.
     *
     * This is not the drop acceptance identity. DropZoneProgram.getAcceptable()
     * is matched against draggableComponent.getName().
     *
     * Components that export data to editors/iframes may return several native
     * browser formats, for example ["text/html", "text/plain"].
     * @param draggableComponent
     * @returns {string[]}
     */
    getDataTransferFormats(draggableComponent) {
        return [this.getName()];
    }

    /**
     * Whether DragEngine should temporarily replace the source component with
     * a platform ghost and treat the drag as component tree movement.
     * Data-export components can return false and rely only on browser
     * DataTransfer formats.
     * @param draggableComponent
     * @returns {boolean}
     */
    usesPlatformGhost(draggableComponent) {
        return true;
    }

    /**
     * Имя draggable program-а, которое кладется в platform DataTransfer format.
     * Шаблонный data-dnd-draggable только включает DnD для корневого DOM-узла.
     * data-dnd-draghandle только ограничивает DOM-область старта drag.
     *
     * DropZoneProgram.getAcceptable() сравнивается не с program name, а с
     * draggableComponent.getName() - component acceptance identity.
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
     */
    dragImage(draggableComponent, format, setDragImageCallable) {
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
     * Значение, которое попадет в dataTransfer под format.
     * Для сортировки по умолчанию возвращается сам компонент.
     * Для browser-native форматов вроде text/plain или text/html следует
     * возвращать строку.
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
