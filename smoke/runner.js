(function () {
    function safeStringify(value) {
        let seen = new WeakSet();
        return JSON.stringify(value, function (key, currentValue) {
            if (currentValue == null || typeof currentValue !== 'object') {
                return currentValue;
            }
            if (seen.has(currentValue)) {
                return '[Circular]';
            }
            seen.add(currentValue);
            return currentValue;
        }, 2);
    }

    function parseQuery() {
        let params = new URLSearchParams(window.location.search);
        let scenario = params.get('scenario');
        let suite = params.get('suite');
        let suites = window.__CH_SMOKE_SUITES__ || {};
        let names;

        if (scenario) {
            names = [scenario];
        } else if (suite) {
            names = Array.isArray(suites[suite]) ? suites[suite].slice() : [];
        } else {
            names = Array.isArray(window.__CH_SMOKE_DEFAULT_SUITE__) ? window.__CH_SMOKE_DEFAULT_SUITE__.slice() : [];
        }

        return {
            scenario: scenario,
            suite: suite,
            names: names
        };
    }

    async function runScenario(name) {
        let scenarios = window.__CH_SMOKE_SCENARIOS__ || {};
        let fn = scenarios[name];
        if (typeof fn !== 'function') {
            throw new Error('Unknown scenario "' + name + '"');
        }

        let startedAt = Date.now();
        let report = await fn();
        return {
            name: name,
            ok: !!(report && report.ok),
            durationMs: Date.now() - startedAt,
            report: report
        };
    }

    function writeResult(result) {
        let body = document.body;
        let statusNode = document.getElementById('smoke-status');
        let reportNode = document.getElementById('smoke-report');
        let status = result.ok ? 'ok' : 'fail';

        body.setAttribute('data-smoke-status', status);
        if (statusNode) {
            statusNode.textContent = status;
        }
        if (reportNode) {
            reportNode.textContent = safeStringify(result);
        }

        window.__CH_SMOKE_RESULT__ = result;
    }

    async function main() {
        let query = parseQuery();
        let results = [];
        let hasSelectedScenarios = query.names.length > 0;

        for (let i = 0; i < query.names.length; i++) {
            let name = query.names[i];
            try {
                let item = await runScenario(name);
                results.push(item);
            } catch (error) {
                results.push({
                    name: name,
                    ok: false,
                    error: String(error && error.stack ? error.stack : error)
                });
            }
        }

        let result = {
            scenario: query.scenario,
            suite: query.suite,
            ok: hasSelectedScenarios && results.every(function (item) {
                return item.ok === true;
            }),
            results: results
        };

        if (!hasSelectedScenarios) {
            let selectionKind = query.scenario ? 'scenario' : (query.suite ? 'suite' : 'default suite');
            let selectionValue = query.scenario || query.suite || '(default)';
            result.error = 'No smoke scenarios selected for ' + selectionKind + ' "' + selectionValue + '".';
        }

        writeResult(result);
    }

    window.addEventListener('load', function () {
        setTimeout(function () {
            main();
        }, 0);
    });
})();
