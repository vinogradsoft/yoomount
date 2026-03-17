import SpaceOrientation from "./geometry/SpaceOrientation.js";
import DnDContext from "./DnDContext.js";
import DraggableProgram from "./DraggableProgram";
import {DomElement} from "../utils/DOMUtils";
import Container from "../components/Container.js";

var engine = null;
export default class DragEngine {


    constructor() {
        this.contexts = new Map();
    }

    static getInstance() {
        if (engine === null) {
            engine = new DragEngine();
        }
        return engine;
    }

    detectAndInstall(component) {
        let fragment = component.getHtml();
        if (fragment instanceof DomElement) {
            fragment = fragment.get();
        }
        if (fragment.dataset) {
            let draggable = fragment.dataset.hasOwnProperty('dndDraggable') ? fragment.dataset['dndDraggable'] : null;


            if (draggable) {
                let draggableProgram = component.getDraggableProgram();
                if (draggableProgram instanceof DraggableProgram) {
                    let handle = fragment.querySelector('[data-dnd-draghandle]');
                    fragment.setAttribute("draggable", true);

                    let addActiveDraggableSelectors = this.emptyAddActiveDraggableSelectors;
                    let removeActiveDraggableSelectors = this.emptyRemoveActiveDraggableSelectors;
                    let addDemoDraggableSelectors = this.defaultAddDemoDraggableSelectors;
                    let dragEnd = this.userDragEnd;
                    let draggableCondition = draggableProgram.dragCondition;
                    let convertFormat = draggableProgram.convertFormat;
                    let dragImage = draggableProgram.dragImage;
                    let createDemoFragment = draggableProgram.createGhost;

                    fragment.addEventListener('dragstart', {
                        handleEvent: this.dragstart,
                        component: component,
                        addActiveDraggableSelectors: addActiveDraggableSelectors,
                        addDemoDraggableSelectors: addDemoDraggableSelectors,
                        draggableCondition: draggableCondition,
                        convertFormat: convertFormat,
                        dragImage: dragImage,
                        createDemoFragment: createDemoFragment,
                        manager: this
                    });

                    fragment.addEventListener('dragend', {
                        handleEvent: this.dragend,
                        component: component,
                        userDragEnd: dragEnd,
                        removeActiveDraggableSelectors: removeActiveDraggableSelectors,
                        manager: this
                    });

                    if (handle) {
                        handle.addEventListener('mousedown', {
                            handleEvent: this.mousedown,
                            component: component,
                            manager: this
                        });
                        handle.addEventListener('mouseup', {
                            handleEvent: this.mouseup,
                            component: component,
                            manager: this
                        });
                        component.draghandleElement = handle;
                    }

                    component.draggableFormat = draggable;
                    component.draggableElement = fragment;
                }
            }
        }

        let dropzones = fragment.querySelectorAll(`[data-dnd-dropzone]`);

        for (let key = 0; key < dropzones.length; key++) {
            let dropzone = dropzones[key];
            let role = dropzone.dataset.hasOwnProperty('ymRole') ? dropzone.dataset['ymRole'] : null;

            if (role) {
                let dropzoneName = dropzone.dataset['dndDropzone'];
                let dropZoneProgram = component.getDropZoneProgram(dropzoneName);

                if (dropZoneProgram === null) {
                    continue;
                }

                let dropZoneAcceptable = dropZoneProgram.getAcceptable();
                if (!Array.isArray(dropZoneAcceptable) || dropZoneAcceptable.length < 1) {
                    throw new Error('An unexpected value is acceptable. An array of component names is expected.');
                }

                let direction = null;
                let getIndex = null;


                let dropZoneProgramDirection = dropZoneProgram.getDirection();
                if (dropZoneProgramDirection === 'vertical') {
                    direction = this.verticalDirection.bind(this);
                    getIndex = this.getIndexWithVerticalDirection.bind(this);
                } else if (dropZoneProgramDirection === 'horizontal') {
                    direction = this.horizontalDirection.bind(this);
                    getIndex = this.getIndexWithHorizontalDirection.bind(this);
                } else {
                    throw new Error('Incorrect direction setting. "vertical" or "horizontal" is expected.');
                }

                let threshold = null;

                let customThreshold = Math.abs(dropZoneProgram.getThreshold());
                if (isNaN(customThreshold)) {
                    customThreshold = 0
                }

                if (customThreshold > 1) {
                    customThreshold = 1;
                }

                threshold = customThreshold;

                let addSelectorsActive = this.addEmptySelectorsActive;
                let removeSelectorsActive = this.removeEmptySelectorsActive;

                this.contexts.set(dropzone, new DnDContext(component, role, this, dropZoneProgram,
                    dropZoneAcceptable, dropzone, direction, threshold, getIndex, dropZoneProgram.dropCondition, addSelectorsActive,
                    removeSelectorsActive, dropZoneProgram.drop));
            }
        }
    }

