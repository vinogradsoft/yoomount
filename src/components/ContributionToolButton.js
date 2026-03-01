import Container from "./Container";
import ContributionToolButtonUI from "./ui/ContributionToolButtonUI";

export default class ContributionToolButton extends Container {

    constructor({label = '', description = '', disabled = false, actionHandler = null} = {}) {
        super();
        this.label = typeof label === 'string' ? label : '';
        this.description = typeof description === 'string' ? description : '';
        this.disabled = disabled === true;
        this.actionHandler = typeof actionHandler === 'function' ? actionHandler : null;
        this.setUI(ContributionToolButtonUI.createUi(this));
    }

    getName() {
        return 'ContributionToolButton';
    }

    setLabel(label) {
        this.label = typeof label === 'string' ? label : '';
        this.transform(this);
    }

    getLabel() {
        return this.label;
    }

    setDescription(description) {
        this.description = typeof description === 'string' ? description : '';
        this.transform(this);
    }

    getDescription() {
        return this.description;
    }

    setDisabled(disabled) {
        this.disabled = disabled === true;
        this.transform(this);
    }

    isDisabled() {
        return this.disabled === true;
    }

    setActionHandler(actionHandler) {
        this.actionHandler = typeof actionHandler === 'function' ? actionHandler : null;
        this.transform(this);
    }

    triggerAction() {
        if (this.isDisabled() || this.actionHandler == null) {
            return null;
        }
        return this.actionHandler(this);
    }

    transform() {
        if (this.ui != null && typeof this.ui.render === 'function') {
            this.ui.render(this);
        }
    }
}
