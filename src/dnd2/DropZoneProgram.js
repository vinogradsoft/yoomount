export default class DropZoneProgram {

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
     * Имена компонентов, которые может принять drop zone.
     * @returns {string[]}
     */
    getAcceptable() {
        return [];
    }

    /**
     * @param draggableComponent компонент который перетаскивается
     * @param fromDropzoneComponent компонент из которого перетаскивается
     * @param oldIndex индекс присвоенный в компоненте из которого перетаскивается
     * @param oldRole слот компонента из которого перетаскивается
     * @param toDropzoneComponent компонент в которой перетаскивается (новое место положение)
     * @param newIndex индекс который должен получить в моменте drop
     * @param newRole слот в который будет положен компонент в новом местоположении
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
     *
     * @param draggableComponent компонент который перетаскивается
     * @param fromDropzoneComponent компонент из которого перетаскивается
     * @param oldIndex индекс присвоенный в компоненте из которого перетаскивается
     * @param oldRole слот компонента из которого перетаскивается
     * @param toDropzoneComponent компонент в которой перетаскивается (новое место положение)
     * @param newIndex индекс который должен получить в моменте drop
     * @param newRole слот в который будет положен компонент в новом местоположении
     */
    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {

        if (fromDropzoneComponent === toDropzoneComponent) {
            fromDropzoneComponent.removeComponent(draggableComponent);
            toDropzoneComponent.insertChild(draggableComponent, newRole, newIndex);
        } else {
            toDropzoneComponent.insertChild(draggableComponent, newRole, newIndex);
        }
    }

    /**
     *
     * важно то что этот метод должен вызываться если он строго dropCondition() == true, т.е. перед вызовом проверять
     * и важно не клонировать html elems из ghost в закромах DnD, чтобы они при insert покидали свою прежнюю локацию.
     *
     * @param draggableComponent
     * @param fromDropzoneComponent
     * @param oldIndex
     * @param oldRole
     * @param toDropzoneComponent
     * @param newIndex это индекс как он виден в компоненте
     * @param newRole
     * @param ghost объект с шаблонами
     * @param targetIndexHtml это тот index который будет в html. это может отличаться newIndex в некоторых случаях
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
     * надо продумать тот вариант когда уходит курсор с объекта чтобы венуть style обратно
     * Этот метод должен вызываться когда dropCondition() == false чтобы как то модифицировать компоненты или как то по
     * другому, если надо показать, что перетаскивать сюда запрещено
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
        toDropzoneComponent.getHtml().get().children[targetIndexHtml].style.backgroundColor = 'red';
    }

}