    executeAfterCreatingAll(topAncestor) {
        let fragment = topAncestor.getHtml();
        if (fragment instanceof DomElement) {
            fragment = fragment.get();
        }
        fragment.addEventListener('dragover', {
            handleEvent: this.dragover,
            contexts: this.contexts,
            manager: this
        });

        fragment.addEventListener('drop', {
            handleEvent: this.drop,
            contexts: this.contexts,
            manager: this
        });

        fragment.addEventListener('dragleave', {
            handleEvent: this.dragleave,
            contexts: this.contexts,
            element: fragment,
            manager: this
        });

        fragment.addEventListener('dragenter', {
            handleEvent: this.dragenter,
            contexts: this.contexts,
            manager: this
        });
    }

    unregister() {

    }

    addNotEmptySelectorsActive(context) {
        context.dropzoneElement.classList.add(context.dropzoneSettings.selectors.active)
    }

    removeNotEmptySelectorsActive(context) {
        context.dropzoneElement.classList.remove(context.dropzoneSettings.selectors.active)
    }

    addEmptySelectorsActive(context) {

    }

    removeEmptySelectorsActive(context) {

    }

    defaultDropCondition(draggableComponent, oldDropzoneComponent, oldIndex, oldRoleName,
                         newDropzoneComponent, index, spaceName) {
        return true;
    }

    defaultDrop(draggableComponent, oldDropzoneComponent, oldIndex,
                oldRoleName, newDropzoneComponent, newIndex, newRoleName) {
        newDropzoneComponent.insertChild(draggableComponent, newRoleName, newIndex);
    }

    getIndexWithVerticalDirection(idx, e, rect, threshold, demoIndex) {
        let max = (rect.height / 2) * threshold;
        let result = SpaceOrientation.beginningOrEnd(e.clientY, rect.top, rect.height);

        if (result.distance < max) {
            return null;
        }

        if (demoIndex === -1 && result.distance < max) {
            return idx;
        }

        if (demoIndex < idx) {
            idx++;
        }
        return idx;
    }

    getIndexWithHorizontalDirection(idx, e, rect, threshold, demoIndex) {
        let max = (rect.width / 2) * threshold;
        let result = SpaceOrientation.beginningOrEnd(e.clientX, rect.left, rect.width);

        if (result.distance < max) {
            return null;
        }

        if (result.distance < max && demoIndex === -1) {
            return idx;
        }

        if (demoIndex < idx) {
            idx++;
        }
        return idx;
    }

    horizontalDirection(idx, segment, demoIndex, max) {
        if (idx === max && demoIndex === -1) {
            idx++;
            return idx;
        }
        if (demoIndex === idx || demoIndex === -1) {
            return idx;
        }

        if (segment.side === SpaceOrientation.RIGHT && demoIndex < idx) {
            return idx;
        }

        if (segment.side === SpaceOrientation.LEFT && idx > 0) {
            idx--;
        } else if (segment.side === SpaceOrientation.RIGHT) {
            idx++;
        } else if (segment.side === SpaceOrientation.TOP && idx > 0 && demoIndex < idx) {
            idx++;
        } else if (segment.side === SpaceOrientation.BOTTOM && idx > 0 && demoIndex < idx) {
            idx++;
        }
        return idx;
    }

