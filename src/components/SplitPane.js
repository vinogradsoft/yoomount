import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import SplitPaneUI from "./ui/SplitPaneUI";
import {
    normalizeSplitPaneBoundarySizePx,
    normalizeSplitPaneOrientation,
    normalizeSplitPanePrimarySizePx,
    SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX,
    SPLIT_PANE_DEFAULT_MIN_END_SIZE_PX,
    SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX,
    SPLIT_PANE_DEFAULT_ORIENTATION
} from "./SplitPaneModel";
import {
    createSplitPaneIntentJobMessage,
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_ORIENTATION
} from "./SplitPaneIntentNames";

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

function resolveStateConfig(input = null) {
    return input != null && typeof input === "object" && input.state != null && typeof input.state === "object"
        ? input.state
        : null;
}

export default class SplitPane extends Container {

    constructor(data = {}) {
        super();
        this.name = "SplitPane";
        this.orientation = SPLIT_PANE_DEFAULT_ORIENTATION;
        this.primarySizePx = null;
        this.minStartSizePx = null;
        this.minEndSizePx = null;
        this.maxStartSizePx = null;
        this.setUI(SplitPaneUI.createUi(this));
        this.applyStateConfig(data);
    }

    getName() {
        return this.name;
    }

    getOrientation() {
        return this.orientation;
    }

