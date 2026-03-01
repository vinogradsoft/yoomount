export default class PlanningRemoteAdapter {

    constructor({requestPlan = null} = {}) {
        this.requestPlanHandler = null;
        this.setRequestPlanHandler(requestPlan);
    }

    setRequestPlanHandler(requestPlanHandler) {
        this.requestPlanHandler = typeof requestPlanHandler === "function" ? requestPlanHandler : null;
    }

    getRequestPlanHandler() {
        return this.requestPlanHandler;
    }

    requestPlan(request, input = {}, plugin = null) {
        let handler = this.getRequestPlanHandler();
        if (typeof handler !== "function") {
            return Promise.reject(new Error("PlanningRemoteAdapter requestPlan handler is not configured"));
        }
        return Promise.resolve(handler(request, input, plugin));
    }
}
