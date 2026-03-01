import Container from "./Container";
import ContributionPanelCardUI from "./ui/ContributionPanelCardUI";

function cloneRows(rows) {
    if (!Array.isArray(rows)) {
        return [];
    }

    let result = [];
    for (let i = 0; i < rows.length; i++) {
        let row = rows[i];
        if (row == null || typeof row !== 'object') {
            continue;
        }

        let label = typeof row.label === 'string' ? row.label : '';
        let value = typeof row.value === 'string' ? row.value : String(row.value ?? '');
        if (label.length < 1 && value.length < 1) {
            continue;
        }

        result.push({
            label: label,
            value: value
        });
    }
    return result;
}

export default class ContributionPanelCard extends Container {

    constructor({title = '', subtitle = '', rows = []} = {}) {
        super();
        this.title = typeof title === 'string' ? title : '';
        this.subtitle = typeof subtitle === 'string' ? subtitle : '';
        this.rows = cloneRows(rows);
        this.setUI(ContributionPanelCardUI.createUi(this));
    }

    getName() {
        return 'ContributionPanelCard';
    }

    setTitle(title) {
        this.title = typeof title === 'string' ? title : '';
        this.transform(this);
    }

    getTitle() {
        return this.title;
    }

    setSubtitle(subtitle) {
        this.subtitle = typeof subtitle === 'string' ? subtitle : '';
        this.transform(this);
    }

    getSubtitle() {
        return this.subtitle;
    }

    setRows(rows) {
        this.rows = cloneRows(rows);
        this.transform(this);
    }

    getRows() {
        return cloneRows(this.rows);
    }

    transform() {
        if (this.ui != null && typeof this.ui.render === 'function') {
            this.ui.render(this);
        }
    }
}
