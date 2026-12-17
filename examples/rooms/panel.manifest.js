export const stations = [
    {id: "port", label: "Порт", room: "weather.north.port"},
    {id: "peak", label: "Перевал", room: "weather.north.peak"},
    {id: "bay", label: "Бухта", room: "weather.south.bay"}
];

export default {
    identity: {id: "WeatherPanel", version: "1.0.0", title: "Метеостанции"},
    runtime: {visual: true, singleton: true, supportedProfiles: ["dom-bound"]},
    config: {defaults: {stations}},
    transport: {
        publish: {
            TAKE_READING: {family: "command"},
            SIGNAL_SENT: {family: "event"}
        }
    }
};
