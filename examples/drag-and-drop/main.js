const files = {
    component: "FileDropZone",
    role: "center",
    state: {multiple: true, accept: [".txt", ".md"], maxSizeBytes: 1024 * 1024}
};

await Yoomount.app.startYoomountApp({layout: {children: [files]}});