    setOrientation(orientation) {
        let normalizedOrientation = normalizeSplitPaneOrientation(orientation);
        if (typeof normalizedOrientation === "undefined") {
            return false;
        }
        let oldValue = this.orientation;
        if (oldValue === normalizedOrientation) {
            return false;
        }

        this.orientation = normalizedOrientation;
        let event = new PropertyEvent(this, "SPLIT_PANE_ORIENTATION_CHANGED", oldValue, normalizedOrientation);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    requestSetOrientation(orientation) {
        let normalizedOrientation = normalizeSplitPaneOrientation(orientation);
        if (typeof normalizedOrientation === "undefined") {
            return false;
        }

        return this.requestIntent(SPLIT_PANE_SET_ORIENTATION, {
            orientation: normalizedOrientation
        }, () => this.getOrientation() === normalizedOrientation || this.setOrientation(normalizedOrientation));
    }

    getPrimarySizePx() {
        return Number.isFinite(this.primarySizePx)
            ? this.primarySizePx
            : null;
    }

    getMinStartSizePx() {
        return Number.isFinite(this.minStartSizePx)
            ? this.minStartSizePx
            : SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX;
    }

    getMinEndSizePx() {
        return Number.isFinite(this.minEndSizePx)
            ? this.minEndSizePx
            : SPLIT_PANE_DEFAULT_MIN_END_SIZE_PX;
    }

    getMaxStartSizePx() {
        let configured = Number.isFinite(this.maxStartSizePx)
            ? this.maxStartSizePx
            : SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX;
        return Math.max(this.getMinStartSizePx(), configured);
    }

    normalizePrimarySizePx(sizePx) {
        return normalizeSplitPanePrimarySizePx(sizePx, {
            minSizePx: this.getMinStartSizePx(),
            maxSizePx: this.getMaxStartSizePx()
        });
    }

    setPrimarySizePx(sizePx) {
        let normalizedSizePx = this.normalizePrimarySizePx(sizePx);
        if (typeof normalizedSizePx === "undefined") {
            return false;
        }
        let oldValue = this.getPrimarySizePx();
        if (oldValue === normalizedSizePx) {
            return false;
        }

        this.primarySizePx = normalizedSizePx;
        let event = new PropertyEvent(this, "SPLIT_PANE_PRIMARY_SIZE_CHANGED", oldValue, normalizedSizePx);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    setMinStartSizePx(sizePx) {
        let normalizedSizePx = normalizeSplitPaneBoundarySizePx(sizePx);
        if (typeof normalizedSizePx === "undefined") {
            return false;
        }

        if (normalizedSizePx === SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX) {
            normalizedSizePx = null;
        }

        let oldValue = this.getMinStartSizePx();
        this.minStartSizePx = normalizedSizePx;
        let newValue = this.getMinStartSizePx();
        if (oldValue === newValue) {
            return false;
        }

        let event = new PropertyEvent(this, "SPLIT_PANE_MIN_START_SIZE_CHANGED", oldValue, newValue);
        this.contextSupport.getSupport(this).executeEvent(event);
        this.constrainPrimarySizePx();
        return true;
    }

    setMinEndSizePx(sizePx) {
        let normalizedSizePx = normalizeSplitPaneBoundarySizePx(sizePx);
        if (typeof normalizedSizePx === "undefined") {
            return false;
        }

        if (normalizedSizePx === SPLIT_PANE_DEFAULT_MIN_END_SIZE_PX) {
            normalizedSizePx = null;
        }

        let oldValue = this.getMinEndSizePx();
        this.minEndSizePx = normalizedSizePx;
        let newValue = this.getMinEndSizePx();
        if (oldValue === newValue) {
            return false;
        }

        let event = new PropertyEvent(this, "SPLIT_PANE_MIN_END_SIZE_CHANGED", oldValue, newValue);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    setMaxStartSizePx(sizePx) {
        let normalizedSizePx = normalizeSplitPaneBoundarySizePx(sizePx);
        if (typeof normalizedSizePx === "undefined") {
            return false;
        }

        if (Number.isFinite(normalizedSizePx)) {
            normalizedSizePx = Math.max(this.getMinStartSizePx(), normalizedSizePx);
        }

        if (normalizedSizePx === SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX) {
            normalizedSizePx = null;
        }

        let oldValue = this.getMaxStartSizePx();
        this.maxStartSizePx = normalizedSizePx;
        let newValue = this.getMaxStartSizePx();
        if (oldValue === newValue) {
            return false;
        }

        let event = new PropertyEvent(this, "SPLIT_PANE_MAX_START_SIZE_CHANGED", oldValue, newValue);
        this.contextSupport.getSupport(this).executeEvent(event);
        this.constrainPrimarySizePx();
        return true;
    }

    constrainPrimarySizePx() {
        let currentSizePx = this.getPrimarySizePx();
        if (!Number.isFinite(currentSizePx)) {
            return false;
        }

        let normalizedSizePx = this.normalizePrimarySizePx(currentSizePx);
        if (typeof normalizedSizePx === "undefined" || normalizedSizePx === currentSizePx) {
            return false;
        }

        let oldValue = currentSizePx;
        this.primarySizePx = normalizedSizePx;
        let event = new PropertyEvent(this, "SPLIT_PANE_PRIMARY_SIZE_CHANGED", oldValue, normalizedSizePx);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    canSetPrimarySizePx(sizePx) {
        if (typeof sizePx === "undefined") {
            return false;
        }
        return typeof this.normalizePrimarySizePx(sizePx) !== "undefined";
    }

    requestSetPrimarySizePx(sizePx) {
        if (typeof sizePx === "undefined") {
            return false;
        }
        let normalizedSizePx = this.normalizePrimarySizePx(sizePx);
        if (typeof normalizedSizePx === "undefined") {
            return false;
        }

        return this.requestIntent(SPLIT_PANE_RESIZE, {
            dividerIndex: 0,
            primarySizePx: normalizedSizePx
        }, () => this.getPrimarySizePx() === normalizedSizePx || this.setPrimarySizePx(normalizedSizePx));
    }

    addTo(role, component) {
        let targetRole = role === "end" || role === "secondary"
            ? "end"
            : "start";
        return super.addTo(targetRole, component);
    }

    getStartComponents() {
        return this.getChildrenInRole("start").slice();
    }

    getEndComponents() {
        return this.getChildrenInRole("end").slice();
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        if (Object.prototype.hasOwnProperty.call(state, "orientation")) {
            this.setOrientation(state.orientation);
        }
        if (Object.prototype.hasOwnProperty.call(state, "minStartSizePx")) {
            this.setMinStartSizePx(state.minStartSizePx);
        }
        if (Object.prototype.hasOwnProperty.call(state, "minEndSizePx")) {
            this.setMinEndSizePx(state.minEndSizePx);
        }
        if (Object.prototype.hasOwnProperty.call(state, "maxStartSizePx")) {
            this.setMaxStartSizePx(state.maxStartSizePx);
        }
        if (Object.prototype.hasOwnProperty.call(state, "primarySizePx")) {
            this.setPrimarySizePx(state.primarySizePx);
        }
        return true;
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
    }

    getStateEnvironment() {
        let state = {};
        if (this.getOrientation() !== SPLIT_PANE_DEFAULT_ORIENTATION) {
            state.orientation = this.getOrientation();
        }
        let primarySizePx = this.getPrimarySizePx();
        if (Number.isFinite(primarySizePx)) {
            state.primarySizePx = primarySizePx;
        }
        let minStartSizePx = this.getMinStartSizePx();
        if (minStartSizePx !== SPLIT_PANE_DEFAULT_MIN_START_SIZE_PX) {
            state.minStartSizePx = minStartSizePx;
        }
        let minEndSizePx = this.getMinEndSizePx();
        if (minEndSizePx !== SPLIT_PANE_DEFAULT_MIN_END_SIZE_PX) {
            state.minEndSizePx = minEndSizePx;
        }
        let maxStartSizePx = this.getMaxStartSizePx();
        if (maxStartSizePx !== SPLIT_PANE_DEFAULT_MAX_START_SIZE_PX) {
            state.maxStartSizePx = maxStartSizePx;
        }
        return Object.keys(state).length > 0 ? state : null;
    }

    toConfig() {
        let env = super.toConfig();
        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }

    requestIntent(name, meta = {}, fallback = null) {
        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return typeof fallback === "function" ? fallback() : false;
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return typeof fallback === "function" ? fallback() : false;
        }

        sender.sendMessage(createSplitPaneIntentJobMessage(name, {
            ...cloneConfigValue(meta),
            target: target
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

}
