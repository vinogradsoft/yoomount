import SpaceOrientation from "./geometry/SpaceOrientation.js";
import DnDContext from "./DnDContext.js";
import DraggableProgram from "./DraggableProgram";
import {DomElement} from "../utils/DOMUtils";
import Container from "../components/Container.js";

var engine = null;

function isDomElement(value) {
    return typeof Element !== "undefined" && value instanceof Element;
}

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

    getCurrentDraggableComponentName() {
        return this.currentDragged != null && typeof this.currentDragged.getName === "function"
            ? this.currentDragged.getName()
            : null;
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
                    let draggableCondition = draggableProgram.dragCondition.bind(draggableProgram);
                    let convertFormat = draggableProgram.convertFormat.bind(draggableProgram);
                    let dragImage = draggableProgram.dragImage.bind(draggableProgram);
                    let createDemoFragment = draggableProgram.createGhost.bind(draggableProgram);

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
            let role = dropzone.dataset.hasOwnProperty('dndRole')
                ? dropzone.dataset['dndRole']
                : dropzone.dataset.hasOwnProperty('ymRole')
                    ? dropzone.dataset['ymRole']
                    : null;

            if (role) {
                let dropzoneName = dropzone.dataset['dndDropzone'];
                let dropZoneProgram = component.getDropZoneProgram(dropzoneName);

                if (dropZoneProgram === null) {
                    continue;
                }

                let acceptableComponentNames = dropZoneProgram.getAcceptable();
                if (!Array.isArray(acceptableComponentNames) || acceptableComponentNames.length < 1) {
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
                    acceptableComponentNames, dropzone, direction, threshold, getIndex,
                    dropZoneProgram.dropCondition.bind(dropZoneProgram), addSelectorsActive,
                    removeSelectorsActive, dropZoneProgram.drop.bind(dropZoneProgram)));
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
                         newDropzoneComponent, index, newRoleName) {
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
        }
    }

    dragenter(e) {
        let el = document.elementFromPoint(e.clientX, e.clientY);
        let context = this.manager.findContext(el);
        if (this.manager.currentContext && this.manager.currentContext !== context) {
            this.manager.contextDragleave(this.manager.currentContext, e);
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

    normalizeGhost(ghost, fallbackRole = "default") {
        if (isDomElement(ghost)) {
            let result = {};
            result[fallbackRole] = ghost;
            result.default = ghost;
            result.draggable = ghost;
            return result;
        }

        if (ghost != null && typeof ghost === "object") {
            return ghost;
        }

        return {};
    }

    resolveGhostElement(ghost, role = null) {
        if (isDomElement(ghost)) {
            return ghost;
        }

        if (ghost == null || typeof ghost !== "object") {
            return null;
        }

        if (role != null && isDomElement(ghost[role])) {
            return ghost[role];
        }
        if (isDomElement(ghost.default)) {
            return ghost.default;
        }
        if (isDomElement(ghost.draggable)) {
            return ghost.draggable;
        }

        let keys = Object.keys(ghost);
        for (let i = 0; i < keys.length; i++) {
            if (isDomElement(ghost[keys[i]])) {
                return ghost[keys[i]];
            }
        }
        return null;
    }

    createDropGhostPayload(context) {
        let ghost = this.normalizeGhost(this.demoGhost || this.demoFragment, context != null ? context.role : "default");
        let payload = Object.assign({}, ghost);
        if (!isDomElement(payload.draggable)) {
            payload.draggable = this.resolveGhostElement(payload, context != null ? context.role : null);
        }
        if (context != null) {
            payload.dropzoneElement = context.dropzoneElement;
        }
        return payload;
    }

    makeGhostElementInert(element) {
        if (!isDomElement(element)) {
            return;
        }

        let elements = [element].concat(Array.from(element.querySelectorAll("*")));
        for (let i = 0; i < elements.length; i++) {
            let item = elements[i];
            item.style.pointerEvents = "none";
            item.removeAttribute("draggable");
        }
        element.setAttribute("aria-hidden", "true");
    }

    prepareGhost(ghost) {
        let elements = [];
        if (isDomElement(ghost)) {
            elements.push(ghost);
        } else if (ghost != null && typeof ghost === "object") {
            let keys = Object.keys(ghost);
            for (let i = 0; i < keys.length; i++) {
                let element = ghost[keys[i]];
                if (isDomElement(element) && elements.indexOf(element) === -1) {
                    elements.push(element);
                }
            }
        }

        for (let i = 0; i < elements.length; i++) {
            this.makeGhostElementInert(elements[i]);
        }
    }

    resolveComponentElement(component) {
        if (component == null || typeof component.getHtml !== "function") {
            return null;
        }

        let html = component.getHtml();
        if (html instanceof DomElement) {
            return html.get();
        }
        if (isDomElement(html)) {
            return html;
        }
        if (html != null && typeof html.get === "function") {
            let element = html.get();
            return isDomElement(element) ? element : null;
        }

        return null;
    }

    containsElementPoint(element, x, y) {
        if (!isDomElement(element)) {
            return false;
        }

        let rect = element.getBoundingClientRect();
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    }

    resolveDropzoneChildren(context) {
        if (context == null
            || context.component == null
            || typeof context.component.getChildrenInRole !== "function") {
            return [];
        }

        let children = context.component.getChildrenInRole(context.role);
        return Array.isArray(children) ? children : [];
    }

    resolveDropzoneGhostIndex(context, itemCount) {
        let index = null;
        if (Number.isInteger(this.demoFragmentIndex)) {
            index = this.demoFragmentIndex;
        } else if (context != null
            && context.component === this.oldParentCurrentDragged
            && context.role === this.oldRoleName
            && Number.isInteger(this.oldIndexCurrentDragged)) {
            index = this.oldIndexCurrentDragged;
        }

        if (!Number.isInteger(index)) {
            return -1;
        }

        if (index < 0) {
            return 0;
        }
        if (index > itemCount) {
            return itemCount;
        }
        return index;
    }

    resolveDropzoneItems(context, children = []) {
        let items = [];

        for (let i = 0; i < children.length; i++) {
            let child = children[i];
            if (child === this.currentDragged) {
                continue;
            }

            let element = this.resolveComponentElement(child);
            if (isDomElement(element)) {
                items.push({component: child, element: element, ghost: false});
            }
        }

        return items;
    }

    resolveDropzoneInsertionLimit(context, children = null) {
        let resolvedChildren = Array.isArray(children)
            ? children
            : this.resolveDropzoneChildren(context);
        let limit = 0;
        for (let i = 0; i < resolvedChildren.length; i++) {
            if (resolvedChildren[i] !== this.currentDragged) {
                limit++;
            }
        }
        return limit;
    }

    normalizeDropIndex(index, insertionLimit) {
        if (!Number.isInteger(index) || !Number.isInteger(insertionLimit) || insertionLimit < 0) {
            return null;
        }

        if (index < 0) {
            return 0;
        }
        if (index > insertionLimit) {
            return insertionLimit;
        }
        return index;
    }

    resolveDropIndex(context, index, children = null) {
        return this.normalizeDropIndex(index, this.resolveDropzoneInsertionLimit(context, children));
    }

    isOriginalDropPosition(context, index) {
        return context != null
            && context.component === this.oldParentCurrentDragged
            && context.role === this.oldRoleName
            && Number.isInteger(index)
            && index === this.oldIndexCurrentDragged;
    }

    resolveSideDropIndex(itemIndex, side, insertionLimit) {
        if (!Number.isInteger(itemIndex) || side == null) {
            return null;
        }

        let after = side.side === SpaceOrientation.BOTTOM || side.side === SpaceOrientation.RIGHT;
        let before = side.side === SpaceOrientation.TOP || side.side === SpaceOrientation.LEFT;
        if (!after && !before) {
            return null;
        }

        let index = after ? itemIndex + 1 : itemIndex;
        return this.normalizeDropIndex(index, insertionLimit);
    }

    getDropzoneDirection(context) {
        return context != null
            && context.dropzoneSettings != null
            && typeof context.dropzoneSettings.getDirection === "function"
            ? context.dropzoneSettings.getDirection()
            : "vertical";
    }

    resolveAxisDropSide(context, side, rect, e) {
        if (side == null || rect == null || e == null) {
            return side;
        }

        let direction = this.getDropzoneDirection(context);
        if (direction === "horizontal") {
            if (side.side === SpaceOrientation.LEFT || side.side === SpaceOrientation.RIGHT) {
                return side;
            }
            let horizontal = SpaceOrientation.beginningOrEnd(e.clientX, rect.left, rect.width);
            return horizontal.beginning
                ? {side: SpaceOrientation.LEFT}
                : {side: SpaceOrientation.RIGHT};
        }

        if (side.side === SpaceOrientation.TOP || side.side === SpaceOrientation.BOTTOM) {
            return side;
        }
        let vertical = SpaceOrientation.beginningOrEnd(e.clientY, rect.top, rect.height);
        return vertical.beginning
            ? {side: SpaceOrientation.TOP}
            : {side: SpaceOrientation.BOTTOM};
    }

    resolvePointerSide(context, itemIndex, insertionLimit, rect, e) {
        let direction = this.getDropzoneDirection(context);

        let result;
        let side;
        let max;
        if (direction === "horizontal") {
            result = SpaceOrientation.beginningOrEnd(e.clientX, rect.left, rect.width);
            side = result.beginning
                ? {side: SpaceOrientation.LEFT}
                : {side: SpaceOrientation.RIGHT};
            max = (rect.width / 2) * context.threshold;
        } else {
            result = SpaceOrientation.beginningOrEnd(e.clientY, rect.top, rect.height);
            side = result.beginning
                ? {side: SpaceOrientation.TOP}
                : {side: SpaceOrientation.BOTTOM};
            max = (rect.height / 2) * context.threshold;
        }

        let targetIndex = this.resolveSideDropIndex(itemIndex, side, insertionLimit);
        let isBoundary = targetIndex === 0 || targetIndex === insertionLimit;
        if (result.distance < max && !isBoundary) {
            return null;
        }
        return side;
    }

    dragover(e) {
        if (!(this.manager.currentDragged instanceof Container)) {
            return;
        }
        let el = document.elementFromPoint(e.clientX, e.clientY);
        let context = this.manager.findContext(el);
        if (context) {
            let childs = this.manager.resolveDropzoneChildren(context);
            let insertionLimit = this.manager.resolveDropzoneInsertionLimit(context, childs);

            if (childs.length > 0) {
                let dropzoneItems = this.manager.resolveDropzoneItems(context, childs);
                let childrenElements = dropzoneItems.map((item) => item.element);
                let demoIndex = this.manager.resolveDropzoneGhostIndex(context, dropzoneItems.length);
                if (dropzoneItems.length < 1) {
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
                        context.addSelectorsActive(context);
                        context.dropzoneSettings.insertGhost(
                            this.manager.currentDragged,
                            this.manager.oldParentCurrentDragged,
                            this.manager.oldIndexCurrentDragged,
                            this.manager.oldRoleName,
                            context.component,
                            0,
                            context.role,
                            this.manager.createDropGhostPayload(context),
                            0
                        );
                        this.manager.demoFragmentIndex = 0;
                    }
                    return;
                }

                for (let i = 0; i < dropzoneItems.length; i++) {
                    let childElement = dropzoneItems[i].element;

                    if (this.manager.containsElementPoint(childElement, e.clientX, e.clientY)) {
                        let rect = childElement.getBoundingClientRect();
                        let childIdx = i;

                        let side = this.manager.resolvePointerSide(
                            context,
                            childIdx,
                            insertionLimit,
                            rect,
                            e
                        );

                        if (side === null) {
                            let currentIndex = this.manager.resolveDropIndex(
                                context,
                                this.manager.demoFragmentIndex,
                                childs
                            );
                            if (typeof this.manager.demoFragmentIndex !== "undefined" &&
                                currentIndex !== null &&
                                (context.dropCondition(
                                    this.manager.currentDragged,
                                    this.manager.oldParentCurrentDragged,
                                    this.manager.oldIndexCurrentDragged,
                                    this.manager.oldRoleName,
                                    context.component,
                                    currentIndex,
                                    context.role
                                ) || this.manager.isOriginalDropPosition(context, currentIndex))
                            ) {
                                e.preventDefault();
                            }
                            return;
                        }
                        let checkIdx = this.manager.resolveSideDropIndex(
                            childIdx,
                            side,
                            insertionLimit
                        );
                        if (checkIdx === null) {
                            return;
                        }
                        if (
                            context.dropCondition(
                                this.manager.currentDragged,
                                this.manager.oldParentCurrentDragged,
                                this.manager.oldIndexCurrentDragged,
                                this.manager.oldRoleName,
                                context.component,
                                checkIdx,
                                context.role
                            ) || this.manager.isOriginalDropPosition(context, checkIdx)
                        ) {
                            e.preventDefault();
                            context.addSelectorsActive(context);
                            context.dropzoneSettings.insertGhost(
                                this.manager.currentDragged,
                                this.manager.oldParentCurrentDragged,
                                this.manager.oldIndexCurrentDragged,
                                this.manager.oldRoleName,
                                context.component,
                                checkIdx,
                                context.role,
                                this.manager.createDropGhostPayload(context),
                                checkIdx
                            );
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
                if (side == null) {
                    return;
                }

                let idx = Array.from(childrenElements).indexOf(side.element);
                let rect = side.element.getBoundingClientRect();
                side = this.manager.resolveAxisDropSide(context, side, rect, e);
                let checkIdx = this.manager.resolveSideDropIndex(idx, side, insertionLimit);
                if (checkIdx === null) {
                    return;
                }
                if (
                    context.dropCondition(
                        this.manager.currentDragged,
                        this.manager.oldParentCurrentDragged,
                        this.manager.oldIndexCurrentDragged,
                        this.manager.oldRoleName,
                        context.component,
                        checkIdx,
                        context.role
                ) || this.manager.isOriginalDropPosition(context, checkIdx)
            ) {
                    e.preventDefault();
                    if (checkIdx !== demoIndex) {
                        context.addSelectorsActive(context);
                        context.dropzoneSettings.insertGhost(
                            this.manager.currentDragged,
                            this.manager.oldParentCurrentDragged,
                            this.manager.oldIndexCurrentDragged,
                            this.manager.oldRoleName,
                            context.component,
                            checkIdx,
                            context.role,
                            this.manager.createDropGhostPayload(context),
                            checkIdx
                        );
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
                        context.dropzoneSettings.insertGhost(
                            this.manager.currentDragged,
                            this.manager.oldParentCurrentDragged,
                            this.manager.oldIndexCurrentDragged,
                            this.manager.oldRoleName,
                            context.component,
                            0,
                            context.role,
                            this.manager.createDropGhostPayload(context),
                            0
                        );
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
            if (this.demoFragment != null && this.demoFragment.parentElement !== null) {
                this.demoFragment.parentElement.removeChild(this.demoFragment);
            }
            context.removeSelectorsActive(context);
            delete this.demoFragmentIndex;
        }
    }

    drop(e) {
        if (
            !(this.manager.currentDragged instanceof Container) ||
            this.manager.demoFragmentIndex < 0 ||
            typeof this.manager.demoFragmentIndex === "undefined"
        ) {
            return;
        }
        let el = document.elementFromPoint(e.clientX, e.clientY);
        let context = this.manager.findContext(el);
        if (context) {
            let dropIndex = this.manager.resolveDropIndex(context, this.manager.demoFragmentIndex);
            if (dropIndex === null) {
                return;
            }
            if (this.manager.demoFragment.parentElement) {
                this.manager.demoFragment.parentElement.removeChild(this.manager.demoFragment);
            }

            if (
                context.dropCondition(
                    this.manager.currentDragged,
                    this.manager.oldParentCurrentDragged,
                    this.manager.oldIndexCurrentDragged,
                    this.manager.oldRoleName,
                    context.component,
                    dropIndex,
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
                    dropIndex,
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
        this.manager.demoGhost = this.manager.normalizeGhost(this.createDemoFragment(this.component));
        this.manager.prepareGhost(this.manager.demoGhost);
        this.manager.demoFragment = this.manager.resolveGhostElement(this.manager.demoGhost);
        if (!isDomElement(this.manager.demoFragment)) {
            e.preventDefault();
            delete this.manager.currentDragged;
            delete this.manager.demoGhost;
            delete this.manager.demoFragment;
            return;
        }

        this.addActiveDraggableSelectors(draggable, this.component);
        this.addDemoDraggableSelectors(draggable, this.manager.demoFragment);

        this.manager.aborted = true;

        setTimeout(function () {
            this.manager.oldParentCurrentDragged = this.manager.currentDragged.getParent();

            let roleName = this.manager.oldParentCurrentDragged.getChildRoleName(this.component);
            this.manager.oldRoleName = roleName;
            this.manager.oldIndexCurrentDragged = this.manager.oldParentCurrentDragged.getChildIndexInRole(this.component, roleName);
            let roleElement = this.manager.oldParentCurrentDragged.getRoleTarget(roleName);
            let roleGhostElement = this.manager.resolveGhostElement(this.manager.demoGhost, roleName);
            if (isDomElement(roleGhostElement)) {
                this.manager.demoFragment = roleGhostElement;
            }
            this.manager.currentDragged.unmountFromDom();
            this.manager.oldParentCurrentDragged.ui.insertElement(
                roleElement, this.manager.demoFragment, this.manager.oldIndexCurrentDragged);
        }.bind(this), 0);
    }

    dragend(e) {
        if (this.component !== this.manager.currentDragged) {
            delete this.manager.handleUuid;
            delete this.manager.demoFragment;
            delete this.manager.demoGhost;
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
        delete this.manager.demoGhost;

        if (this.manager.aborted) {
            this.manager.currentDragged.mountToDom(this.manager.oldRoleName, this.manager.oldIndexCurrentDragged);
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
        if (isDomElement(demoFragment)) {
            demoFragment.style.opacity = 0.4;
        }
    }

    userAddDemoDraggableSelectors(draggable, demoFragment) {
        demoFragment.classList.add(draggable.selectors.demo);
    }

    emptyRemoveActiveDraggableSelectors(draggable, component) {
    }

    userRemoveActiveDraggableSelectors(draggable, component) {
        component.getHtml().get().classList.remove(draggable.selectors.active);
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
        let element = component.getHtml().get().cloneNode(true);
        return {
            default: element,
            draggable: element
        };
    }

}
