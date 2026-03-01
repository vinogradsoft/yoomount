import PlanningRemoteAdapter from "./PlanningRemoteAdapter";

function isNonEmptyString(value) {
    return typeof value === "string" && value.length > 0;
}

function normalizeHeaders(headers) {
    if (headers == null) {
        return {};
    }

    if (typeof Headers !== "undefined" && headers instanceof Headers) {
        let objectHeaders = {};
        headers.forEach(function (value, key) {
            objectHeaders[key] = value;
        });
        return objectHeaders;
    }

    return Object.assign({}, headers);
}

function hasContentType(headers) {
    return Object.keys(headers).some(function (key) {
        return key.toLowerCase() === "content-type";
    });
}

function createPlanningError(code, message, extra = null) {
    let error = new Error(message);
    error.code = code;

    if (extra != null && typeof extra === "object") {
        Object.assign(error, extra);
    }

    return error;
}

export default class FetchPlanningRemoteAdapter extends PlanningRemoteAdapter {

    constructor({
        url = null,
        method = "POST",
        headers = null,
        credentials = null,
        fetchImpl = null,
        requestMapper = null,
        responseMapper = null,
        resolveUrl = null,
        timeoutMs = 0
    } = {}) {
        super();
        this.url = null;
        this.method = "POST";
        this.headers = {};
        this.credentials = null;
        this.fetchImpl = null;
        this.requestMapper = null;
        this.responseMapper = null;
        this.resolveUrlHandler = null;
        this.timeoutMs = 0;

        this.setUrl(url);
        this.setMethod(method);
        this.setHeaders(headers);
        this.setCredentials(credentials);
        this.setFetchImpl(fetchImpl);
        this.setRequestMapper(requestMapper);
        this.setResponseMapper(responseMapper);
        this.setResolveUrl(resolveUrl);
        this.setTimeoutMs(timeoutMs);
    }

    setUrl(url) {
        this.url = isNonEmptyString(url) ? url : null;
    }

    getUrl() {
        return this.url;
    }

    setMethod(method) {
        this.method = isNonEmptyString(method) ? method.toUpperCase() : "POST";
    }

    getMethod() {
        return this.method;
    }

    setHeaders(headers) {
        this.headers = normalizeHeaders(headers);
    }

    getHeaders() {
        return normalizeHeaders(this.headers);
    }

    setCredentials(credentials) {
        this.credentials = isNonEmptyString(credentials) ? credentials : null;
    }

    getCredentials() {
        return this.credentials;
    }

    setFetchImpl(fetchImpl) {
        this.fetchImpl = typeof fetchImpl === "function" ? fetchImpl : null;
    }

    getFetchImpl() {
        return this.fetchImpl != null ? this.fetchImpl : globalThis.fetch;
    }

    setRequestMapper(requestMapper) {
        this.requestMapper = typeof requestMapper === "function" ? requestMapper : null;
    }

    getRequestMapper() {
        return this.requestMapper;
    }

    setResponseMapper(responseMapper) {
        this.responseMapper = typeof responseMapper === "function" ? responseMapper : null;
    }

    getResponseMapper() {
        return this.responseMapper;
    }

    setResolveUrl(resolveUrl) {
        this.resolveUrlHandler = typeof resolveUrl === "function" ? resolveUrl : null;
    }

    getResolveUrl() {
        return this.resolveUrlHandler;
    }

    setTimeoutMs(timeoutMs) {
        this.timeoutMs = Number.isInteger(timeoutMs) && timeoutMs > 0 ? timeoutMs : 0;
    }

    getTimeoutMs() {
        return this.timeoutMs;
    }

    resolveTargetUrl(request, input = {}, plugin = null) {
        let handler = this.getResolveUrl();
        if (typeof handler === "function") {
            let resolvedUrl = handler(request, input, plugin);
            return isNonEmptyString(resolvedUrl) ? resolvedUrl : null;
        }

        return this.getUrl();
    }

    createPayload(request, input = {}, plugin = null) {
        let mapper = this.getRequestMapper();
        if (typeof mapper === "function") {
            return mapper(request, input, plugin);
        }

        return {
            request: request
        };
    }

    createRequestInit(request, input = {}, plugin = null) {
        let method = this.getMethod();
        let headers = this.getHeaders();
        let init = {
            method: method,
            headers: headers
        };
        let credentials = this.getCredentials();

        if (credentials != null) {
            init.credentials = credentials;
        }

        if (method !== "GET" && method !== "HEAD") {
            let payload = this.createPayload(request, input, plugin);
            if (payload !== undefined) {
                if (!hasContentType(headers)) {
                    headers["Content-Type"] = "application/json";
                }
                init.body = JSON.stringify(payload);
            }
        }

        return init;
    }

    async requestPlan(request, input = {}, plugin = null) {
        let fetchImpl = this.getFetchImpl();
        if (typeof fetchImpl !== "function") {
            throw createPlanningError("PLANNING_REMOTE_FETCH_UNAVAILABLE", "FetchPlanningRemoteAdapter fetch implementation is not available");
        }

        let url = this.resolveTargetUrl(request, input, plugin);
        if (!isNonEmptyString(url)) {
            throw createPlanningError("PLANNING_REMOTE_URL_REQUIRED", "FetchPlanningRemoteAdapter URL is not configured");
        }

        let requestInit = this.createRequestInit(request, input, plugin);
        let timeoutMs = this.getTimeoutMs();
        let abortController = null;
        let timeoutRef = null;

        if (requestInit.signal == null && timeoutMs > 0 && typeof AbortController === "function") {
            abortController = new AbortController();
            requestInit.signal = abortController.signal;
            timeoutRef = setTimeout(function () {
                abortController.abort();
            }, timeoutMs);
        }

        let response;
        try {
            response = await fetchImpl(url, requestInit);
        } catch (error) {
            if (timeoutRef != null) {
                clearTimeout(timeoutRef);
            }

            if (abortController != null && abortController.signal.aborted) {
                throw createPlanningError("PLANNING_REMOTE_TIMEOUT", "FetchPlanningRemoteAdapter request timed out", {
                    timeoutMs: timeoutMs,
                    url: url
                });
            }

            if (error instanceof Error && !isNonEmptyString(error.code)) {
                error.code = "PLANNING_REMOTE_FETCH_FAILED";
            }

            throw error;
        }

        if (timeoutRef != null) {
            clearTimeout(timeoutRef);
        }

        if (response == null || response.ok !== true) {
            throw createPlanningError("PLANNING_REMOTE_HTTP_ERROR", "FetchPlanningRemoteAdapter request failed", {
                status: response != null ? response.status : null,
                statusText: response != null ? response.statusText : null,
                url: url
            });
        }

        let json;
        try {
            json = await response.json();
        } catch (error) {
            throw createPlanningError("PLANNING_REMOTE_INVALID_JSON", "FetchPlanningRemoteAdapter response is not valid JSON", {
                url: url
            });
        }

        let responseMapper = this.getResponseMapper();
        if (typeof responseMapper === "function") {
            return responseMapper(json, request, input, plugin, response);
        }

        return json;
    }
}
