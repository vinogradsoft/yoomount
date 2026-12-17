class WeatherPanel extends Yoomount.bus.DomBoundExternalPlugin {
    constructor({pluginId, instanceId, manifest}) {
        super({
            pluginId, instanceId, transport: manifest.transport,
            html: `<section class="console">
                <div class="modes">
                    <label><input type="radio" name="mode" value="reading" checked> Снять показание <code>command → fact</code></label>
                    <label><input type="radio" name="mode" value="signal"> Подать сигнал <code>event</code></label>
                </div>
                <div class="stations"></div>
            </section>`
        });
        this.stations = manifest.config.defaults.stations;
    }

    onMount(element) {
        const list = element.querySelector(".stations");
        for (const station of this.stations) {
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.station = station.id;
            button.innerHTML = '<span class="landscape" aria-hidden="true"></span><strong></strong><code></code>';
            button.querySelector("strong").textContent = station.label;
            button.querySelector("code").textContent = station.room;
            button.onclick = () => {
                for (const other of list.children) other.classList.toggle("selected", other === button);
                this.selectStation(station, element.querySelector('[value="signal"]').checked);
            };
            list.append(button);
        }
    }

    onUnmount(element) {
        element.querySelector(".stations").replaceChildren();
    }

    selectStation({id, room}, signal) {
        if (signal) {
            this.send("SIGNAL_SENT", {}, {room});
        } else {
            const target = {pluginId: "Station", instanceId: id};
            this.sendCommandTo(target, "TAKE_READING", {}, {room});
        }
    }
}

window.WeatherPanel = {createPlugin: context => new WeatherPanel(context)};