    verticalDirection(idx, segment, demoIndex, max) {
        if (idx === max && demoIndex === -1) {
            idx++;
            return idx;
        }

        if (demoIndex === idx || demoIndex === -1) {
            return idx;
        }

        if (segment.side === SpaceOrientation.BOTTOM && demoIndex < idx) {
            return idx;
        }

        if (segment.side === SpaceOrientation.TOP && idx > 0) {
            idx--;
        } else if (segment.side === SpaceOrientation.BOTTOM) {
            idx++;
        } else if (segment.side === SpaceOrientation.LEFT && idx > 0 && demoIndex < idx) {
            idx++;
        } else if (segment.side === SpaceOrientation.RIGHT && idx > 0 && demoIndex < idx) {
            idx++;
        }
        return idx;
    }

    dragleave(e) {
        if (!this.manager.demoFragment) {
            return;
        }
        if (this.manager.demoFragment.parentElement === null) {
            return;
        }
        let elem = this.element;
        let rect = elem.getBoundingClientRect();
        if (
            (e.clientX <= rect.left || e.clientX >= rect.right) ||
            (e.clientY <= rect.top || e.clientY >= rect.bottom)
        ) {
            this.manager.contextDragleave(this.manager.currentContext, e);
            console.log('dragleave');
        }
    }

    dragenter(e) {
        let el = document.elementFromPoint(e.clientX, e.clientY);
        let context = this.manager.findContext(el);
        if (this.manager.currentContext && this.manager.currentContext !== context) {
            this.manager.contextDragleave(this.manager.currentContext, e);
            console.log('dragenter2');
        }
        if (context) {
            this.manager.currentContext = context;
        }

    }

    findContext(element) {
        let node = element;
        while (node) {
            if (node.dataset.hasOwnProperty('dndDropzone')) {
                let context = this.contexts.get(node);
                if (context && context.isAvailable()) {
                    return context;
                }
                node = node.parentElement;
            } else {
                node = node.parentElement;
            }
        }
        return null;
    }

    dragover(e) {
        if (!(this.manager.currentDragged instanceof Container)) {
            return;
        }
        let el = document.elementFromPoint(e.clientX, e.clientY);
        let context = this.manager.findContext(el);
        if (context) {
            let childs = context.component.getChildrenBy(context.role);

            if (childs) {
                let childrenElements = context.dropzoneElement.children;
                let demoIndex = Array.from(childrenElements).indexOf(this.manager.demoFragment);

                for (let i in childs) {
                    let child = childs[i];

                    if (child.containsPoint(e.clientX, e.clientY)) {
                        let rect = child.getHtml().get().getBoundingClientRect();
                        let childIdx = Array.from(childrenElements).indexOf(child.getHtml().get());

                        let idx = context.getIndex(
                            childIdx,
                            e,
                            rect,
                            context.threshold,
                            demoIndex
                        );

                        if (idx === null) {
                            if (typeof this.manager.demoFragmentIndex !== "undefined" &&
                                context.dropCondition(
                                    this.manager.currentDragged,
                                    this.manager.oldParentCurrentDragged,
                                    this.manager.oldIndexCurrentDragged,
                                    this.manager.oldRoleName,
                                    context.component,
                                    this.manager.demoFragmentIndex,
                                    context.role
                                )
                            ) {
                                e.preventDefault();
                            }
                            return;
                        }
                        let checkIdx = demoIndex < idx ? idx - 1 : idx;
                        if (
                            context.dropCondition(
                                this.manager.currentDragged,
                                this.manager.oldParentCurrentDragged,
                                this.manager.oldIndexCurrentDragged,
                                this.manager.oldRoleName,
                                context.component,
                                checkIdx,
                                context.role
                            )
                        ) {
                            e.preventDefault();
                            context.addSelectorsActive(context);
                            //TODO: надо вставлять DropZoneProgram.insertGhost
                            context.component.ui.insertElement(context.dropzoneElement, this.manager.demoFragment, idx);
                            this.manager.demoFragmentIndex = checkIdx;
                        }
                        if (
                            this.manager.demoFragment &&
                            this.manager.demoFragment.parentElement !== null &&
                            this.manager.demoFragmentIndex > 0
                        ) {
                            e.preventDefault();
                        }
                        return;
                    }
                }

                let side = SpaceOrientation.getElementWithMinDistance(childrenElements, e.clientX, e.clientY);

                let idx = Array.from(childrenElements).indexOf(side.element);
                let length = childs.length;
                if (length > 0) {
                    length--;
                }
                idx = context.direction(idx, side, demoIndex, length);
                let checkIdx = demoIndex < idx && demoIndex !== -1 ? idx - 1 : idx;
                if (
                    context.dropCondition(
                        this.manager.currentDragged,
                        this.manager.oldParentCurrentDragged,
                        this.manager.oldIndexCurrentDragged,
                        this.manager.oldRoleName,
                        context.component,
                        checkIdx,
                        context.role
                    )
                ) {
                    e.preventDefault();
                    if (checkIdx !== demoIndex) {
                        context.addSelectorsActive(context);
                        //TODO: надо вставлять DropZoneProgram.insertGhost
                        context.component.ui.insertElement(context.dropzoneElement, this.manager.demoFragment, idx);
                        this.manager.demoFragmentIndex = checkIdx;
                    }
                } else {
                    if (
                        this.manager.demoFragment &&
                        this.manager.demoFragment.parentElement !== null &&
                        this.manager.demoFragmentIndex > 0
                    ) {
                        e.preventDefault();
                    }
                }
            } else {
                if (
                    context.dropCondition(
                        this.manager.currentDragged,
                        this.manager.oldParentCurrentDragged,
                        this.manager.oldIndexCurrentDragged,
                        this.manager.oldRoleName,
                        context.component,
                        0,
                        context.role
                    )
                ) {
                    e.preventDefault();
                    let childrenElements = context.dropzoneElement.children;
                    let demoIndex = Array.from(childrenElements).indexOf(this.manager.demoFragment);
                    if (demoIndex === -1) {
                        context.addSelectorsActive(context);
                        //TODO: надо вставлять DropZoneProgram.insertGhost
                        context.component.ui.insertElement(context.dropzoneElement, this.manager.demoFragment, 0);
                        this.manager.demoFragmentIndex = 0;
                    }
                }
            }
        }
    }

