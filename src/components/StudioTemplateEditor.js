import WorkspaceDocumentEditor from "./WorkspaceDocumentEditor";

function cloneValue(value) {
    if (typeof value === "undefined") {
        return undefined;
    }

    if (typeof structuredClone === "function") {
        try {
            return structuredClone(value);
        } catch (error) {
        }
    }

    try {
        return JSON.parse(JSON.stringify(value));
    } catch (error) {
        return value;
    }
}

export default class StudioTemplateEditor extends WorkspaceDocumentEditor {

    getName() {
        return "StudioTemplateEditor";
    }

    createInitialState(context) {
        let resource = this.getStudioTemplateResource(this.getCurrentProjectData(context), context);
        if (resource == null) {
            return super.createInitialState(context);
        }

        return {
            kind: "studio-template-document",
            title: resource.title,
            resourceRef: resource.resourceRef,
            content: resource.content,
            notes: this.buildNotes(resource),
            meta: this.buildMeta(resource)
        };
    }

    normalizeState(state, context) {
        let normalized = super.normalizeState(state, context);
        let resource = this.getStudioTemplateResource(this.getCurrentProjectData(context), context);
        if (resource == null && normalized.kind !== "studio-template-document") {
            return normalized;
        }

        let sessionMeta = this.getSessionMeta(context);
        let nextResource = resource || {
            title: normalized.title,
            resourceRef: normalized.resourceRef,
            content: normalized.content,
            compileOptions: null,
            previewData: null,
            annotationsJson: null,
            canvasMode: null
        };
        let meta = Object.assign({}, normalized.meta || {}, this.buildMeta(nextResource), {
            compileOptions: sessionMeta.compileOptions != null
                ? cloneValue(sessionMeta.compileOptions)
                : cloneValue(normalized.meta != null ? normalized.meta.compileOptions : nextResource.compileOptions),
            previewData: sessionMeta.previewData != null
                ? cloneValue(sessionMeta.previewData)
                : cloneValue(normalized.meta != null ? normalized.meta.previewData : nextResource.previewData),
            annotationsJson: sessionMeta.annotationsJson != null
                ? cloneValue(sessionMeta.annotationsJson)
                : cloneValue(normalized.meta != null ? normalized.meta.annotationsJson : nextResource.annotationsJson),
            canvasMode: this.resolveNullableString(sessionMeta.canvasMode)
                || this.resolveNullableString(normalized.meta != null ? normalized.meta.canvasMode : null)
                || this.resolveNullableString(nextResource.canvasMode)
                || "preview"
        });

        return {
            kind: "studio-template-document",
            title: nextResource.title,
            resourceRef: nextResource.resourceRef,
            content: normalized.content && normalized.content.length > 0 ? normalized.content : nextResource.content,
            notes: this.buildNotes({
                compileOptions: meta.compileOptions,
                previewData: meta.previewData,
                annotationsJson: meta.annotationsJson,
                canvasMode: meta.canvasMode
            }),
            meta: meta
        };
    }

    getStudioTemplateResource(projectData, context = null) {
        if (projectData == null || typeof projectData !== "object") {
            return null;
        }

        let documentType = this.resolveText(projectData.documentType, context != null ? context.documentType : null);
        let source = this.resolveText(projectData.source, null);
        if (documentType !== "studio-template" && source !== "studio-template") {
            return null;
        }

        let title = this.resolveText(
            projectData.templateTitle,
            this.resolveText(projectData.label, this.resolveText(context != null ? context.label : null, "Studio Template"))
        );
        return {
            title: title,
            resourceRef: context != null ? this.resolveNullable(context.resourceRef) : this.resolveNullable(projectData.resourceRef),
            content: this.resolveText(projectData.htmlOriginal, this.resolveText(projectData.html, "<main>\n  <section>Studio Template</section>\n</main>")),
            compileOptions: cloneValue(projectData.compileOptions != null ? projectData.compileOptions : {}),
            previewData: cloneValue(projectData.previewData != null ? projectData.previewData : {}),
            annotationsJson: cloneValue(projectData.annotationsJson != null ? projectData.annotationsJson : {}),
            canvasMode: this.resolveNullableString(projectData.canvasMode) || "preview"
        };
    }

    buildMeta(resource) {
        return {
            origin: "studio-template-workbench",
            source: "studio-template",
            templateTitle: this.resolveText(resource != null ? resource.title : null, null),
            canvasMode: this.resolveNullableString(resource != null ? resource.canvasMode : null) || "preview",
            compileOptions: cloneValue(resource != null ? resource.compileOptions : null),
            previewData: cloneValue(resource != null ? resource.previewData : null),
            annotationsJson: cloneValue(resource != null ? resource.annotationsJson : null)
        };
    }

    buildNotes(resource) {
        let compileKeys = this.getObjectSize(resource != null ? resource.compileOptions : null);
        let previewKeys = this.getObjectSize(resource != null ? resource.previewData : null);
        let annotationKeys = this.getObjectSize(resource != null ? resource.annotationsJson : null);
        let canvasMode = this.resolveNullableString(resource != null ? resource.canvasMode : null) || "preview";
        return "Canvas mode: " + canvasMode + ". Compile options: " + compileKeys + ". Preview data: " + previewKeys + ". Annotations: " + annotationKeys + ".";
    }

    getObjectSize(value) {
        if (value == null || typeof value !== "object") {
            return 0;
        }
        return Object.keys(value).length;
    }

    getSessionMeta(context = null) {
        let currentContext = context || this.getCurrentContext();
        if (currentContext == null || typeof currentContext.id !== "string") {
            return {};
        }

        let tabbedPane = this.getTabbedPane();
        let sessionManager = tabbedPane != null && typeof tabbedPane.getDocumentSessionManager === "function"
            ? tabbedPane.getDocumentSessionManager()
            : null;
        let session = sessionManager != null && typeof sessionManager.getSessionByContextId === "function"
            ? sessionManager.getSessionByContextId(currentContext.id)
            : null;
        return session != null && typeof session.getMeta === "function" && session.getMeta() != null
            ? session.getMeta()
            : {};
    }
}
