export default class DropZoneProgram {

    /**
     * @param threshold доля размера элемента по оси drop zone, после которой preview
     * переключается на соседнюю позицию. Движок нормализует значение в диапазон 0..1.
     * @param direction направление сортировки: "vertical" или "horizontal".
     */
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
     * Направление сортировки. Допустимые значения: "vertical" или "horizontal".
     * @param value
     */
    setDirection(value) {
        this._direction = value;
    }

    /**
     * Имена компонентов, которые может принять drop zone.
     * Сравниваются с draggableComponent.getName(), а не с DraggableProgram.getName().
     * Это вопрос "какой компонент я умею принять?", а не "какой handle летит?".
     * @returns {string[]}
     */
    getAcceptable() {
        return [];
    }

    /**
     * Проверка возможности drop в уже нормализованную позицию.
     *
     * Метод не должен менять component tree, model или DOM. Он отвечает только
     * на вопрос "можно ли показать preview/drop здесь?". Реальные изменения
     * выполняются в drop().
     *
     * @param draggableComponent компонент который перетаскивается
     * @param fromDropzoneComponent компонент из которого перетаскивается
     * @param oldIndex индекс компонента в oldRole на момент dragstart
     * @param oldRole роль компонента из которого перетаскивается
     * @param toDropzoneComponent компонент в которой перетаскивается (новое место положение)
     * @param newIndex валидный индекс вставки в компонентной модели; движок нормализует его до вызова.
     * Для same-container reorder это индекс после исключения текущего dragged из hit-test списка.
     * @param newRole роль в которую будет положен компонент в новом местоположении
     * @returns {boolean}
     */
    dropCondition(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole
    ) {
        return false;
    }

    /**
     * Базовая drop zone ничего не меняет. Компонент, который реально поддерживает drop,
     * должен переопределить этот метод и работать через публичный API целевого компонента.
     *
     * Метод может менять component/model state, но не должен править DOM напрямую.
     * DOM должен обновиться через публичный API компонента и его UI.
     *
     * @param draggableComponent компонент который перетаскивается
     * @param fromDropzoneComponent компонент из которого перетаскивается
     * @param oldIndex индекс компонента в oldRole на момент dragstart
     * @param oldRole роль компонента из которого перетаскивается
     * @param toDropzoneComponent компонент в которой перетаскивается (новое место положение)
     * @param newIndex валидный индекс вставки в компонентной модели
     * @param newRole роль в которую будет положен компонент в новом местоположении
     * @returns {boolean}
     */
    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {
        return false;
    }

    /**
     *
     * Визуальная вставка ghost-а. Этот метод должен вызываться только если
     * dropCondition() == true или движок показывает исходную позицию dragged.
     *
     * Нельзя клонировать элементы ghost внутри insertGhost: один и тот же ghost
     * должен физически переезжать между позициями preview.
     *
     * @param draggableComponent
     * @param fromDropzoneComponent
     * @param oldIndex
     * @param oldRole
     * @param toDropzoneComponent
     * @param newIndex это индекс как он виден в компонентной модели
     * @param newRole
     * @param ghost объект с role-keyed Element values из DraggableProgram.createGhost()
     * @param targetIndexHtml это index для DOM preview. Он может отличаться от newIndex,
     * когда DOM содержит ghost/decorations или не повторяет component order один к одному.
     */
    insertGhost(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        ghost,
        targetIndexHtml
    ) {
        toDropzoneComponent.getUI().insertGhost(toDropzoneComponent, ghost.draggable, newRole, targetIndexHtml);
    }

    /**
     * Reserved hook для visual feedback, когда dropCondition() == false.
     * Не должен менять model/component tree.
     * @param draggableComponent
     * @param fromDropzoneComponent
     * @param oldIndex
     * @param oldRole
     * @param toDropzoneComponent
     * @param newIndex
     * @param newRole
     * @param ghost на счет него есть сомнения нужно не нужно мне кажется что будет так что реагировать просто не будут да и все или оверлэй какой-то может всплыть над дропзоной, ну хз
     * @param targetIndexHtml
     */
    insertProhibitedFeedback(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        ghost,
        targetIndexHtml
    ) {
    }

}