    contextDragleave(context, e) {
        if (typeof context === "undefined") {
            return;
        }
        let rect = context.dropzoneElement.getBoundingClientRect();
        if (
            (e.clientX <= rect.left || e.clientX >= rect.right) ||
            (e.clientY <= rect.top || e.clientY >= rect.bottom)
        ) {
            if (this.demoFragment.parentElement !== null) {
                this.demoFragment.parentElement.removeChild(this.demoFragment);
            }
            context.removeSelectorsActive(context);
            delete this.demoFragmentIndex;
        }
    }

    drop(e) {
        if (
            !this.manager.currentDragged instanceof Container ||
            this.manager.demoFragmentIndex < 0 ||
            typeof this.manager.demoFragmentIndex === "undefined"
        ) {
            return;
        }
        let el = document.elementFromPoint(e.clientX, e.clientY);
        let context = this.manager.findContext(el);
        if (context) {
            if (this.manager.demoFragment.parentElement) {
                this.manager.demoFragment.parentElement.removeChild(this.manager.demoFragment);
            }

            this.manager.aborted = true;
console.log('context',context);
            if (
                context.dropCondition(
                    this.manager.currentDragged,
                    this.manager.oldParentCurrentDragged,
                    this.manager.oldIndexCurrentDragged,
                    this.manager.oldRoleName,
                    context.component,
                    this.manager.demoFragmentIndex,
                    context.role
                )
            ) {
                context.removeSelectorsActive(context);
                context.drop(
                    this.manager.currentDragged,
                    this.manager.oldParentCurrentDragged,
                    this.manager.oldIndexCurrentDragged,
                    this.manager.oldRoleName,
                    context.component,
                    this.manager.demoFragmentIndex,
                    context.role
                );
                this.manager.aborted = false;
            }
        }
    }

    mousedown(e) {
        this.manager.handleUuid = this.component.uuid;
    }

    mouseup(e) {
        delete this.manager.handleUuid;
    }

