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

    isElement(value) {
        return typeof Element !== "undefined" && value instanceof Element;
    }

    /**
     * Имена компонентов, которые может принять drop zone.
     * Сравниваются с draggableComponent.getName(), а не с DraggableProgram.getName().
     * Это component acceptance identity: "какой компонент я умею принять?",
     * а не "какой program/handle/format летит?".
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
     * @param context runtime DnD context
     * @param event browser DragEvent, если preview/drop вызван из DOM-события
     * @returns {boolean}
     */
    dropCondition(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        context,
        event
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
     * @param context runtime DnD context
     * @param event browser DragEvent, если drop вызван из DOM-события
     * @returns {boolean}
     */
    drop(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        context,
        event
    ) {
        return false;
    }

    /**
     * Проверка external/native payload, например files из browser DataTransfer.
     *
     * Этот hook не должен менять component tree, model или DOM. Для raw browser
     * payload-ов индексов нет, потому что это не component reorder.
     * @param payload нормализованный DnD payload
     * @param toDropzoneComponent component owner drop zone
     * @param newRole role из data-dnd-role
     * @returns {boolean}
     */
    dropPayloadCondition(payload, toDropzoneComponent, newRole) {
        return false;
    }

    /**
     * Применение external/native payload. Raw File objects не должны уходить в
     * worker/replay; конкретный component сам решает, что с ними делать.
     * @param payload нормализованный DnD payload
     * @param toDropzoneComponent component owner drop zone
     * @param newRole role из data-dnd-role
     * @returns {boolean}
     */
    dropPayload(payload, toDropzoneComponent, newRole) {
        return false;
    }

    /**
     * Hook перед финальным drop, пока visual ghost еще находится в DOM.
     *
     * Не должен менять component tree, model или DOM. Основное назначение:
     * снять визуальные параметры preview, которые нужны UI после перестройки.
     *
     * @param draggableComponent компонент который перетаскивается
     * @param fromDropzoneComponent компонент из которого перетаскивается
     * @param oldIndex индекс компонента в oldRole на момент dragstart
     * @param oldRole роль компонента из которого перетаскивается
     * @param toDropzoneComponent компонент в которой перетаскивается
     * @param newIndex валидный индекс вставки в компонентной модели
     * @param newRole роль в которую будет положен компонент в новом местоположении
     * @param ghost объект с role-keyed Element values из DraggableProgram.createGhost()
     * @param context runtime DnD context
     * @param event browser DragEvent, если drop вызван из DOM-события
     * @returns {boolean}
     */
    prepareDrop(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        ghost,
        context,
        event
    ) {
        return false;
    }

    /**
     * Visual feedback для разрешенного external/native payload hover.
     * Не должен менять component tree.
     * @param payload нормализованный DnD payload
     * @param toDropzoneComponent component owner drop zone
     * @param newRole role из data-dnd-role
     */
    insertPayloadFeedback(payload, toDropzoneComponent, newRole) {
    }

    /**
     * Visual cleanup после ухода external/native payload из drop zone.
     * @param payload нормализованный DnD payload
     * @param toDropzoneComponent component owner drop zone
     * @param newRole role из data-dnd-role
     */
    removePayloadFeedback(payload, toDropzoneComponent, newRole) {
    }

    /**
     * Visual feedback для запрещенного external/native payload hover.
     * @param payload нормализованный DnD payload
     * @param toDropzoneComponent component owner drop zone
     * @param newRole role из data-dnd-role
     */
    insertPayloadProhibitedFeedback(payload, toDropzoneComponent, newRole) {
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
     * @param context runtime DnD context
     * @param event browser DragEvent, если preview вызван из DOM-события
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
        targetIndexHtml,
        context,
        event
    ) {
        toDropzoneComponent.getUI().insertGhost(toDropzoneComponent, ghost.draggable, newRole, targetIndexHtml);
    }

    /**
     * Cleanup для визуального component ghost/preview.
     * Нужен drop zone-ам, которые показывают overlay/edge indicator вместо DOM ghost.
     */
    removeGhostFeedback(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        ghost,
        context
    ) {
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
     * @param context runtime DnD context
     * @param event browser DragEvent, если feedback вызван из DOM-события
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
        targetIndexHtml,
        context,
        event
    ) {
        let element = ghost != null && this.isElement(ghost.dropzoneElement)
            ? ghost.dropzoneElement
            : context != null && this.isElement(context.dropzoneElement)
                ? context.dropzoneElement
                : null;
        if (element == null) {
            return;
        }
        element.setAttribute("data-ym-dnd-state", "rejected");
        if (Number.isInteger(newIndex)) {
            element.setAttribute("data-ym-dnd-reject-index", String(newIndex));
        } else {
            element.removeAttribute("data-ym-dnd-reject-index");
        }
    }

    /**
     * Cleanup для visual feedback, когда dropCondition() == false.
     * @param draggableComponent
     * @param fromDropzoneComponent
     * @param oldIndex
     * @param oldRole
     * @param toDropzoneComponent
     * @param newIndex
     * @param newRole
     * @param ghost объект с role-keyed Element values из DraggableProgram.createGhost()
     * @param targetIndexHtml
     * @param context runtime DnD context
     * @param event browser DragEvent, если cleanup вызван из DOM-события
     */
    removeProhibitedFeedback(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        ghost,
        targetIndexHtml,
        context,
        event
    ) {
        let element = ghost != null && this.isElement(ghost.dropzoneElement)
            ? ghost.dropzoneElement
            : context != null && this.isElement(context.dropzoneElement)
                ? context.dropzoneElement
                : null;
        if (element == null) {
            return;
        }
        element.removeAttribute("data-ym-dnd-state");
        element.removeAttribute("data-ym-dnd-reject-index");
    }

}
