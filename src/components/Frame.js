import Container from "./Container";
import FrameUI from "./ui/FrameUI";
import PropertyEvent from "./event/PropertyEvent";
import ComponentEvent from "./event/ComponentEvent";
import {writeFrameLayoutConfig} from "../bootstrap/RuntimeLayoutConfig";
import {
    createFrameIntentJobMessage,
    FRAME_BEGIN_OPERATION_NOTICE,
    FRAME_CLEAR_OPERATION_NOTICES,
    FRAME_END_OPERATION_NOTICE
} from "./FrameIntentNames";

export const FRAME_OPERATION_NOTICE_CHANGED = "FRAME_OPERATION_NOTICE_CHANGED";
export const FRAME_OPERATION_NOTICE_DEFAULT_COLOR = "rgb(0 148 207 / 0.16)";

function hasOwn(value, propertyName) {
    return value != null
        && typeof value === "object"
        && Object.prototype.hasOwnProperty.call(value, propertyName);
}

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

export function normalizeFrameOperationNoticeId(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeFrameOperationNoticeColor(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : FRAME_OPERATION_NOTICE_DEFAULT_COLOR;
}

export function normalizeFrameOperationNotice(input = null, color = null, data = null) {
    let source = input != null && typeof input === "object" && !Array.isArray(input)
        ? input
        : {
            id: input,
            color: color,
            data: data
        };

    let id = normalizeFrameOperationNoticeId(source.id);
    if (id == null) {
        return null;
    }

    let notice = {
        id: id,
        color: normalizeFrameOperationNoticeColor(source.color)
    };
    if (hasOwn(source, "data")) {
        notice.data = cloneConfigValue(source.data);
    }

    return notice;
}

export default class Frame extends Container {

    constructor() {
        super();
        this.runtimeConfig = null;
        this.operationNotices = new Map();
        this.name = 'Frame';
        this.title;
        this.description;
        this.init();
    }

    init() {
        this.visible = false;
        this.setUI(FrameUI.createUi(this));
    }

    getName() {
        return this.name;
    }

    setTitle(title) {
        this.title = title;
    }

    getTitle() {
        return this.title;
    }

    setDescription(description) {
        this.description = description;
    }

    getDescription() {
        return this.description;
    }

    setRuntimeConfig(runtimeConfig) {
        let oldValue = this.runtimeConfig;
        this.runtimeConfig = runtimeConfig;
        let event = new PropertyEvent(this, 'RUNTIME_CONFIG_CHANGED', oldValue, runtimeConfig);
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    getRuntimeConfig() {
        return this.runtimeConfig;
    }

    beginOperationNotice(input, color = null, data = null) {
        let notice = normalizeFrameOperationNotice(input, color, data);
        if (notice == null) {
            return false;
        }

        let oldValue = this.getOperationNoticeState();
        if (this.operationNotices.has(notice.id)) {
            this.operationNotices.delete(notice.id);
        }
        this.operationNotices.set(notice.id, notice);
        this.fireOperationNoticeChanged(oldValue);
        return true;
    }

    endOperationNotice(id) {
        let normalizedId = normalizeFrameOperationNoticeId(id);
        if (normalizedId == null || !this.operationNotices.has(normalizedId)) {
            return false;
        }

        let oldValue = this.getOperationNoticeState();
        this.operationNotices.delete(normalizedId);
        this.fireOperationNoticeChanged(oldValue);
        return true;
    }

    clearOperationNotices() {
        if (this.operationNotices.size < 1) {
            return false;
        }

        let oldValue = this.getOperationNoticeState();
        this.operationNotices.clear();
        this.fireOperationNoticeChanged(oldValue);
        return true;
    }

    hasOperationNotice(id) {
        let normalizedId = normalizeFrameOperationNoticeId(id);
        return normalizedId != null && this.operationNotices.has(normalizedId);
    }

    getOperationNotices() {
        return Array.from(this.operationNotices.values()).map((notice) => cloneConfigValue(notice));
    }

    getActiveOperationNotice() {
        if (this.operationNotices.size < 1) {
            return null;
        }

        let notices = Array.from(this.operationNotices.values());
        return cloneConfigValue(notices[notices.length - 1]);
    }

    getOperationNoticeState() {
        return {
            active: this.getActiveOperationNotice(),
            notices: this.getOperationNotices()
        };
    }

    fireOperationNoticeChanged(oldValue) {
        let event = new PropertyEvent(this, FRAME_OPERATION_NOTICE_CHANGED, oldValue, this.getOperationNoticeState());
        this.contextSupport.getSupport(this).executeEvent(event);
    }

    requestBeginOperationNotice(input, color = null, data = null) {
        let notice = normalizeFrameOperationNotice(input, color, data);
        if (notice == null) {
            return false;
        }

        return this.requestFrameIntent(FRAME_BEGIN_OPERATION_NOTICE, {
            noticeId: notice.id,
            color: notice.color,
            ...(hasOwn(notice, "data") ? {data: cloneConfigValue(notice.data)} : {})
        }, () => this.beginOperationNotice(notice));
    }

    requestEndOperationNotice(id) {
        let noticeId = normalizeFrameOperationNoticeId(id);
        if (noticeId == null) {
            return false;
        }

        return this.requestFrameIntent(FRAME_END_OPERATION_NOTICE, {
            noticeId: noticeId
        }, () => this.endOperationNotice(noticeId));
    }

    requestClearOperationNotices() {
        return this.requestFrameIntent(FRAME_CLEAR_OPERATION_NOTICES, {}, () => this.clearOperationNotices());
    }

    requestFrameIntent(name, meta = {}, fallback = null) {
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

        sender.sendMessage(createFrameIntentJobMessage(name, {
            ...cloneConfigValue(meta),
            target: target
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    buildFromEnvironment(environment) {
        let object = environment.getDefinition();
        this.name = object.name;
        this.title = object.title;
        this.description = object.description;
        let eventStartCreated = new ComponentEvent(environment, {}, 'COMPONENTS_START_CREATED', this);
        environment.notifyBuildStarted(eventStartCreated);
        super.buildFromEnvironment(environment);
        let eventCreated = new ComponentEvent(environment, {}, 'COMPONENTS_CREATED', this);
        environment.notifyBuildCompleted(eventCreated);
    }

    toConfig() {
        let runtimeConfig = this.getRuntimeConfig();
        let runtimeConfigObject = runtimeConfig != null && typeof runtimeConfig.getJsonObject === "function"
            ? runtimeConfig.getJsonObject()
            : null;
        let layoutState = {};

        let runtime = this.getRuntimeContractEnvironment();
        if (runtime != null) {
            layoutState.runtime = runtime;
        }
        let overrides = this.getRoleOverridesEnvironment();
        if (overrides != null) {
            layoutState.roleOverrides = overrides;
        }
        let components = this.getChildComponents();
        let max = components.length;
        if (max > 0) {
            layoutState.children = [];
            for (let i = 0; i < max; i++) {
                let component = components[i];
                let componentEnv = component.toConfig();
                componentEnv.role = component.getRole() || 'default';
                layoutState.children.push(componentEnv);
            }
        }

        let env = writeFrameLayoutConfig(runtimeConfigObject, layoutState);
        env.name = this.name;
        env.title = this.title;
        env.description = this.description;
        return env;
    }

}
