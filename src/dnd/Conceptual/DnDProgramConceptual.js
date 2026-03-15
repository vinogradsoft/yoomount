/**
 * DragManagement.js
 * есть проблема он выполняет метод detectAndInstall когда все собрались уже, а для новых нет. т.е. нужен какой точечны
 * подход чтобы навесить нужные события и эта штука заработало
 */
export default class DnDProgramConceptual {

    constructor(threshold = 0.3, direction = 'vertical') {
        this._threshold = threshold;
        this._direction = direction;
    }

    getThreshold() {
        return this._threshold;
    }

    getDirection() {
        return this._direction;
    }

    setThreshold(value) {
        this._threshold = value;
    }

    /**
     * переместился в другое место и получил горизонтальное положение
     * @param value
     */
    setDirection(value) {
        this._direction = value;
    }

    /**
     * роли которые может принять
     * @returns {*[]}
     */
    getAcceptable() {
        return []; // по умолчанию никого не ждем, не принимаем
    }

    /**
     *
     * @param draggableComponent компонент который перетаскивается
     * @param fromDropzoneComponent компонент из которого перетаскивается
     * @param oldIndex индекс присвоенный в компоненте из которого перетаскивается
     * @param oldSlot слот компонента из которого перетаскивается
     * @param toDropzoneComponent компонент в которой перетаскивается (новое место положение)
     * @param newIndex индекс который должен получить в моменте drop
     * @param newSlot слот в который будет положен компонент в новом местоположении
     * @returns {boolean}
     */
    dropCondition(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldSlot,
        toDropzoneComponent,
        newIndex,
        newSlot
    ) {

        return false; //по умолчанию запрещено
    }

    /**
     *
     * @param draggableComponent компонент который перетаскивается
     * @param fromDropzoneComponent компонент из которого перетаскивается
     * @param oldIndex индекс присвоенный в компоненте из которого перетаскивается
     * @param oldSlot слот компонента из которого перетаскивается
     * @param toDropzoneComponent компонент в которой перетаскивается (новое место положение)
     * @param newIndex индекс который должен получить в моменте drop
     * @param newSlot слот в который будет положен компонент в новом местоположении
     */
    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldSlot, toDropzoneComponent, newIndex, newSlot) {
        //по умолчанию ничего не происходит
        /**
         * у Container нет этого метода, наверно стоит пересмотреть методы и добавить или нужно использовать спец методы конкретного компонента заточенные под это дело
         */
        toDropzoneComponent.insertChild(newSlot, newIndex, draggableComponent);
// момент когда дергать Bus хз тут или в внутри компонента... не известно
    }

    /**
     * важно то что этот метод должен вызываться если он строго dropCondition() == true, т.е. перед вызовом проверять
     * и важно не клонировать html elems из ghost в закромах DnD, чтобы они при insert покидали свою прежнюю локацию.
     *
     * @param draggableComponent
     * @param fromDropzoneComponent
     * @param oldIndex
     * @param oldSlot
     * @param toDropzoneComponent
     * @param newIndex это индекс как он виден в компоненте
     * @param newSlot
     * @param ghost объект с шаблонами
     * @param targetIndexHtml это тот index который будет в html. это может отличаться newIndex в некоторых случаях
     */
    insertGhost(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldSlot,
        toDropzoneComponent,
        newIndex,
        newSlot,
        ghost,
        targetIndexHtml
    ) {
        toDropzoneComponent.getUI().insertGhost(toDropzoneComponent, ghost.draggable, targetIndexHtml); // по умолчанию

        /**
         * дальше концепт мульти компонентые демо
         */
        let t1 = ghost['role key. conceptual example of a key 1'];
        let t2 = ghost['role key. conceptual example of a key 2'];
        let tn = ghost['role key. conceptual example of a key n'];
        /**
         * ну типа достал каким то образом все нужные компоненты ниже концептуальный пример
         */
        let comp = toDropzoneComponent.getParent(); // достаются все нужные компоненты если композитный
        let comp1 = comp.getParent();
        let comp2 = comp1.getParent();


        /**
         * безсобытийная вставка html
         * и каким то образом вычисленные другие targetIndexHtml
         */
        comp.getUI().insertGhost(comp, t1, targetIndexHtml);
        comp1.getUI().insertGhost(comp1, t2, targetIndexHtml2);
        comp2.getUI().insertGhost(comp2, tn, targetIndexHtml2);

        /**
         * в UI внутри метода insertGhost конечно можно будет вызывать другие подготовленные методы из UI
         */
        //сигнатура метода insertGhost(element, node, index)
        // let element = comp.getHtml();
        // element.insertBefore(node, comp.getHtml().childNodes[index]);
    }

    /**
     * Этот метод должен вызываться когда dropCondition() == false чтобы как то модифицировать компоненты или как то по
     * другому, если надо показать, что перетаскивать сюда запрещено
     * @param draggableComponent
     * @param fromDropzoneComponent
     * @param oldIndex
     * @param oldSlot
     * @param toDropzoneComponent
     * @param newIndex
     * @param newSlot
     * @param ghost на счет него есть сомнения нужно не нужно мне кажется что будет так что реагировать просто не будут да и все или оверлэй какой-то может всплыть над дропзоной, ну хз
     * @param targetIndexHtml
     */
    insertProhibitedFeedback(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldSlot,
        toDropzoneComponent,
        newIndex,
        newSlot,
        ghost,
        targetIndexHtml
    ) {

    }

    /**
     * По умолчанию не дает стартовать перетаскиванию
     * @param draggableHtmlElement html за который тащут
     * @param draggableComponent перетаскиваемы компонент
     * @returns {boolean} true - можно тащить, иначе false
     */
    dragCondition(draggableHtmlElement, draggableComponent) {
        return false;
    }

    /**
     * доп действия над перетаскиваемым компонентом
     * @param draggableComponent
     */
    dragend(draggableComponent) {
        //по умолчанию ничего не происходит
    }

    /**
     * @param draggableComponent компонент которого тащат
     * @param format 'text/plane' или другой вспомогательные данные чтобы может динамически картинку генерить. ну может назвать memo
     * @param setDragImageCallable e.dataTransfer.setDragImage
     */
    dragImage(draggableComponent, format, setDragImageCallable) {
        //по умолчанию как в системе
        // e.dataTransfer.setDragImage(img, x, y)
        //setDragImageCallable(img, x, y);

    }

    /**
     * По умолчанию создает клон html перетаскиваемого компонента и помещает его в объект с ключом по роли
     * @param draggableComponent
     * @returns {*}
     */
    createGhost(draggableComponent) {
        // по идее тут можно собрать демо html основываясь и на parent компоненте вытащить то что нужно какие то другие компоненты и взять их шаблоны для билда
        //   let tabbedPane = draggableComponent.getParent().getParent() // из tab добираемся до TabbedPane
        //    let template = tabbedPane.getTemplate();
        return {
            draggable: draggableComponent.getHtml().cloneNode(true),
            // 'tab-root': draggableComponent.getHtml().cloneNode(true),
            //  'workspace-container': template
        };
    }

}