    dragstart(e) {
        if (this.manager.currentDragged) {
            return;
        }
        if (this.component.draghandleElement && this.manager.handleUuid !== this.component.uuid) {
            e.preventDefault();
            delete this.manager.handleUuid;
            return;
        }
        delete this.manager.handleUuid;
        let draggable = this.component.getDraggableProgram();

        if (!this.draggableCondition(this.component.getHtml().get(), this.component)) {
            e.preventDefault();
            return;
        }

        let value = this.convertFormat(this.component, this.component.draggableFormat);

        this.dragImage(this.component, this.component.draggableFormat, e.dataTransfer.setDragImage);

        e.dataTransfer.setData(this.component.draggableFormat, value);
        this.manager.currentDragged = this.component;
        this.manager.demoFragment = this.createDemoFragment(this.component);

        this.addActiveDraggableSelectors(draggable, this.component);
        this.addDemoDraggableSelectors(draggable, this.manager.demoFragment);

        this.manager.aborted = true;

        setTimeout(function () {
            this.manager.oldParentCurrentDragged = this.manager.currentDragged.getParent();

            let roleName = this.manager.oldParentCurrentDragged.getRoleNameBy(this.component);
            this.manager.oldRoleName = roleName;
            this.manager.oldIndexCurrentDragged = this.manager.oldParentCurrentDragged.getChildIndexByRole(this.component, roleName);
            let roleElement = this.manager.oldParentCurrentDragged.getRoleElementBy(roleName);
            this.manager.currentDragged.setParent(null);
            this.manager.oldParentCurrentDragged.ui.insertElement(
                roleElement, this.manager.demoFragment, this.manager.oldIndexCurrentDragged);
        }.bind(this), 0);
    }

    dragend(e) {
        if (this.component !== this.manager.currentDragged) {
            delete this.manager.handleUuid;
            delete this.manager.demoFragment;
            delete this.manager.currentContext;
            delete this.manager.oldParentCurrentDragged;
            delete this.manager.oldRoleName;
            delete this.manager.oldIndexCurrentDragged;
            delete this.manager.demoFragmentIndex;
            delete this.manager.currentDragged;
            delete this.manager.aborted;
            e.preventDefault();
            return;
        }
        delete this.manager.handleUuid;
        if (this.manager.demoFragment && this.manager.demoFragment.parentElement) {
            this.manager.demoFragment.parentElement.removeChild(this.manager.demoFragment);
        }
        let draggableProgram = this.component.getDraggableProgram();

        this.removeActiveDraggableSelectors(draggableProgram, this.component);

        this.userDragEnd(draggableProgram, this.component);
        delete this.manager.demoFragment;

        if (this.manager.aborted) {
            this.manager.oldParentCurrentDragged.insertChildByRole(this.manager.currentDragged, this.manager.oldRoleName, this.manager.oldIndexCurrentDragged);
        }
        delete this.manager.currentContext;
        delete this.manager.oldParentCurrentDragged;
        delete this.manager.oldRoleName;
        delete this.manager.oldIndexCurrentDragged;
        delete this.manager.demoFragmentIndex;
        delete this.manager.currentDragged;
        delete this.manager.aborted;
    }

    emptyDragend(draggable, component) {

    }

    userDragEnd(draggable, component) {
        draggable.dragend(component);
    }

    defaultAddDemoDraggableSelectors(draggable, demoFragment) {
        console.log(demoFragment);
        demoFragment.style.opacity = 0.4;
    }

    userAddDemoDraggableSelectors(draggable, demoFragment) {
        demoFragment.classList.add(draggable.selectors.demo);
    }

    emptyRemoveActiveDraggableSelectors(draggable, component) {
        console.log('emptyRemoveActiveDraggableSelectors');
    }

    userRemoveActiveDraggableSelectors(draggable, component) {
console.log('userRemoveActiveDraggableSelectors');
       // component.getHtml().get().classList.remove(draggable.selectors.active);
    }

    emptyAddActiveDraggableSelectors(draggable, component) {

    }

    userAddActiveDraggableSelectors(draggable, component) {
        component.getHtml().get().classList.add(draggable.selectors.active);
    }

    defaultDraggableCondition(draggableElement, draggableComponent) {
        return true;
    }

    defaultConvertFormat(component, draggableFormat) {
        return component;
    }

    defaultSetDragImage(component, draggableFormat, setDragImage) {

    }

    createDemoFragment(component) {
        return component.getHtml().get().cloneNode(true);
    }

}