// Специализация готового компонента сохраняет управление с клавиатуры и мыши.
class ZoomControl extends Yoomount.components.Slider {
    constructor() {
        super({label: "Масштаб, %", min: 25, max: 200, step: 25, value: 100});
    }

    resetZoom() {
        this.setValue(100);
    }
}

const {ComponentFactory, PlatformBootstrap} = Yoomount.bootstrap;
const factory = new ComponentFactory({ZoomControl});
const bootstrap = new PlatformBootstrap({componentFactory: factory});
const {frame} = await bootstrap.start({
    layout: {children: [{
        component: "ZoomControl",
        role: "center",
        runtime: {pluginId: "Zoom", instanceId: "canvasZoom"}
    }]}
});

const [zoom] = frame.getChildComponents();
const reset = document.createElement("button");
reset.textContent = "Сбросить";
reset.onclick = () => zoom.resetZoom();
document.body.prepend(reset);
