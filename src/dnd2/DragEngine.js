import SpaceOrientation from "./geometry/SpaceOrientation.js";
import DnDContext from "./DnDContext.js";
import DraggableProgram from "./DraggableProgram";
import {completeNativeFilesPayload, createNativeFilesPayload} from "./DnDPayload.js";
import {DomElement} from "../utils/DOMUtils";
import Container from "../components/Container.js";

var engine = null;
const DND_RUNTIME = Symbol("platform-dnd-runtime");
const DND_FRAME_RUNTIME = Symbol("platform-dnd-frame-runtime");

function isDomElement(value) {
    return typeof Element !== "undefined" && value instanceof Element;
}

function getChildComponents(component) {
    return component != null && typeof component.getChildComponents === "function"
        ? component.getChildComponents()
        : [];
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

    setPlatformDragDocumentState(component) {
        let name = component != null && typeof component.getName === "function"
            ? component.getName()
            : null;
        if (typeof document === "undefined" || document.documentElement == null) {
            return false;
        }
        if (typeof name !== "string" || name.length < 1) {
            return false;
        }

        document.documentElement.setAttribute("data-ym-dnd-current-draggable", name);
        return true;
    }

    clearPlatformDragDocumentState() {
        if (typeof document === "undefined" || document.documentElement == null) {
            return false;
        }
        document.documentElement.removeAttribute("data-ym-dnd-current-draggable");
        return true;
    }

    resolveNativePayload(dataTransfer = null) {
        return createNativeFilesPayload(dataTransfer);
    }

    completeNativePayload(payload = null) {
        return completeNativeFilesPayload(payload);
    }

    hasDndDraggableMarker(element) {
        return element != null
            && element.dataset != null
            && element.dataset.hasOwnProperty('dndDraggable');
    }

    hasDndDropzoneMarkers(element) {
        return isDomElement(element)
            && element.querySelector('[data-dnd-dropzone]') != null;
    }

    hasDndMarkers(element) {
        return this.hasDndDraggableMarker(element) || this.hasDndDropzoneMarkers(element);
    }

    resolveDraggableFormat(draggableProgram) {
        let name = draggableProgram != null && typeof draggableProgram.getName === "function"
            ? draggableProgram.getName()
            : null;
        if (typeof name !== "string" || name.trim().length < 1) {
            throw new Error("DraggableProgram.getName() must return a non-empty string.");
        }
        return name.trim();
    }

    resolveComponentRootElement(component) {
        let fragment = component.getHtml();
        if (fragment instanceof DomElement) {
            fragment = fragment.get();
        }
        return isDomElement(fragment) ? fragment : null;
    }

    isInsideElement(boundary, element) {
        return isDomElement(boundary)
            && isDomElement(element)
            && (boundary === element || boundary.contains(element));
    }

    findClosestNoDragElement(element, boundary) {
        if (!isDomElement(element) || !isDomElement(boundary)) {
            return null;
        }

        let node = element;
        while (isDomElement(node)) {
            if (node.hasAttribute("data-dnd-no-drag")) {
                return node;
            }
            if (node === boundary) {
                break;
            }
            node = node.parentElement;
        }
        return null;
    }

    isNoDragEventTarget(event, component) {
        let root = component != null && isDomElement(component.draggableElement)
            ? component.draggableElement
            : this.resolveComponentRootElement(component);
        let target = event != null && isDomElement(event.target)
            ? event.target
            : null;
        if (!this.isInsideElement(root, target)) {
            return false;
        }

        if (this.isInsideAnyDraghandleElement(component, target)) {
            return false;
        }

        return this.findClosestNoDragElement(target, root) != null;
    }

    isNoDragStartBlocked(event, component) {
        return this.noDragComponent === component || this.isNoDragEventTarget(event, component);
    }

    getDraghandleElements(component = null) {
        if (component != null && Array.isArray(component.draghandleElements)) {
            return component.draghandleElements.filter((element) => isDomElement(element));
        }
        return component != null && isDomElement(component.draghandleElement)
            ? [component.draghandleElement]
            : [];
    }

    hasDraghandleElements(component = null) {
        return this.getDraghandleElements(component).length > 0;
    }

    findOwnDraghandleElement(component = null, target = null) {
        if (!isDomElement(target)) {
            return null;
        }

        let handles = this.getDraghandleElements(component);
        for (let i = 0; i < handles.length; i++) {
            if (this.isInsideElement(handles[i], target)) {
                return handles[i];
            }
        }
        return null;
    }

    isInsideAnyDraghandleElement(component = null, target = null) {
        return this.findOwnDraghandleElement(component, target) != null;
    }

    isDragStartFromHandle(event, component = null) {
        if (!this.hasDraghandleElements(component)) {
            return true;
        }
        if (this.dragHandleComponent === component) {
            return true;
        }
        let target = event != null && isDomElement(event.target)
            ? event.target
            : null;
        return this.findOwnDraghandleElement(component, target) != null;
    }

    getOrCreateComponentRuntime(component) {
        if (component[DND_RUNTIME] == null) {
            component[DND_RUNTIME] = {
                draggableListeners: [],
                draghandleListeners: [],
                dropzoneElements: [],
                rootElement: null
            };
        }
        return component[DND_RUNTIME];
    }

    removeComponentDropzoneContexts(component) {
        let entries = Array.from(this.contexts.entries());
        for (let i = 0; i < entries.length; i++) {
            let [element, context] = entries[i];
            if (context != null && context.component === component) {
                this.contexts.delete(element);
            }
        }
    }

    unregister(component) {
        if (component == null) {
            return false;
        }

        let runtime = component[DND_RUNTIME];
        if (runtime != null) {
            let rootElement = runtime.rootElement;
            if (isDomElement(rootElement)) {
                for (let i = 0; i < runtime.draggableListeners.length; i++) {
                    let item = runtime.draggableListeners[i];
                    rootElement.removeEventListener(item.type, item.listener, item.options);
                }
            }

            for (let i = 0; i < runtime.draghandleListeners.length; i++) {
                let item = runtime.draghandleListeners[i];
                if (isDomElement(item.element)) {
                    item.element.removeEventListener(item.type, item.listener);
                }
            }

            for (let i = 0; i < runtime.dropzoneElements.length; i++) {
                this.contexts.delete(runtime.dropzoneElements[i]);
            }
        }

        this.removeComponentDropzoneContexts(component);
        delete component[DND_RUNTIME];
        delete component.draghandleElement;
        delete component.draghandleElements;
        delete component.draggableElement;
        delete component.draggableFormat;
        delete component.draggableFormats;
        return true;
    }

    getOrCreateFrameRuntime(topAncestor) {
        if (topAncestor[DND_FRAME_RUNTIME] == null) {
            topAncestor[DND_FRAME_RUNTIME] = {
                rootElement: null,
                listeners: []
            };
        }
        return topAncestor[DND_FRAME_RUNTIME];
    }

    unregisterFrame(topAncestor) {
        if (topAncestor == null) {
            return false;
        }

        let runtime = topAncestor[DND_FRAME_RUNTIME];
        if (runtime != null && isDomElement(runtime.rootElement)) {
            for (let i = 0; i < runtime.listeners.length; i++) {
                let item = runtime.listeners[i];
                runtime.rootElement.removeEventListener(item.type, item.listener);
            }
        }

        delete topAncestor[DND_FRAME_RUNTIME];
        return true;
    }

    installDraggable(component, fragment) {
        if (!this.hasDndDraggableMarker(fragment)) {
            return false;
        }

        let draggableProgram = component.getDraggableProgram();
        if (!(draggableProgram instanceof DraggableProgram)) {
            return false;
        }

        let draggableFormat = this.resolveDraggableFormat(draggableProgram);
        let draggableFormats = this.resolveDraggableDataTransferFormats(draggableProgram, component, draggableFormat);
        let handles = this.resolveDraghandleElements(component, fragment);
        fragment.setAttribute("draggable", true);

        let addActiveDraggableSelectors = this.emptyAddActiveDraggableSelectors;
        let removeActiveDraggableSelectors = this.emptyRemoveActiveDraggableSelectors;
        let addDemoDraggableSelectors = this.defaultAddDemoDraggableSelectors;
        let dragEnd = this.userDragEnd;
        let draggableCondition = draggableProgram.dragCondition.bind(draggableProgram);
        let usesPlatformGhost = draggableProgram.usesPlatformGhost.bind(draggableProgram);
        let convertFormat = draggableProgram.convertFormat.bind(draggableProgram);
        let dragImage = draggableProgram.dragImage.bind(draggableProgram);
        let createDemoFragment = draggableProgram.createGhost.bind(draggableProgram);

        let dragstartListener = {
            handleEvent: this.dragstart,
            component: component,
            addActiveDraggableSelectors: addActiveDraggableSelectors,
            addDemoDraggableSelectors: addDemoDraggableSelectors,
            draggableCondition: draggableCondition,
            usesPlatformGhost: usesPlatformGhost,
            convertFormat: convertFormat,
            writeDataTransferFormats: this.writeDataTransferFormats,
            dragImage: dragImage,
            createDemoFragment: createDemoFragment,
            manager: this
        };

        let dragendListener = {
            handleEvent: this.dragend,
            component: component,
            userDragEnd: dragEnd,
            removeActiveDraggableSelectors: removeActiveDraggableSelectors,
            manager: this
        };
        let rootMousedownListener = {
            handleEvent: this.rootMousedown,
            component: component,
            manager: this
        };
        let rootMouseupListener = {
            handleEvent: this.rootMouseup,
            component: component,
            manager: this
        };
        let rootMouseEventOptions = true;

        fragment.addEventListener('dragstart', dragstartListener);
        fragment.addEventListener('dragend', dragendListener);
        fragment.addEventListener('mousedown', rootMousedownListener, rootMouseEventOptions);
        fragment.addEventListener('mouseup', rootMouseupListener, rootMouseEventOptions);

        let runtime = this.getOrCreateComponentRuntime(component);
        runtime.rootElement = fragment;
        runtime.draggableListeners.push(
            {type: 'dragstart', listener: dragstartListener},
            {type: 'dragend', listener: dragendListener},
            {type: 'mousedown', listener: rootMousedownListener, options: rootMouseEventOptions},
            {type: 'mouseup', listener: rootMouseupListener, options: rootMouseEventOptions}
        );

        if (handles.length > 0) {
            for (let i = 0; i < handles.length; i++) {
                let handle = handles[i];
                let mousedownListener = {
                    handleEvent: this.mousedown,
                    component: component,
                    handleElement: handle,
                    manager: this
                };
                let mouseupListener = {
                    handleEvent: this.mouseup,
                    component: component,
                    handleElement: handle,
                    manager: this
                };
                handle.addEventListener('mousedown', mousedownListener);
                handle.addEventListener('mouseup', mouseupListener);
                runtime.draghandleListeners.push(
                    {element: handle, type: 'mousedown', listener: mousedownListener},
                    {element: handle, type: 'mouseup', listener: mouseupListener}
                );
            }
            component.draghandleElement = handles[0];
            component.draghandleElements = handles;
        }

        component.draggableFormat = draggableFormat;
        component.draggableFormats = draggableFormats;
        component.draggableElement = fragment;
        return true;
    }

    resolveDraghandleElements(component, root) {
        if (!isDomElement(root)) {
            return [];
        }

        let candidates = root.matches('[data-dnd-draghandle]')
            ? [root]
            : [];
        candidates = candidates.concat(Array.from(root.querySelectorAll('[data-dnd-draghandle]')));

        let result = [];
        for (let i = 0; i < candidates.length; i++) {
            let handle = candidates[i];
            if (this.isInsideChildComponent(component, handle)) {
                continue;
            }
            if (result.indexOf(handle) === -1) {
                result.push(handle);
            }
        }
        return result;
    }

    resolveDraggableDataTransferFormats(draggableProgram, component, fallbackFormat) {
        let source = typeof draggableProgram.getDataTransferFormats === "function"
            ? draggableProgram.getDataTransferFormats(component)
            : null;
        let formats = Array.isArray(source) ? source : [];
        let result = [];

        for (let i = 0; i < formats.length; i++) {
            let format = typeof formats[i] === "string" ? formats[i].trim() : "";
            if (format.length > 0 && result.indexOf(format) === -1) {
                result.push(format);
            }
        }

        if (result.indexOf(fallbackFormat) === -1) {
            result.unshift(fallbackFormat);
        }

        return result;
    }

    resolveDropzoneRole(dropzone) {
        if (dropzone.dataset.hasOwnProperty('dndRole')) {
            return typeof dropzone.dataset['dndRole'] === "string" && dropzone.dataset['dndRole'].length > 0
                ? dropzone.dataset['dndRole']
                : null;
        }
        if (dropzone.dataset.hasOwnProperty('ymRole')) {
            return typeof dropzone.dataset['ymRole'] === "string" && dropzone.dataset['ymRole'].length > 0
                ? dropzone.dataset['ymRole']
                : null;
        }
        return null;
    }

    resolveDropzoneProgramName(dropzone) {
        let name = dropzone.dataset['dndDropzone'];
        if (typeof name !== "string" || name.trim().length < 1) {
            throw new Error("data-dnd-dropzone must contain a non-empty program name.");
        }
        return name.trim();
    }

    resolveDropzoneAcceptable(dropZoneProgram) {
        let acceptableComponentNames = dropZoneProgram.getAcceptable();
        if (!Array.isArray(acceptableComponentNames) || acceptableComponentNames.length < 1) {
            throw new Error('An unexpected value is acceptable. An array of component names is expected.');
        }
        return acceptableComponentNames;
    }

    resolveDropzoneDirection(dropZoneProgram) {
        let dropZoneProgramDirection = dropZoneProgram.getDirection();
        if (dropZoneProgramDirection === 'vertical') {
            return {
                direction: this.verticalDirection.bind(this),
                getIndex: this.getIndexWithVerticalDirection.bind(this)
            };
        }
        if (dropZoneProgramDirection === 'horizontal') {
            return {
                direction: this.horizontalDirection.bind(this),
                getIndex: this.getIndexWithHorizontalDirection.bind(this)
            };
        }
        throw new Error('Incorrect direction setting. "vertical" or "horizontal" is expected.');
    }

    normalizeDropzoneThreshold(dropZoneProgram) {
        let customThreshold = Math.abs(dropZoneProgram.getThreshold());
        if (isNaN(customThreshold)) {
            customThreshold = 0
        }
        if (customThreshold > 1) {
            customThreshold = 1;
        }
        return customThreshold;
    }

    createDropzoneContext(component, dropzone) {
        let role = this.resolveDropzoneRole(dropzone);
        if (role == null) {
            return null;
        }

        if (typeof component.getDropZoneProgram !== "function") {
            return null;
        }

        let dropzoneName = this.resolveDropzoneProgramName(dropzone);
        let dropZoneProgram = component.getDropZoneProgram(dropzoneName);
        if (dropZoneProgram == null) {
            return null;
        }

        let acceptableComponentNames = this.resolveDropzoneAcceptable(dropZoneProgram);
        let direction = this.resolveDropzoneDirection(dropZoneProgram);
        let threshold = this.normalizeDropzoneThreshold(dropZoneProgram);
        let addSelectorsActive = this.addEmptySelectorsActive;
        let removeSelectorsActive = this.removeEmptySelectorsActive;

        return new DnDContext(component, role, this, dropZoneProgram,
            acceptableComponentNames, dropzone, direction.direction, threshold, direction.getIndex,
            dropZoneProgram.dropCondition.bind(dropZoneProgram), addSelectorsActive,
            removeSelectorsActive, dropZoneProgram.drop.bind(dropZoneProgram));
    }

    isInsideChildComponent(component, element) {
        if (component == null || !isDomElement(element)) {
            return false;
        }

        let children = getChildComponents(component);

        for (let i = 0; i < children.length; i++) {
            let childElement = this.resolveComponentElement(children[i]);
            if (isDomElement(childElement)
                && (childElement === element || childElement.contains(element))) {
                return true;
            }
        }
        return false;
    }

    installDropzones(component, fragment) {
        let dropzones = fragment.querySelectorAll(`[data-dnd-dropzone]`);
        let installed = false;

        for (let key = 0; key < dropzones.length; key++) {
            let dropzone = dropzones[key];
            if (this.isInsideChildComponent(component, dropzone)) {
                continue;
            }
            let context = this.createDropzoneContext(component, dropzone);
            if (context != null) {
                this.contexts.set(dropzone, context);
                this.getOrCreateComponentRuntime(component).dropzoneElements.push(dropzone);
                installed = true;
            }
        }
        return installed;
    }

    detectAndInstall(component) {
        this.unregister(component);
        let fragment = this.resolveComponentRootElement(component);
        if (fragment == null) {
            return false;
        }

        if (!this.hasDndMarkers(fragment)) {
            return false;
        }

        let draggableInstalled = this.installDraggable(component, fragment);
        let dropzonesInstalled = this.installDropzones(component, fragment);
        return draggableInstalled || dropzonesInstalled;
    }

    resolveFrameRootElement(topAncestor) {
        let fragment = topAncestor != null ? topAncestor.html : null;
        if (fragment == null && topAncestor != null && typeof topAncestor.getHtml === "function") {
            fragment = topAncestor.getHtml();
        }
        if (fragment instanceof DomElement) {
            fragment = fragment.get();
        }
        return isDomElement(fragment) ? fragment : null;
    }

    executeAfterCreatingAll(topAncestor) {
        this.unregisterFrame(topAncestor);
        let fragment = this.resolveFrameRootElement(topAncestor);
        if (fragment == null) {
            return false;
        }

        let dragoverListener = {
            handleEvent: this.dragover,
            contexts: this.contexts,
            manager: this
        };

        let dropListener = {
            handleEvent: this.drop,
            contexts: this.contexts,
            manager: this
        };

        let dragleaveListener = {
            handleEvent: this.dragleave,
            contexts: this.contexts,
            element: fragment,
            manager: this
        };

        let dragenterListener = {
            handleEvent: this.dragenter,
            contexts: this.contexts,
            manager: this
        };

        fragment.addEventListener('dragover', dragoverListener);
        fragment.addEventListener('drop', dropListener);
        fragment.addEventListener('dragleave', dragleaveListener);
        fragment.addEventListener('dragenter', dragenterListener);

        let runtime = this.getOrCreateFrameRuntime(topAncestor);
        runtime.rootElement = fragment;
        runtime.listeners.push(
            {type: 'dragover', listener: dragoverListener},
            {type: 'drop', listener: dropListener},
            {type: 'dragleave', listener: dragleaveListener},
            {type: 'dragenter', listener: dragenterListener}
        );
        return true;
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
        if (this.manager.currentNativePayload != null) {
            this.manager.contextNativeDragleave(
                this.manager.currentContext,
                this.manager.currentNativePayload,
                e
            );
            return;
        }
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
        let payload = this.manager.currentDragged instanceof Container
            ? null
            : this.manager.resolveNativePayload(e.dataTransfer);
        let context = this.manager.resolveEventContext(e, payload);
        if (this.manager.currentContext && this.manager.currentContext !== context) {
            if (payload != null) {
                this.manager.removeNativePayloadFeedback(this.manager.currentContext, payload, e);
            } else {
                this.manager.contextDragleave(this.manager.currentContext, e);
            }
        }
        if (context) {
            this.manager.currentContext = context;
        }

    }

    findContext(element, payload = null) {
        let node = element;
        while (node) {
            if (node.dataset != null && node.dataset.hasOwnProperty('dndDropzone')) {
                let context = this.contexts.get(node);
                if (context && context.isAvailable(payload)) {
                    return context;
                }
                node = node.parentElement;
            } else {
                node = node.parentElement;
            }
        }
        return null;
    }

    resolveEventContext(event, payload = null) {
        let pointElement = document.elementFromPoint(event.clientX, event.clientY);
        return this.findContext(pointElement, payload) || this.findContext(event.target, payload);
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

    resolveGhostElements(ghost) {
        let elements = [];
        let addElement = function (element) {
            if (isDomElement(element) && elements.indexOf(element) === -1) {
                elements.push(element);
            }
        };

        if (isDomElement(ghost)) {
            addElement(ghost);
            return elements;
        }

        if (ghost != null && typeof ghost === "object") {
            let keys = Object.keys(ghost);
            for (let i = 0; i < keys.length; i++) {
                addElement(ghost[keys[i]]);
            }
        }

        return elements;
    }

    resolveCurrentGhostElements() {
        let elements = this.resolveGhostElements(this.demoGhost);
        let fragmentElements = this.resolveGhostElements(this.demoFragment);
        for (let i = 0; i < fragmentElements.length; i++) {
            if (elements.indexOf(fragmentElements[i]) === -1) {
                elements.push(fragmentElements[i]);
            }
        }
        return elements;
    }

    hasMountedDropGhost() {
        let elements = this.resolveCurrentGhostElements();
        for (let i = 0; i < elements.length; i++) {
            if (elements[i].parentElement != null) {
                return true;
            }
        }
        return false;
    }

    initializePlatformDragPosition(component) {
        if (!(component instanceof Container)) {
            return false;
        }

        let parent = typeof component.getParent === "function"
            ? component.getParent()
            : null;
        if (parent == null || typeof parent.getChildIndexInRole !== "function") {
            return false;
        }

        let roleName = typeof component.getRole === "function"
            ? component.getRole()
            : null;
        let index = parent.getChildIndexInRole(component, roleName);
        if (!Number.isInteger(index) || index < 0) {
            return false;
        }

        this.oldParentCurrentDragged = parent;
        this.oldRoleName = roleName;
        this.oldIndexCurrentDragged = index;
        return true;
    }

    mountInitialPlatformGhost() {
        if (!(this.currentDragged instanceof Container)
            || this.oldParentCurrentDragged == null
            || typeof this.oldParentCurrentDragged.getRoleTarget !== "function"
            || this.oldParentCurrentDragged.ui == null
            || typeof this.oldParentCurrentDragged.ui.insertElement !== "function") {
            return false;
        }

        let roleElement = this.oldParentCurrentDragged.getRoleTarget(this.oldRoleName);
        let roleGhostElement = this.resolveGhostElement(this.demoGhost, this.oldRoleName);
        if (isDomElement(roleGhostElement)) {
            this.demoFragment = roleGhostElement;
        }
        this.currentDragged.unmountFromDom();
        if (this.hasMountedDropGhost()) {
            return true;
        }
        this.oldParentCurrentDragged.ui.insertElement(
            roleElement,
            this.demoFragment,
            this.oldIndexCurrentDragged
        );
        return true;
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
        let elements = this.resolveGhostElements(ghost);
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
        let cursor;
        let beginning;
        let distance;
        let beforeSide;
        let afterSide;
        if (direction === "horizontal") {
            cursor = e.clientX;
            beginning = rect.left;
            distance = rect.width;
            beforeSide = SpaceOrientation.LEFT;
            afterSide = SpaceOrientation.RIGHT;
        } else {
            cursor = e.clientY;
            beginning = rect.top;
            distance = rect.height;
            beforeSide = SpaceOrientation.TOP;
            afterSide = SpaceOrientation.BOTTOM;
        }

        if (!Number.isFinite(distance) || distance <= 0) {
            return null;
        }

        let offset = cursor - beginning;
        if (offset < 0) {
            offset = 0;
        } else if (offset > distance) {
            offset = distance;
        }

        let threshold = Number.isFinite(context.threshold) ? context.threshold : 0;
        if (threshold < 0) {
            threshold = 0;
        } else if (threshold > 1) {
            threshold = 1;
        }
        let thresholdDistance = distance * threshold;
        let demoIndex = this.resolveDropzoneGhostIndex(context, insertionLimit);

        if (demoIndex === -1) {
            return offset < distance / 2
                ? {side: beforeSide}
                : {side: afterSide};
        }

        if (demoIndex <= itemIndex) {
            return offset > thresholdDistance
                ? {side: afterSide}
                : {side: beforeSide};
        }

        return distance - offset > thresholdDistance
            ? {side: beforeSide}
            : {side: afterSide};
    }

    callDropCondition(context, index, event = null) {
        let args = [
            this.currentDragged,
            this.oldParentCurrentDragged,
            this.oldIndexCurrentDragged,
            this.oldRoleName,
            context.component,
            index,
            context.role
        ];
        if (context.dropzoneSettings != null
            && typeof context.dropzoneSettings.dropCondition === "function"
            && context.dropzoneSettings.dropCondition.length > 7) {
            args.push(context, event);
        }
        return context.dropCondition.apply(null, args);
    }

    canPreviewDrop(context, index, {allowOriginalPosition = true, event = null} = {}) {
        let dropAllowed = this.callDropCondition(context, index, event);
        let originalPosition = allowOriginalPosition && this.isOriginalDropPosition(context, index);
        return dropAllowed || originalPosition;
    }

    prepareDrop(context, index, event = null) {
        let dropzoneSettings = context != null ? context.dropzoneSettings : null;
        if (dropzoneSettings == null || typeof dropzoneSettings.prepareDrop !== "function") {
            return false;
        }
        let args = [
            this.currentDragged,
            this.oldParentCurrentDragged,
            this.oldIndexCurrentDragged,
            this.oldRoleName,
            context.component,
            index,
            context.role,
            this.createDropGhostPayload(context)
        ];
        if (dropzoneSettings.prepareDrop.length > 8) {
            args.push(context, event);
        }
        return dropzoneSettings.prepareDrop.apply(dropzoneSettings, args);
    }

    insertDropGhost(context, index, targetIndexHtml = index, event = null) {
        this.removeDropProhibitedFeedback(null, event);
        this.currentContext = context;
        this.demoFragmentContext = context;
        context.addSelectorsActive(context);
        let args = [
            this.currentDragged,
            this.oldParentCurrentDragged,
            this.oldIndexCurrentDragged,
            this.oldRoleName,
            context.component,
            index,
            context.role,
            this.createDropGhostPayload(context),
            targetIndexHtml
        ];
        if (context.dropzoneSettings.insertGhost.length > 9) {
            args.push(context, event);
        }
        context.dropzoneSettings.insertGhost.apply(context.dropzoneSettings, args);
        this.demoFragmentIndex = index;
    }

    setRejectedDropEffect(event) {
        if (event == null) {
            return;
        }
        event.preventDefault();
        if (event.dataTransfer != null) {
            event.dataTransfer.dropEffect = "none";
        }
    }

    insertDropProhibitedFeedback(context, index, targetIndexHtml = index, event = null) {
        if (context == null
            || context.dropzoneSettings == null
            || typeof context.dropzoneSettings.insertProhibitedFeedback !== "function") {
            return false;
        }

        if (this.demoFragmentContext != null) {
            let previewContext = this.demoFragmentContext;
            this.removeDropGhost();
            previewContext.removeSelectorsActive(previewContext);
            delete this.demoFragmentIndex;
            delete this.demoFragmentContext;
        }

        if (this.prohibitedFeedbackContext != null
            && (this.prohibitedFeedbackContext !== context
                || this.prohibitedFeedbackIndex !== index
                || this.prohibitedFeedbackTargetIndexHtml !== targetIndexHtml)) {
            this.removeDropProhibitedFeedback(this.prohibitedFeedbackContext, event);
        }

        this.currentContext = context;
        this.prohibitedFeedbackContext = context;
        this.prohibitedFeedbackIndex = index;
        this.prohibitedFeedbackTargetIndexHtml = targetIndexHtml;

        context.dropzoneSettings.insertProhibitedFeedback(
            this.currentDragged,
            this.oldParentCurrentDragged,
            this.oldIndexCurrentDragged,
            this.oldRoleName,
            context.component,
            index,
            context.role,
            this.createDropGhostPayload(context),
            targetIndexHtml,
            context,
            event
        );
        return true;
    }

    removeDropProhibitedFeedback(context = null, event = null) {
        let feedbackContext = context || this.prohibitedFeedbackContext;
        if (feedbackContext == null
            || feedbackContext.dropzoneSettings == null
            || typeof feedbackContext.dropzoneSettings.removeProhibitedFeedback !== "function") {
            return false;
        }

        let index = feedbackContext === this.prohibitedFeedbackContext
            ? this.prohibitedFeedbackIndex
            : null;
        let targetIndexHtml = feedbackContext === this.prohibitedFeedbackContext
            ? this.prohibitedFeedbackTargetIndexHtml
            : index;

        feedbackContext.dropzoneSettings.removeProhibitedFeedback(
            this.currentDragged,
            this.oldParentCurrentDragged,
            this.oldIndexCurrentDragged,
            this.oldRoleName,
            feedbackContext.component,
            index,
            feedbackContext.role,
            this.createDropGhostPayload(feedbackContext),
            targetIndexHtml,
            feedbackContext,
            event
        );

        if (feedbackContext === this.prohibitedFeedbackContext) {
            delete this.prohibitedFeedbackContext;
            delete this.prohibitedFeedbackIndex;
            delete this.prohibitedFeedbackTargetIndexHtml;
        }
        return true;
    }

    previewDropAtIndex(context, index, targetIndexHtml, e, {
        allowOriginalPosition = true,
        skipIndex = null
    } = {}) {
        if (!this.canPreviewDrop(context, index, {allowOriginalPosition, event: e})) {
            this.setRejectedDropEffect(e);
            this.insertDropProhibitedFeedback(context, index, targetIndexHtml, e);
            return false;
        }

        this.removeDropProhibitedFeedback(null, e);
        e.preventDefault();
        if (index !== skipIndex) {
            this.insertDropGhost(context, index, targetIndexHtml, e);
        }
        return true;
    }

    preventDefaultForCurrentPreview(context, index, e) {
        if (typeof this.demoFragmentIndex === "undefined" || index === null) {
            return false;
        }
        if (!this.canPreviewDrop(context, index, {event: e})) {
            this.setRejectedDropEffect(e);
            this.insertDropProhibitedFeedback(context, index, index, e);
            return false;
        }

        this.removeDropProhibitedFeedback(null, e);
        e.preventDefault();
        return true;
    }

    preventDefaultForMountedPreview(e) {
        if (
            this.demoFragment &&
            this.demoFragment.parentElement !== null &&
            this.demoFragmentIndex > 0
        ) {
            e.preventDefault();
            return true;
        }
        return false;
    }

    previewEmptyDropzone(context, e) {
        if (!this.canPreviewDrop(context, 0, {allowOriginalPosition: false, event: e})) {
            if (this.demoFragmentContext === context) {
                this.removeDropGhost();
                context.removeSelectorsActive(context);
                delete this.demoFragmentIndex;
                delete this.demoFragmentContext;
            }
            this.setRejectedDropEffect(e);
            this.insertDropProhibitedFeedback(context, 0, 0, e);
            return false;
        }

        this.removeDropProhibitedFeedback(null, e);
        e.preventDefault();
        let childrenElements = context.dropzoneElement.children;
        let demoIndex = Array.from(childrenElements).indexOf(this.demoFragment);
        if (demoIndex === -1) {
            this.insertDropGhost(context, 0, 0, e);
        }
        return true;
    }

    removeDropGhost() {
        let context = this.demoFragmentContext || this.currentContext;
        if (context != null
            && context.dropzoneSettings != null
            && typeof context.dropzoneSettings.removeGhostFeedback === "function") {
            context.dropzoneSettings.removeGhostFeedback(
                this.currentDragged,
                this.oldParentCurrentDragged,
                this.oldIndexCurrentDragged,
                this.oldRoleName,
                context.component,
                this.demoFragmentIndex,
                context.role,
                this.createDropGhostPayload(context),
                context
            );
        }
        let elements = this.resolveCurrentGhostElements();
        let removed = false;
        for (let i = 0; i < elements.length; i++) {
            let element = elements[i];
            if (element.parentElement != null) {
                element.parentElement.removeChild(element);
                removed = true;
            }
        }
        return removed;
    }

    executeDropAtIndex(context, index, event = null) {
        if (!this.callDropCondition(context, index, event)) {
            this.removeDropGhost();
            this.removeDropProhibitedFeedback(context, event);
            return false;
        }

        this.prepareDrop(context, index, event);
        this.removeDropGhost();
        this.removeDropProhibitedFeedback(context, event);
        context.removeSelectorsActive(context);
        let args = [
            this.currentDragged,
            this.oldParentCurrentDragged,
            this.oldIndexCurrentDragged,
            this.oldRoleName,
            context.component,
            index,
            context.role
        ];
        if (context.dropzoneSettings != null
            && typeof context.dropzoneSettings.drop === "function"
            && context.dropzoneSettings.drop.length > 7) {
            args.push(context, event);
        }
        let dropped = context.drop.apply(null, args);
        if (dropped !== true) {
            return false;
        }

        this.aborted = false;
        return true;
    }

    clearPlatformDragState() {
        this.clearPlatformDragDocumentState();
        delete this.dragHandleComponent;
        delete this.dragHandleElement;
        delete this.noDragComponent;
        delete this.demoFragment;
        delete this.demoGhost;
        delete this.currentContext;
        delete this.currentNativePayload;
        delete this.currentDataDragged;
        delete this.oldParentCurrentDragged;
        delete this.oldRoleName;
        delete this.oldIndexCurrentDragged;
        delete this.demoFragmentIndex;
        delete this.demoFragmentContext;
        delete this.prohibitedFeedbackContext;
        delete this.prohibitedFeedbackIndex;
        delete this.prohibitedFeedbackTargetIndexHtml;
        delete this.currentDragged;
        delete this.aborted;
    }

    removeActiveDraggableState(component) {
        let draggableProgram = component != null && typeof component.getDraggableProgram === "function"
            ? component.getDraggableProgram()
            : null;
        let activeSelector = draggableProgram != null
            && draggableProgram.selectors != null
            && typeof draggableProgram.selectors.active === "string"
            ? draggableProgram.selectors.active
            : null;
        if (activeSelector == null || activeSelector.length < 1) {
            return false;
        }
        let element = this.resolveComponentElement(component);
        if (isDomElement(element)) {
            element.classList.remove(activeSelector);
            return true;
        }
        return false;
    }

    notifyDraggableDragEnd(component) {
        let draggableProgram = component != null && typeof component.getDraggableProgram === "function"
            ? component.getDraggableProgram()
            : null;
        if (draggableProgram != null && typeof draggableProgram.dragend === "function") {
            draggableProgram.dragend(component);
            return true;
        }
        return false;
    }

    completeSuccessfulPlatformDrop() {
        let component = this.currentDragged;
        if (!(component instanceof Container)) {
            return false;
        }

        this.removeDropGhost();
        this.removeDropProhibitedFeedback(null, null);
        this.removeActiveDraggableState(component);
        this.notifyDraggableDragEnd(component);
        this.clearPlatformDragState();
        return true;
    }

    callDropPayloadCondition(context, payload) {
        return context.dropzoneSettings.dropPayloadCondition(
            payload,
            context.component,
            context.role,
            context
        );
    }

    removeNativePayloadFeedback(context, payload, e = null) {
        if (context == null) {
            return false;
        }

        context.removeSelectorsActive(context);
        context.dropzoneSettings.removePayloadFeedback(
            payload,
            context.component,
            context.role,
            context,
            e
        );
        if (this.currentContext === context) {
            delete this.currentContext;
        }
        return true;
    }

    dragoverNativePayload(e, payload) {
        let context = this.resolveEventContext(e, payload);
        if (this.currentContext != null && this.currentContext !== context) {
            this.removeNativePayloadFeedback(this.currentContext, payload, e);
        }
        if (context == null) {
            return false;
        }

        this.currentContext = context;
        this.currentNativePayload = payload;

        if (!this.callDropPayloadCondition(context, payload)) {
            e.preventDefault();
            if (e.dataTransfer != null) {
                e.dataTransfer.dropEffect = "none";
            }
            context.dropzoneSettings.insertPayloadProhibitedFeedback(
                payload,
                context.component,
                context.role,
                context,
                e
            );
            return false;
        }

        e.preventDefault();
        if (e.dataTransfer != null) {
            e.dataTransfer.dropEffect = "copy";
        }
        context.addSelectorsActive(context);
        context.dropzoneSettings.insertPayloadFeedback(
            payload,
            context.component,
            context.role,
            context,
            e
        );
        return true;
    }

    commitNativePayloadDrop(context, payload, e) {
        if (!this.callDropPayloadCondition(context, payload)) {
            this.removeNativePayloadFeedback(context, payload, e);
            delete this.currentNativePayload;
            return false;
        }

        let dropped = context.dropzoneSettings.dropPayload(
            payload,
            context.component,
            context.role,
            context,
            e
        );
        this.removeNativePayloadFeedback(context, payload, e);
        delete this.currentNativePayload;
        return dropped === true;
    }

    executeNativePayloadDrop(context, payload, e) {
        e.preventDefault();
        if (context == null || payload == null) {
            return false;
        }

        let completedPayload = this.completeNativePayload(payload);
        if (completedPayload != null && typeof completedPayload.then === "function") {
            completedPayload.then(
                (resolvedPayload) => this.commitNativePayloadDrop(context, resolvedPayload || payload, e),
                () => this.commitNativePayloadDrop(context, payload, e)
            );
            return true;
        }

        return this.commitNativePayloadDrop(context, completedPayload || payload, e);
    }

    dragover(e) {
        let payload = this.manager.currentDragged instanceof Container
            ? null
            : this.manager.resolveNativePayload(e.dataTransfer);
        if (payload != null) {
            this.manager.dragoverNativePayload(e, payload);
            return;
        }
        if (!(this.manager.currentDragged instanceof Container)) {
            return;
        }
        let context = this.manager.resolveEventContext(e);
        if (context) {
            let childs = this.manager.resolveDropzoneChildren(context);
            let insertionLimit = this.manager.resolveDropzoneInsertionLimit(context, childs);

            if (childs.length > 0) {
                let dropzoneItems = this.manager.resolveDropzoneItems(context, childs);
                let childrenElements = dropzoneItems.map((item) => item.element);
                let demoIndex = this.manager.resolveDropzoneGhostIndex(context, dropzoneItems.length);
                if (dropzoneItems.length < 1) {
                    this.manager.previewDropAtIndex(
                        context,
                        0,
                        0,
                        e,
                        {allowOriginalPosition: false}
                    );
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
                            this.manager.preventDefaultForCurrentPreview(context, currentIndex, e);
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
                        this.manager.previewDropAtIndex(context, checkIdx, checkIdx, e);
                        this.manager.preventDefaultForMountedPreview(e);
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
                let previewed = this.manager.previewDropAtIndex(
                    context,
                    checkIdx,
                    checkIdx,
                    e,
                    {skipIndex: demoIndex}
                );
                if (!previewed) {
                    this.manager.preventDefaultForMountedPreview(e);
                }
            } else {
                this.manager.previewEmptyDropzone(context, e);
            }
        } else {
            this.manager.removeDropProhibitedFeedback(null, e);
        }
    }

    contextDragleave(context, e) {
        if (typeof context === "undefined") {
            return;
        }
        let hasPreview = this.hasMountedDropGhost()
            || (this.demoFragmentContext === context && typeof this.demoFragmentIndex !== "undefined");
        let hasProhibitedFeedback = this.prohibitedFeedbackContext === context;
        if (!hasPreview && !hasProhibitedFeedback) {
            return;
        }
        let rect = context.dropzoneElement.getBoundingClientRect();
        if (
            (e.clientX <= rect.left || e.clientX >= rect.right) ||
            (e.clientY <= rect.top || e.clientY >= rect.bottom)
        ) {
            if (hasPreview) {
                this.removeDropGhost();
                context.removeSelectorsActive(context);
                delete this.demoFragmentIndex;
                delete this.demoFragmentContext;
            }
            if (hasProhibitedFeedback) {
                this.removeDropProhibitedFeedback(context, e);
            }
        }
    }

    contextNativeDragleave(context, payload, e) {
        if (context == null) {
            return;
        }
        let rect = context.dropzoneElement.getBoundingClientRect();
        if (
            (e.clientX <= rect.left || e.clientX >= rect.right) ||
            (e.clientY <= rect.top || e.clientY >= rect.bottom)
        ) {
            this.removeNativePayloadFeedback(context, payload, e);
            delete this.currentNativePayload;
        }
    }

    drop(e) {
        let payload = this.manager.currentDragged instanceof Container
            ? null
            : this.manager.resolveNativePayload(e.dataTransfer);
        if (payload != null) {
            let context = this.manager.resolveEventContext(e, payload) || this.manager.currentContext;
            if (context != null && !this.manager.containsElementPoint(context.dropzoneElement, e.clientX, e.clientY)) {
                context = null;
            }
            this.manager.executeNativePayloadDrop(context, payload, e);
            return;
        }
        if (
            !(this.manager.currentDragged instanceof Container) ||
            this.manager.demoFragmentIndex < 0 ||
            typeof this.manager.demoFragmentIndex === "undefined"
        ) {
            return;
        }
        let context = this.manager.resolveEventContext(e);
        if (context == null) {
            context = this.manager.demoFragmentContext || this.manager.currentContext;
            if (context != null && !this.manager.containsElementPoint(context.dropzoneElement, e.clientX, e.clientY)) {
                context = null;
            }
        }
        if (context) {
            let dropIndex = this.manager.resolveDropIndex(context, this.manager.demoFragmentIndex);
            if (dropIndex === null) {
                return;
            }
            if (this.manager.executeDropAtIndex(context, dropIndex, e)) {
                this.manager.completeSuccessfulPlatformDrop();
            }
        }
    }

    mousedown(e) {
        this.manager.dragHandleComponent = this.component;
        this.manager.dragHandleElement = isDomElement(this.handleElement)
            ? this.handleElement
            : e != null && isDomElement(e.currentTarget)
                ? e.currentTarget
                : null;
    }

    mouseup(e) {
        if (this.manager.dragHandleComponent === this.component) {
            delete this.manager.dragHandleComponent;
            delete this.manager.dragHandleElement;
        }
    }

    rootMousedown(e) {
        if (this.manager.isNoDragEventTarget(e, this.component)) {
            this.manager.noDragComponent = this.component;
            return;
        }
        if (this.manager.noDragComponent === this.component) {
            delete this.manager.noDragComponent;
        }
    }

    rootMouseup(e) {
        if (this.manager.noDragComponent === this.component) {
            delete this.manager.noDragComponent;
        }
        if (this.manager.dragHandleComponent === this.component) {
            delete this.manager.dragHandleComponent;
            delete this.manager.dragHandleElement;
        }
    }

    dragstart(e) {
        if (this.manager.currentDragged || this.manager.currentDataDragged) {
            return;
        }
        if (this.manager.isNoDragStartBlocked(e, this.component)) {
            e.preventDefault();
            delete this.manager.dragHandleComponent;
            delete this.manager.dragHandleElement;
            delete this.manager.noDragComponent;
            return;
        }
        if (!this.manager.isDragStartFromHandle(e, this.component)) {
            e.preventDefault();
            delete this.manager.dragHandleComponent;
            delete this.manager.dragHandleElement;
            delete this.manager.noDragComponent;
            return;
        }
        delete this.manager.dragHandleComponent;
        delete this.manager.dragHandleElement;
        delete this.manager.noDragComponent;
        let draggable = this.component.getDraggableProgram();

        if (!this.draggableCondition(this.component.getHtml().get(), this.component)) {
            e.preventDefault();
            return;
        }

        this.writeDataTransferFormats(e.dataTransfer, this.component);

        this.dragImage(this.component, this.component.draggableFormat, e.dataTransfer.setDragImage);

        if (this.usesPlatformGhost(this.component) !== true) {
            this.manager.currentDataDragged = this.component;
            return;
        }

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

        if (!this.manager.initializePlatformDragPosition(this.component)) {
            e.preventDefault();
            delete this.manager.currentDragged;
            delete this.manager.demoGhost;
            delete this.manager.demoFragment;
            return;
        }

        this.manager.setPlatformDragDocumentState(this.component);
        this.manager.aborted = true;

        setTimeout(function () {
            if (this.manager.currentDragged === this.component) {
                this.manager.mountInitialPlatformGhost();
            }
        }.bind(this), 0);
    }

    dragend(e) {
        if (!this.manager.currentDragged && !this.manager.currentDataDragged) {
            this.manager.clearPlatformDragDocumentState();
            delete this.manager.dragHandleComponent;
            delete this.manager.dragHandleElement;
            delete this.manager.noDragComponent;
            return;
        }
        if (this.component === this.manager.currentDataDragged && this.manager.currentDragged == null) {
            this.manager.clearPlatformDragDocumentState();
            delete this.manager.dragHandleComponent;
            delete this.manager.dragHandleElement;
            delete this.manager.noDragComponent;
            let draggableProgram = this.component.getDraggableProgram();
            this.userDragEnd(draggableProgram, this.component);
            delete this.manager.currentDataDragged;
            delete this.manager.currentContext;
            delete this.manager.currentNativePayload;
            return;
        }
        if (this.manager.currentDataDragged) {
            return;
        }
        if (this.component !== this.manager.currentDragged) {
            this.manager.removeDropProhibitedFeedback(null, e);
            this.manager.clearPlatformDragDocumentState();
            delete this.manager.dragHandleComponent;
            delete this.manager.dragHandleElement;
            delete this.manager.noDragComponent;
            delete this.manager.demoFragment;
            delete this.manager.demoGhost;
            delete this.manager.currentContext;
            delete this.manager.currentNativePayload;
            delete this.manager.currentDataDragged;
            delete this.manager.oldParentCurrentDragged;
            delete this.manager.oldRoleName;
            delete this.manager.oldIndexCurrentDragged;
            delete this.manager.demoFragmentIndex;
            delete this.manager.demoFragmentContext;
            delete this.manager.prohibitedFeedbackContext;
            delete this.manager.prohibitedFeedbackIndex;
            delete this.manager.prohibitedFeedbackTargetIndexHtml;
            delete this.manager.currentDragged;
            delete this.manager.aborted;
            e.preventDefault();
            return;
        }
        delete this.manager.dragHandleComponent;
        delete this.manager.dragHandleElement;
        delete this.manager.noDragComponent;
        this.manager.clearPlatformDragDocumentState();
        this.manager.removeDropGhost();
        this.manager.removeDropProhibitedFeedback(null, e);
        let draggableProgram = this.component.getDraggableProgram();

        this.removeActiveDraggableSelectors(draggableProgram, this.component);

        this.userDragEnd(draggableProgram, this.component);
        delete this.manager.demoFragment;
        delete this.manager.demoGhost;

        if (this.manager.aborted) {
            this.manager.currentDragged.mountToDom(this.manager.oldRoleName, this.manager.oldIndexCurrentDragged);
        }
        delete this.manager.currentContext;
        delete this.manager.currentNativePayload;
        delete this.manager.currentDataDragged;
        delete this.manager.oldParentCurrentDragged;
        delete this.manager.oldRoleName;
        delete this.manager.oldIndexCurrentDragged;
        delete this.manager.demoFragmentIndex;
        delete this.manager.demoFragmentContext;
        delete this.manager.prohibitedFeedbackContext;
        delete this.manager.prohibitedFeedbackIndex;
        delete this.manager.prohibitedFeedbackTargetIndexHtml;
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

    writeDataTransferFormats(dataTransfer, component) {
        if (dataTransfer == null || typeof dataTransfer.setData !== "function") {
            return 0;
        }

        let formats = Array.isArray(component.draggableFormats)
            ? component.draggableFormats
            : [component.draggableFormat];
        let count = 0;

        for (let i = 0; i < formats.length; i++) {
            let format = formats[i];
            if (typeof format !== "string" || format.length < 1) {
                continue;
            }

            let value = this.convertFormat(component, format);
            if (value == null) {
                continue;
            }

            dataTransfer.setData(format, typeof value === "string" ? value : String(value));
            count++;
        }

        return count;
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
