const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const {spawn} = require('child_process');

function logStep(label, value) {
    let suffix = value == null ? '' : ' ' + JSON.stringify(value);
    process.stderr.write('[real-drag] ' + label + suffix + '\n');
}

function parseArgs(argv) {
    let args = {
        chromePath: process.env.CHROME_BIN || 'google-chrome',
        scenario: null,
        suite: 'dnd2-current'
    };

    for (let i = 0; i < argv.length; i++) {
        let value = argv[i];
        if (value === '--chrome' && typeof argv[i + 1] === 'string') {
            args.chromePath = argv[i + 1];
            i += 1;
            continue;
        }
        if (value === '--scenario' && typeof argv[i + 1] === 'string') {
            args.scenario = argv[i + 1];
            args.suite = null;
            i += 1;
            continue;
        }
        if (value === '--suite' && typeof argv[i + 1] === 'string') {
            args.suite = argv[i + 1];
            args.scenario = null;
            i += 1;
        }
    }

    return args;
}

function getMimeType(filePath) {
    let ext = path.extname(filePath).toLowerCase();
    if (ext === '.html') {
        return 'text/html; charset=utf-8';
    }
    if (ext === '.js') {
        return 'application/javascript; charset=utf-8';
    }
    if (ext === '.css') {
        return 'text/css; charset=utf-8';
    }
    if (ext === '.json') {
        return 'application/json; charset=utf-8';
    }
    if (ext === '.svg') {
        return 'image/svg+xml';
    }
    return 'application/octet-stream';
}

function resolvePath(rootDir, requestUrl) {
    let requestPath = decodeURIComponent(new URL(requestUrl, 'http://127.0.0.1').pathname);
    let relativePath = requestPath === '/' ? '/smoke/runner.html' : requestPath;
    let filePath = path.normalize(path.join(rootDir, relativePath));
    if (!filePath.startsWith(rootDir)) {
        return null;
    }
    return filePath;
}

function createStaticServer(rootDir) {
    let server = http.createServer(function (req, res) {
        let filePath = resolvePath(rootDir, req.url || '/');
        if (filePath == null) {
            res.writeHead(403);
            res.end('Forbidden');
            return;
        }

        fs.readFile(filePath, function (error, data) {
            if (error) {
                res.writeHead(404);
                res.end('Not found');
                return;
            }

            res.writeHead(200, {
                'Content-Type': getMimeType(filePath),
                'Cache-Control': 'no-store'
            });
            res.end(data);
        });
    });

    return new Promise(function (resolve, reject) {
        server.on('error', reject);
        server.listen(0, '127.0.0.1', function () {
            let address = server.address();
            resolve({
                server: server,
                origin: 'http://127.0.0.1:' + address.port
            });
        });
    });
}

function waitFor(fn, {timeoutMs = 10000, intervalMs = 50, label = 'condition'} = {}) {
    let startedAt = Date.now();

    return new Promise(function (resolve, reject) {
        let tick = async function () {
            try {
                let result = await fn();
                if (result) {
                    resolve(result);
                    return;
                }
            } catch (error) {
                reject(error);
                return;
            }

            if (Date.now() - startedAt >= timeoutMs) {
                reject(new Error('Timeout while waiting for ' + label));
                return;
            }

            setTimeout(tick, intervalMs);
        };

        tick();
    });
}

function parseBrowserWebSocketUrl(chunk) {
    let match = String(chunk).match(/DevTools listening on (ws:\/\/[^\s]+)/);
    return match ? match[1] : null;
}

function launchChrome(chromePath, url) {
    let userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yoomount-real-drag-'));
    let args = [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--disable-sync',
        '--disable-dev-shm-usage',
        '--hide-scrollbars',
        '--mute-audio',
        '--remote-debugging-port=0',
        '--window-size=1440,1024',
        '--user-data-dir=' + userDataDir,
        url
    ];

    return new Promise(function (resolve, reject) {
        let child = spawn(chromePath, args, {
            stdio: ['ignore', 'ignore', 'pipe']
        });
        let stderr = '';
        let settled = false;

        child.stderr.on('data', function (chunk) {
            let text = chunk.toString();
            stderr += text;
            let browserWsUrl = parseBrowserWebSocketUrl(text);
            if (settled || browserWsUrl == null) {
                return;
            }
            settled = true;
            resolve({
                child: child,
                stderr: stderr,
                userDataDir: userDataDir,
                browserWsUrl: browserWsUrl
            });
        });

        child.on('error', function (error) {
            if (!settled) {
                settled = true;
                fs.rmSync(userDataDir, {recursive: true, force: true});
                reject(error);
            }
        });

        child.on('exit', function (code) {
            if (!settled) {
                settled = true;
                fs.rmSync(userDataDir, {recursive: true, force: true});
                reject(new Error('Chrome exited before CDP was ready: ' + code + '\n' + stderr));
            }
        });
    });
}

function cleanupChrome(chromeRef) {
    if (!chromeRef) {
        return Promise.resolve();
    }

    return new Promise(function (resolve) {
        let done = function () {
            fs.rmSync(chromeRef.userDataDir, {recursive: true, force: true});
            resolve();
        };

        chromeRef.child.once('close', done);
        chromeRef.child.kill('SIGTERM');
        setTimeout(function () {
            if (!chromeRef.child.killed) {
                chromeRef.child.kill('SIGKILL');
            }
        }, 1000);
    });
}

async function getTargetWebSocketUrl(browserWsUrl, targetUrl) {
    let browserUrl = new URL(browserWsUrl);
    let origin = 'http://' + browserUrl.host;

    return waitFor(async function () {
        let response = await fetch(origin + '/json/list');
        let targets = await response.json();
        let item = targets.find(function (candidate) {
            return typeof candidate.url === 'string' && candidate.url.indexOf(targetUrl) === 0;
        });
        return item ? item.webSocketDebuggerUrl : null;
    }, {
        timeoutMs: 10000,
        label: 'page target websocket url'
    });
}

class CdpClient {

    constructor(wsUrl) {
        this.wsUrl = wsUrl;
        this.ws = null;
        this.id = 0;
        this.pending = new Map();
        this.eventWaiters = new Map();
        this.runtimeExceptions = [];
        this.consoleErrors = [];
    }

    connect() {
        return new Promise((resolve, reject) => {
            let ws = new WebSocket(this.wsUrl);
            this.ws = ws;

            ws.addEventListener('open', () => {
                resolve();
            });

            ws.addEventListener('message', (event) => {
                this.onMessage(event.data);
            });

            ws.addEventListener('error', (error) => {
                reject(error);
            });

            ws.addEventListener('close', () => {
                this.rejectPending(new Error('CDP socket closed'));
            });
        });
    }

    close() {
        if (this.ws != null) {
            this.ws.close();
            this.ws = null;
        }
    }

    rejectPending(error) {
        this.pending.forEach(function (entry) {
            entry.reject(error);
        });
        this.pending.clear();
    }

    onMessage(raw) {
        let payload = JSON.parse(raw);
        if (payload.id != null) {
            let pending = this.pending.get(payload.id);
            if (!pending) {
                return;
            }
            this.pending.delete(payload.id);
            if (payload.error) {
                pending.reject(new Error(payload.error.message || 'CDP error'));
                return;
            }
            pending.resolve(payload.result || {});
            return;
        }

        if (payload.method === 'Runtime.exceptionThrown') {
            this.runtimeExceptions.push(payload.params || {});
        }
        if (payload.method === 'Runtime.consoleAPICalled' &&
            payload.params != null &&
            payload.params.type === 'error') {
            this.consoleErrors.push(payload.params || {});
        }

        let waiters = this.eventWaiters.get(payload.method);
        if (!Array.isArray(waiters) || waiters.length === 0) {
            return;
        }

        for (let i = 0; i < waiters.length; i++) {
            let waiter = waiters[i];
            if (waiter.done) {
                continue;
            }
            try {
                if (waiter.predicate(payload.params || {})) {
                    waiter.done = true;
                    waiter.resolve(payload.params || {});
                }
            } catch (error) {
                waiter.done = true;
                waiter.reject(error);
            }
        }

        this.eventWaiters.set(payload.method, waiters.filter(function (waiter) {
            return waiter.done !== true;
        }));
    }

    send(method, params = {}) {
        let id = ++this.id;

        return new Promise((resolve, reject) => {
            this.pending.set(id, {resolve, reject});
            this.ws.send(JSON.stringify({
                id: id,
                method: method,
                params: params
            }));
        });
    }

    waitForEvent(method, predicate = function () {
        return true;
    }, timeoutMs = 5000) {
        return new Promise((resolve, reject) => {
            let waiters = this.eventWaiters.get(method);
            if (!Array.isArray(waiters)) {
                waiters = [];
                this.eventWaiters.set(method, waiters);
            }

            let waiter = {
                predicate: predicate,
                resolve: resolve,
                reject: reject,
                done: false
            };
            waiters.push(waiter);

            setTimeout(() => {
                if (waiter.done) {
                    return;
                }
                waiter.done = true;
                reject(new Error('Timeout while waiting for CDP event ' + method));
            }, timeoutMs);
        });
    }
}

function summarizeRuntimeException(params = {}) {
    let details = params.exceptionDetails != null && typeof params.exceptionDetails === 'object'
        ? params.exceptionDetails
        : {};
    let exception = details.exception != null && typeof details.exception === 'object'
        ? details.exception
        : {};
    return {
        text: typeof details.text === 'string' ? details.text : null,
        description: typeof exception.description === 'string'
            ? exception.description
            : (typeof exception.value === 'string' ? exception.value : null),
        url: typeof details.url === 'string' ? details.url : null,
        lineNumber: Number.isInteger(details.lineNumber) ? details.lineNumber : null,
        columnNumber: Number.isInteger(details.columnNumber) ? details.columnNumber : null
    };
}

function summarizeConsoleError(params = {}) {
    let args = Array.isArray(params.args) ? params.args : [];
    return {
        type: typeof params.type === 'string' ? params.type : null,
        text: args.map(function (arg) {
            if (arg == null || typeof arg !== 'object') {
                return '';
            }
            if (typeof arg.value === 'string') {
                return arg.value;
            }
            if (typeof arg.description === 'string') {
                return arg.description;
            }
            return '';
        }).filter(function (value) {
            return value.length > 0;
        }).join(' ')
    };
}

function summarizeRuntimeExceptions(items) {
    return Array.isArray(items) ? items.map(summarizeRuntimeException) : [];
}

function isSuppressedMonacoCancellationRuntimeException(item = {}) {
    let text = typeof item.text === 'string' ? item.text : '';
    let description = typeof item.description === 'string' ? item.description : '';
    let url = typeof item.url === 'string' ? item.url : '';
    return text === 'Uncaught (in promise)' &&
        description.indexOf('Canceled: Canceled') !== -1 &&
        description.indexOf('.cancel') !== -1 &&
        description.indexOf('.dispose') !== -1 &&
        (url.indexOf('/dist/dev-monaco-plugin.js') !== -1 ||
            description.indexOf('/dist/dev-monaco-plugin.js') !== -1);
}

function filterUnexpectedRuntimeExceptions(items) {
    return Array.isArray(items)
        ? items.filter(function (item) {
            return !isSuppressedMonacoCancellationRuntimeException(item);
        })
        : [];
}

function summarizeConsoleErrors(items) {
    return Array.isArray(items) ? items.map(summarizeConsoleError) : [];
}

async function evaluateValue(client, expression) {
    let result = await client.send('Runtime.evaluate', {
        expression: expression,
        returnByValue: true,
        awaitPromise: true
    });

    if (result.exceptionDetails) {
        let exception = result.exceptionDetails.exception;
        let message = exception != null && typeof exception.description === 'string'
            ? exception.description
            : result.exceptionDetails.text || 'Runtime evaluation failed';
        throw new Error(message);
    }

    return result.result ? result.result.value : undefined;
}

function escapeForEvaluate(value) {
    return JSON.stringify(value);
}

function dispatchMouse(client, type, x, y, extra = {}) {
    return client.send('Input.dispatchMouseEvent', Object.assign({
        type: type,
        x: x,
        y: y
    }, extra));
}

const DND2_SCENARIO_CONTRACTS = {
    't10-real-dnd2-palettes-reorder-fixture': {
        expectedLabels: ['Palette 5', 'Palette 1', 'Palette 2', 'Palette 3', 'Palette 4'],
        expectedPreviewIndex: 0
    },
    't10-real-dnd2-palettes-reject-then-reorder-fixture': {
        expectedLabels: ['Palette 1', 'Palette 2', 'Palette 5', 'Palette 3', 'Palette 4'],
        expectedPreviewIndex: 2,
        expectForbiddenPreviewRecovery: true
    },
    't10-real-dnd2-palettes-reject-end-then-reorder-fixture': {
        expectedLabels: ['Palette 2', 'Palette 3', 'Palette 4', 'Palette 1', 'Palette 5'],
        expectedPreviewIndex: 3,
        expectForbiddenPreviewRecovery: true
    },
    't10-real-dnd2-palettes-transfer-fixture': {
        expectedLabels: [
            'source:Palette 1',
            'source:Palette 2',
            'source:Palette 3',
            'source:Palette 4',
            'target:Palette 5',
            'target:Target Palette 1',
            'target:Target Palette 2'
        ],
        expectedPreviewIndex: 0
    },
    't10-real-dnd2-dock-area-transfer-fixture': {
        expectedLabels: ['left:Instruments', 'left:Palettes'],
        expectedPreviewIndex: 1
    },
    't10-real-dnd2-dock-area-empty-transfer-fixture': {
        expectedLabels: ['left:Palettes'],
        expectedPreviewIndex: 0
    },
    't10-real-dnd2-dock-area-empty-right-transfer-fixture': {
        expectedLabels: ['right:Palettes'],
        expectedPreviewIndex: 0
    },
    't10-real-dnd2-horizontal-strip-reorder-fixture': {
        expectedLabels: ['Echo', 'Alpha', 'Bravo', 'Charlie', 'Delta'],
        expectedPreviewIndex: 0
    },
    't10-real-dnd2-horizontal-strip-reject-then-reorder-fixture': {
        expectedLabels: ['Alpha', 'Bravo', 'Echo', 'Charlie', 'Delta'],
        expectedPreviewIndex: 2,
        expectForbiddenPreviewRecovery: true
    },
    't10-real-dnd2-horizontal-strip-reject-end-then-reorder-fixture': {
        expectedLabels: ['Bravo', 'Charlie', 'Delta', 'Alpha', 'Echo'],
        expectedPreviewIndex: 3,
        expectForbiddenPreviewRecovery: true
    },
    't10-real-dnd2-horizontal-strip-transfer-fixture': {
        expectedLabels: [
            'source:Alpha',
            'source:Bravo',
            'source:Charlie',
            'source:Delta',
            'target:Echo',
            'target:Target Alpha',
            'target:Target Bravo'
        ],
        expectedPreviewIndex: 0
    },
    't10-real-dnd2-horizontal-strip-empty-transfer-fixture': {
        expectedLabels: [
            'source:Alpha',
            'source:Bravo',
            'source:Charlie',
            'source:Delta',
            'target:Echo'
        ],
        expectedPreviewIndex: 0
    },
    't10-real-dnd2-tab-reorder-fixture': {
        expectedLabels: ['Tab 3', 'Tab 1', 'Tab 2'],
        expectedPreviewIndex: 0
    },
    't10-real-dnd2-tab-group-transfer-fixture': {
        expectedLabels: [
            'workspace:Bravo',
            'preview:Alpha',
            'preview:Preview'
        ],
        expectedPreviewIndex: 0
    },
    't10-real-dnd2-tab-group-overflow-transfer-fixture': {
        expectedLabels: [
            'workspace:Bravo',
            'preview:Target 1',
            'preview:Target 2',
            'preview:Target 3',
            'preview:Target 4',
            'preview:Target 5',
            'preview:Alpha',
            'preview:Target 6',
            'preview:Target 7',
            'preview:Target 8',
            'preview:Target 9',
            'preview:Target 10'
        ],
        expectedPreviewIndex: 5,
        expectTabGroupOverflowAnchor: true
    },
    't10-real-dnd2-tab-new-group-transfer-fixture': {
        expectedLabels: [
            'left:Alpha',
            'left:Bravo',
            'workspace:Charlie',
            'preview:Preview'
        ],
        expectedPreviewIndex: 1
    },
    't10-real-dnd2-tab-nested-group-transfer-fixture': {
        expectedLabels: [
            'workspace:Bravo',
            'lower:Alpha',
            'lower:Notes',
            'preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['workspace', 'preview'],
        expectNestedGroupTransferIntegrity: true
    },
    't10-real-dnd2-tab-dnd-created-nested-group-transfer-fixture': {
        expectedLabels: [
            'workspace:Charlie',
            'lower:Alpha',
            'lower:Bravo',
            'preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['workspace', 'preview'],
        expectNestedGroupTransferIntegrity: true
    },
    't10-real-dnd2-tab-runtime-dnd-created-nested-group-transfer-fixture': {
        expectedLabels: [
            'workspace:Runtime Charlie',
            'lower:Runtime Alpha',
            'lower:Runtime Bravo',
            'preview:present'
        ],
        expectedPreviewIndex: 1,
        expectNestedGroupTransferIntegrity: true,
        expectSingleOverflowTriggerPerGroup: true
    },
    't10-real-dnd2-tab-runtime-dnd-created-nested-group-roundtrip-fixture': {
        expectedLabels: [
            'workspace:Runtime Charlie',
            'workspace:Runtime Alpha',
            'lower:Runtime Bravo',
            'preview:present'
        ],
        expectedPreviewIndex: 2,
        expectNestedGroupTransferIntegrity: true,
        expectSingleOverflowTriggerPerGroup: true
    },
    't10-real-dnd2-tab-nested-workspace-split-drop-fixture': {
        expectedLabels: [
            'workspace:Bravo',
            'lower:Alpha',
            'lower-split:Notes',
            'preview:Preview'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['workspace', 'preview'],
        expectNestedGroupTransferIntegrity: true
    },
    't10-real-dnd2-tab-nested-workspace-split-roundtrip-fixture': {
        expectedLabels: [
            'workspace:Bravo',
            'lower:Alpha',
            'lower:Notes',
            'preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['workspace', 'preview'],
        expectNestedVerticalSplitRoundtripIntegrity: true
    },
    't10-real-dnd2-tab-nested-workspace-split-size-collision-fixture': {
        expectedLabels: [
            'source:Markdown',
            'target:Preview',
            'moved:Notes',
            'sibling:Overview'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['start', 'end', 'end-split'],
        expectNestedSplitSizeCollisionIntegrity: true
    },
    't10-real-dnd2-tab-nested-workspace-horizontal-split-drop-fixture': {
        expectedLabels: [
            'workspace:Charlie',
            'right:Bravo',
            'lower:Alpha',
            'preview:Preview'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['workspace', 'preview'],
        expectNestedGroupTransferIntegrity: true,
        expectNestedHorizontalSplitIntegrity: true
    },
    't10-real-dnd2-tab-nested-workspace-mixed-transfer-fixture': {
        expectedLabels: [
            'workspace:Charlie',
            'right:Bravo',
            'right:Alpha',
            'preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['workspace', 'preview'],
        expectNestedMixedTransferIntegrity: true
    },
    't10-real-dnd2-tab-nested-workspace-horizontal-split-roundtrip-fixture': {
        expectedLabels: [
            'workspace:Charlie',
            'workspace:Bravo',
            'lower:Alpha',
            'preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['workspace', 'preview'],
        expectNestedHorizontalSplitRoundtripIntegrity: true
    },
    't10-real-dnd2-tab-workspace-split-drop-fixture': {
        expectedLabels: [
            'workspace:Bravo',
            'workspace-split:Alpha',
            'preview:Preview'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['workspace', 'workspace-split', 'preview']
    },
    't10-real-dnd2-tab-workspace-shield-split-drop-fixture': {
        expectedLabels: [
            'workspace:Bravo',
            'workspace-split:Alpha',
            'preview:Preview'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['workspace', 'workspace-split', 'preview'],
        expectWorkspaceShield: true
    },
    't10-real-dnd2-tab-workspace-vertical-split-drop-fixture': {
        expectedLabels: [
            'workspace:Bravo',
            'workspace-split:Alpha',
            'preview:Preview'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['workspace', 'workspace-split', 'preview']
    },
    't10-real-dnd2-tab-workspace-vertical-split-transfer-fixture': {
        expectedLabels: [
            'workspace-split:Alpha',
            'workspace-split:Bravo',
            'preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['workspace-split', 'preview'],
        expectWorkspaceParentRemoved: true
    },
    't10-real-dnd2-tab-workspace-cross-group-split-drop-fixture': {
        expectedLabels: [
            'workspace:Bravo',
            'preview:Preview',
            'preview-split:Alpha'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['workspace', 'preview', 'preview-split']
    },
    't10-real-dnd2-tab-new-group-sequential-transfer-fixture': {
        expectedLabels: [
            'left:Alpha',
            'left:Bravo',
            'left:Charlie',
            'preview:Preview'
        ],
        expectedPreviewIndex: 2,
        expectedPaneIds: ['left', 'preview'],
        expectSequentialNewGroupTransferIntegrity: true
    },
    't10-real-dnd2-tab-split-clone-transfer-fixture': {
        expectedLabels: [
            'workspace:Alpha',
            'workspace:Bravo',
            'preview:Preview',
            'preview:Alpha'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['workspace', 'preview'],
        expectSplitCloneHostIntegrity: true
    },
    't10-real-dnd2-tab-duplicate-split-clone-transfer-fixture': {
        expectedLabels: [
            'workspace:Alpha',
            'workspace:Bravo',
            'preview:ctx-preview:Preview',
            'preview:ctx-alpha-existing-split:Alpha'
        ],
        expectedPreviewIndex: 2,
        expectedPaneIds: ['workspace', 'preview'],
        expectDuplicateSplitCloneHostIntegrity: true
    },
    't10-real-dnd2-tab-split-clone-non-empty-source-transfer-fixture': {
        expectedLabels: [
            'workspace:Alpha',
            'workspace:Bravo',
            'split:Delta',
            'preview:Preview',
            'preview:Alpha'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['workspace', 'workspace-split', 'preview'],
        expectSplitCloneNonEmptySourceIntegrity: true
    },
    't10-real-dnd2-tab-split-clone-transfer-then-new-group-fixture': {
        expectedLabels: [
            'left:Bravo',
            'left-split:Alpha',
            'workspace:Alpha',
            'preview:Preview'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['left', 'left-split', 'workspace', 'preview'],
        expectSplitCloneRoundtripNewGroupIntegrity: true
    },
    't10-real-dnd2-monaco-split-clone-transfer-then-new-group-fixture': {
        expectedLabels: [
            'left:Bravo',
            'left-split:Markdown',
            'start:Markdown',
            'end:Preview',
            'end:Notes'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['left', 'left-split', 'start', 'end'],
        expectMonacoSplitCloneRoundtripNewGroupIntegrity: true,
        expectNoUnexpectedRuntimeExceptions: true
    },
    't10-real-dnd2-monaco-repeated-new-group-fixture': {
        expectedLabels: [
            'start:Bravo',
            'start-split-split:Markdown',
            'end:Preview',
            'end:Notes'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['start', 'start-split-split', 'end'],
        expectMonacoRepeatedNewGroupIntegrity: true,
        expectNoUnexpectedRuntimeExceptions: true
    },
    't10-real-dnd2-monaco-repeated-new-group-after-preview-close-fixture': {
        expectedLabels: [
            'start:Bravo',
            'start-split-split:Markdown'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['start', 'start-split-split'],
        expectMonacoRepeatedNewGroupIntegrity: true,
        expectMonacoRepeatedPreviewRemoved: true,
        expectNoUnexpectedRuntimeExceptions: true
    },
    't10-real-dnd2-tab-return-split-clone-to-source-fixture': {
        expectedLabels: [
            'workspace:ctx-alpha:Alpha',
            'workspace:ctx-bravo:Bravo',
            'preview:ctx-preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['workspace', 'preview'],
        expectReturnSplitCloneCloseIntegrity: true
    },
    't10-real-dnd2-tab-original-to-split-clone-duplicate-fixture': {
        expectedLabels: [
            'workspace:ctx-bravo:Bravo',
            'preview:ctx-alpha-split:Alpha',
            'preview:ctx-preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['workspace', 'preview'],
        expectOriginalToSplitCloneCloseIntegrity: true
    },
    't10-real-dnd2-tab-original-only-to-split-clone-duplicate-fixture': {
        expectedLabels: [
            'preview:ctx-alpha-split:Alpha',
            'preview:ctx-preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['preview'],
        expectWorkspaceParentRemoved: true,
        expectOriginalToSplitCloneRemoveSourceIntegrity: true
    },
    't10-real-dnd2-tab-empty-middle-group-transfer-fixture': {
        expectedLabels: [
            'left:Left',
            'left:Alpha',
            'preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['left', 'preview'],
        expectWorkspaceParentRemoved: true,
        expectPaneParentIntegrity: true
    },
    't10-real-dnd2-tab-non-empty-middle-group-transfer-fixture': {
        expectedLabels: [
            'left:Left',
            'left:Alpha',
            'workspace:Bravo',
            'preview:Preview'
        ],
        expectedPreviewIndex: 1,
        expectedPaneIds: ['left', 'workspace', 'preview'],
        expectNonEmptySourceTransferIntegrity: true
    },
    't10-real-dnd2-tab-empty-target-group-transfer-fixture': {
        expectedLabels: [
            'left:Alpha',
            'workspace:Bravo',
            'preview:Preview'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['left', 'workspace', 'preview'],
        expectNonEmptySourceTransferIntegrity: true
    },
    't10-real-dnd2-tab-emptied-target-group-transfer-fixture': {
        expectedLabels: [
            'left:Alpha',
            'workspace:Bravo',
            'preview:Preview'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['left', 'workspace', 'preview'],
        expectNonEmptySourceTransferIntegrity: true,
        expectEmptiedTargetTransferIntegrity: true
    },
    't10-real-dnd2-tab-last-source-to-emptied-target-group-transfer-fixture': {
        expectedLabels: [
            'left:Alpha',
            'preview:Preview'
        ],
        expectedPreviewIndex: 0,
        expectedPaneIds: ['left', 'preview'],
        expectLastSourceEmptiedTargetTransferIntegrity: true
    }
};

const REAL_DRAG_SUITES = {
    'dnd2-current': Object.keys(DND2_SCENARIO_CONTRACTS)
};

REAL_DRAG_SUITES.dnd2 = REAL_DRAG_SUITES['dnd2-current'];

function getDnd2ScenarioContract(scenario) {
    return Object.prototype.hasOwnProperty.call(DND2_SCENARIO_CONTRACTS, scenario)
        ? DND2_SCENARIO_CONTRACTS[scenario]
        : null;
}

function isDnd2Scenario(scenario) {
    return getDnd2ScenarioContract(scenario) != null;
}

function getDnd2ExpectedLabels(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && Array.isArray(contract.expectedLabels)
        ? contract.expectedLabels
        : [];
}

function getDnd2ExpectedPreviewIndex(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && Number.isInteger(contract.expectedPreviewIndex)
        ? contract.expectedPreviewIndex
        : 0;
}

function expectsDnd2ForbiddenPreviewRecovery(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectForbiddenPreviewRecovery === true;
}

function expectsDnd2TabGroupOverflowAnchor(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectTabGroupOverflowAnchor === true;
}

function getDnd2ExpectedPaneIds(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && Array.isArray(contract.expectedPaneIds)
        ? contract.expectedPaneIds
        : null;
}

function expectsDnd2WorkspaceParentRemoved(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectWorkspaceParentRemoved === true;
}

function expectsDnd2PaneParentIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectPaneParentIntegrity === true;
}

function expectsDnd2NestedGroupTransferIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectNestedGroupTransferIntegrity === true;
}

function expectsDnd2NestedHorizontalSplitIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectNestedHorizontalSplitIntegrity === true;
}

function expectsDnd2NestedVerticalSplitRoundtripIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectNestedVerticalSplitRoundtripIntegrity === true;
}

function expectsDnd2NestedSplitSizeCollisionIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectNestedSplitSizeCollisionIntegrity === true;
}

function expectsDnd2NestedMixedTransferIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectNestedMixedTransferIntegrity === true;
}

function expectsDnd2NestedHorizontalSplitRoundtripIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectNestedHorizontalSplitRoundtripIntegrity === true;
}

function expectsDnd2SingleOverflowTriggerPerGroup(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectSingleOverflowTriggerPerGroup === true;
}

function expectsDnd2NonEmptySourceTransferIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectNonEmptySourceTransferIntegrity === true;
}

function expectsDnd2EmptiedTargetTransferIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectEmptiedTargetTransferIntegrity === true;
}

function expectsDnd2LastSourceEmptiedTargetTransferIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectLastSourceEmptiedTargetTransferIntegrity === true;
}

function expectsDnd2SequentialNewGroupTransferIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectSequentialNewGroupTransferIntegrity === true;
}

function expectsDnd2SplitCloneHostIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectSplitCloneHostIntegrity === true;
}

function expectsDnd2DuplicateSplitCloneHostIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectDuplicateSplitCloneHostIntegrity === true;
}

function expectsDnd2SplitCloneNonEmptySourceIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectSplitCloneNonEmptySourceIntegrity === true;
}

function expectsDnd2SplitCloneRoundtripNewGroupIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectSplitCloneRoundtripNewGroupIntegrity === true;
}

function expectsDnd2MonacoSplitCloneRoundtripNewGroupIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectMonacoSplitCloneRoundtripNewGroupIntegrity === true;
}

function expectsDnd2MonacoRepeatedNewGroupIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectMonacoRepeatedNewGroupIntegrity === true;
}

function expectsDnd2MonacoRepeatedPreviewRemoved(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectMonacoRepeatedPreviewRemoved === true;
}

function expectsNoUnexpectedRuntimeExceptions(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectNoUnexpectedRuntimeExceptions === true;
}

function expectsDnd2WorkspaceShield(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectWorkspaceShield === true;
}

function expectsDnd2ReturnSplitCloneCloseIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectReturnSplitCloneCloseIntegrity === true;
}

function expectsDnd2OriginalToSplitCloneCloseIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectOriginalToSplitCloneCloseIntegrity === true;
}

function expectsDnd2OriginalToSplitCloneRemoveSourceIntegrity(scenario) {
    let contract = getDnd2ScenarioContract(scenario);
    return contract != null && contract.expectOriginalToSplitCloneRemoveSourceIntegrity === true;
}

function labelsEqual(actual, expected) {
    if (!Array.isArray(actual) || !Array.isArray(expected) || actual.length !== expected.length) {
        return false;
    }

    for (let i = 0; i < expected.length; i++) {
        if (actual[i] !== expected[i]) {
            return false;
        }
    }
    return true;
}

function resolveScenarioNames(args) {
    if (args.suite == null) {
        return [args.scenario];
    }

    let scenarios = REAL_DRAG_SUITES[args.suite];
    if (!Array.isArray(scenarios) || scenarios.length < 1) {
        throw new Error('Unknown real drag suite "' + args.suite + '"');
    }
    return scenarios.slice();
}

function isStartReportReady(scenario, report) {
    if (report == null || report.body == null || report.body.active !== true) {
        return false;
    }
    if (!isDnd2Scenario(scenario)) {
        return true;
    }
    return report.overlay != null && report.overlay.visible === true;
}

function isFinalReportReady(scenario, report) {
    if (report == null) {
        return false;
    }

    if (isDnd2Scenario(scenario)) {
        return labelsEqual(report.labels, getDnd2ExpectedLabels(scenario)) &&
            report.body != null &&
            report.body.active === false &&
            report.overlay != null &&
            report.overlay.visible === false;
    }

    return false;
}

function isStepFinalReportReady(scenario, report, isFinalStep) {
    if (isFinalStep) {
        return isFinalReportReady(scenario, report);
    }

    if (report == null || !isDnd2Scenario(scenario)) {
        return false;
    }

    return report.body != null &&
        report.body.active === false &&
        report.overlay != null &&
        report.overlay.visible === false;
}

function isSuccessfulResult(scenario, result) {
    let report = result.report;
    let commonStartOk =
        report.mouseStarted === true &&
        report.start.tabCount >= 0 &&
        report.start.body.active === true &&
        report.start.overlay.visible === true &&
        (report.start.overlay.positionMode === 'cursor' || report.start.overlay.positionMode === 'source') &&
        report.afterDrop.body.active === false &&
        report.afterDrop.overlay.visible === false;

    if (!commonStartOk) {
        return false;
    }

    if (isDnd2Scenario(scenario)) {
        let forbidden = report.extraReports != null ? report.extraReports.forbidden : null;
        let forbiddenOk = !expectsDnd2ForbiddenPreviewRecovery(scenario) ||
            (forbidden != null &&
                forbidden.body != null &&
                forbidden.body.accept === false &&
                forbidden.body.reject === true &&
                forbidden.overlay != null &&
                forbidden.overlay.reject === true &&
                forbidden.previewIndex === null);
        let tabGroupOverflowAnchorOk = !expectsDnd2TabGroupOverflowAnchor(scenario) ||
            report.afterDrop.tabGroupOverflowAnchorOk === true;
        let expectedPaneIds = getDnd2ExpectedPaneIds(scenario);
        let paneIdsOk = expectedPaneIds == null ||
            labelsEqual(report.afterDrop.paneIds, expectedPaneIds);
        let workspaceRemovedOk = !expectsDnd2WorkspaceParentRemoved(scenario) ||
            report.afterDrop.workspaceParentRemoved === true;
        let paneParentIntegrityOk = !expectsDnd2PaneParentIntegrity(scenario) ||
            (report.afterDrop.leftParentOk === true &&
                report.afterDrop.previewParentOk === true);
        let nestedGroupTransferIntegrityOk = !expectsDnd2NestedGroupTransferIntegrity(scenario) ||
            (report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.lowerParentOk === true &&
                report.afterDrop.previewParentOk === true);
        let nestedHorizontalSplitIntegrityOk = !expectsDnd2NestedHorizontalSplitIntegrity(scenario) ||
            (report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.rightParentOk === true &&
                report.afterDrop.lowerParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.horizontalSplitCreated === true &&
                report.afterDrop.horizontalSplitOrientation === 'horizontal');
        let nestedVerticalSplitRoundtripIntegrityOk = !expectsDnd2NestedVerticalSplitRoundtripIntegrity(scenario) ||
            (Array.isArray(report.steps) &&
                report.steps.length === 2 &&
                report.steps.every(function (step) {
                    return step.mouseStarted === true &&
                        step.intercepted === true &&
                        step.hover != null &&
                        step.hover.body != null &&
                        step.hover.body.accept === true &&
                        step.hover.overlay != null &&
                        step.hover.overlay.accept === true &&
                        step.afterDrop != null &&
                        step.afterDrop.body != null &&
                        step.afterDrop.body.active === false &&
                        step.afterDrop.overlay != null &&
                        step.afterDrop.overlay.visible === false;
                }) &&
                report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.lowerParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.lowerSplitRemoved === true &&
                report.afterDrop.lowerSplitCreated === false &&
                report.afterDrop.nestedVerticalRoundtripCompletedSteps === 2);
        let nestedSplitSizeCollisionIntegrityOk = !expectsDnd2NestedSplitSizeCollisionIntegrity(scenario) ||
            (report.afterDrop.outerPaneSizesPreserved === true &&
                report.afterDrop.nestedSplitCreated === true &&
                report.afterDrop.nestedSplitOrientation === 'vertical' &&
                labelsEqual(report.afterDrop.nestedPaneIds, ['end', 'end-split']) &&
                report.afterDrop.sourceParentOk === true &&
                report.afterDrop.targetParentOk === true &&
                report.afterDrop.movedParentOk === true &&
                report.afterDrop.siblingParentOk === true);
        let nestedMixedTransferIntegrityOk = !expectsDnd2NestedMixedTransferIntegrity(scenario) ||
            (Array.isArray(report.steps) &&
                report.steps.length === 2 &&
                report.steps.every(function (step) {
                    return step.mouseStarted === true &&
                        step.intercepted === true &&
                        step.hover != null &&
                        step.hover.body != null &&
                        step.hover.body.accept === true &&
                        step.hover.overlay != null &&
                        step.hover.overlay.accept === true &&
                        step.afterDrop != null &&
                        step.afterDrop.body != null &&
                        step.afterDrop.body.active === false &&
                        step.afterDrop.overlay != null &&
                        step.afterDrop.overlay.visible === false;
                }) &&
                report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.rightParentOk === true &&
                report.afterDrop.lowerParentRemoved === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.horizontalSplitCreated === true &&
                report.afterDrop.horizontalSplitOrientation === 'horizontal' &&
                report.afterDrop.verticalSplitRemoved === true &&
                report.afterDrop.rootWorkspaceIsHorizontalSplit === true &&
                report.afterDrop.nestedMixedTransferCompletedSteps === 2);
        let nestedHorizontalSplitRoundtripIntegrityOk = !expectsDnd2NestedHorizontalSplitRoundtripIntegrity(scenario) ||
            (Array.isArray(report.steps) &&
                report.steps.length === 2 &&
                report.steps.every(function (step) {
                    return step.mouseStarted === true &&
                        step.intercepted === true &&
                        step.hover != null &&
                        step.hover.body != null &&
                        step.hover.body.accept === true &&
                        step.hover.overlay != null &&
                        step.hover.overlay.accept === true &&
                        step.afterDrop != null &&
                        step.afterDrop.body != null &&
                        step.afterDrop.body.active === false &&
                        step.afterDrop.overlay != null &&
                        step.afterDrop.overlay.visible === false;
                }) &&
                report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.lowerParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.horizontalSplitRemoved === true &&
                report.afterDrop.horizontalSplitCreated === false &&
                report.afterDrop.nestedHorizontalRoundtripCompletedSteps === 2);
        let singleOverflowTriggerPerGroupOk = !expectsDnd2SingleOverflowTriggerPerGroup(scenario) ||
            (Number.isInteger(report.afterDrop.maxOverflowTriggerCount) &&
                report.afterDrop.maxOverflowTriggerCount <= 1);
        let nonEmptySourceTransferIntegrityOk = !expectsDnd2NonEmptySourceTransferIntegrity(scenario) ||
            (report.afterDrop.leftParentOk === true &&
                report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.sourceSiblingStillInWorkspace === true &&
                report.afterDrop.movedContentInLeft === true &&
                report.afterDrop.movedContentElementPreserved === true &&
                report.afterDrop.movedHostElementPreserved === true &&
                report.afterDrop.movedHostStillNested === true &&
                report.afterDrop.movedContentConnected === true &&
                report.afterDrop.movedHostConnected === true &&
                report.afterDrop.movedContentInsertCount === 0 &&
                report.afterDrop.movedContentRemoveCount === 0 &&
                report.afterDrop.movedHostInsertCount === 0 &&
                report.afterDrop.movedHostRemoveCount === 0);
        let emptiedTargetTransferIntegrityOk = !expectsDnd2EmptiedTargetTransferIntegrity(scenario) ||
            (report.afterDrop.targetClosedBeforeDrag === true &&
                report.afterDrop.targetEmptyBeforeDrag === true &&
                report.afterDrop.targetParentAfterClose === true &&
                report.afterDrop.leftAnchorParentAfterClose === true &&
                report.afterDrop.leftAnchorStillInPane === true);
        let lastSourceEmptiedTargetTransferIntegrityOk = !expectsDnd2LastSourceEmptiedTargetTransferIntegrity(scenario) ||
            (report.afterDrop.workspaceParentRemoved === true &&
                report.afterDrop.leftParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.targetClosedBeforeDrag === true &&
                report.afterDrop.targetEmptyBeforeDrag === true &&
                report.afterDrop.targetParentAfterClose === true &&
                report.afterDrop.leftAnchorParentAfterClose === true &&
                report.afterDrop.leftAnchorStillInPane === true &&
                report.afterDrop.movedContentInLeft === true &&
                report.afterDrop.movedContentElementPreserved === true &&
                report.afterDrop.movedHostElementPreserved === true &&
                report.afterDrop.movedHostStillNested === true &&
                report.afterDrop.movedContentConnected === true &&
                report.afterDrop.movedHostConnected === true &&
                report.afterDrop.movedContentInsertCount === 0 &&
                report.afterDrop.movedContentRemoveCount === 0 &&
                report.afterDrop.movedHostInsertCount === 0 &&
                report.afterDrop.movedHostRemoveCount === 0);
        let sequentialNewGroupTransferIntegrityOk = !expectsDnd2SequentialNewGroupTransferIntegrity(scenario) ||
            (Array.isArray(report.steps) &&
                report.steps.length === 2 &&
                report.steps.every(function (step) {
                    return step.mouseStarted === true &&
                        step.intercepted === true &&
                        step.hover != null &&
                        step.hover.body != null &&
                        step.hover.body.accept === true &&
                        step.hover.overlay != null &&
                        step.hover.overlay.accept === true &&
                        step.afterDrop != null &&
                        step.afterDrop.body != null &&
                        step.afterDrop.body.active === false &&
                        step.afterDrop.overlay != null &&
                        step.afterDrop.overlay.visible === false;
                }) &&
                report.afterDrop.workspaceParentRemoved === true &&
                report.afterDrop.leftParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.sequentialCompletedSteps === 2);
        let splitCloneHostIntegrityOk = !expectsDnd2SplitCloneHostIntegrity(scenario) ||
            (report.afterDrop.splitGroupRemoved === true &&
                report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.splitContentMovedToPreview === true &&
                report.afterDrop.splitContentElementPreserved === true &&
                report.afterDrop.splitHostElementPreserved === true &&
                report.afterDrop.splitHostStillNested === true &&
                report.afterDrop.splitContentConnected === true &&
                report.afterDrop.splitHostConnected === true &&
                report.afterDrop.splitContentInsertCount === 0 &&
                report.afterDrop.splitContentRemoveCount === 0 &&
                report.afterDrop.splitHostInsertCount === 0 &&
                report.afterDrop.splitHostRemoveCount === 0);
        let duplicateSplitCloneHostIntegrityOk = !expectsDnd2DuplicateSplitCloneHostIntegrity(scenario) ||
            (report.afterDrop.splitGroupRemoved === true &&
                report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.incomingSplitContextClosed === true &&
                report.afterDrop.previewAlphaContextCount === 1 &&
                report.afterDrop.existingSplitStillInPreview === true &&
                report.afterDrop.existingContentElementPreserved === true &&
                report.afterDrop.existingHostElementPreserved === true &&
                report.afterDrop.existingHostStillNested === true &&
                report.afterDrop.existingContentConnected === true &&
                report.afterDrop.existingHostConnected === true &&
                report.afterDrop.existingContentInsertCount === 0 &&
                report.afterDrop.existingContentRemoveCount === 0 &&
                report.afterDrop.existingHostInsertCount === 0 &&
                report.afterDrop.existingHostRemoveCount === 0);
        let splitCloneNonEmptySourceIntegrityOk = !expectsDnd2SplitCloneNonEmptySourceIntegrity(scenario) ||
            (report.afterDrop.splitGroupParentOk === true &&
                report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.splitSiblingStillInSource === true &&
                report.afterDrop.splitContentMovedToPreview === true &&
                report.afterDrop.splitContentElementPreserved === true &&
                report.afterDrop.splitHostElementPreserved === true &&
                report.afterDrop.splitHostStillNested === true &&
                report.afterDrop.splitContentConnected === true &&
                report.afterDrop.splitHostConnected === true &&
                report.afterDrop.splitContentInsertCount === 0 &&
                report.afterDrop.splitContentRemoveCount === 0 &&
                report.afterDrop.splitHostInsertCount === 0 &&
                report.afterDrop.splitHostRemoveCount === 0);
        let splitCloneRoundtripNewGroupIntegrityOk = !expectsDnd2SplitCloneRoundtripNewGroupIntegrity(scenario) ||
            (Array.isArray(report.steps) &&
                report.steps.length === 2 &&
                report.steps.every(function (step) {
                    return step.mouseStarted === true &&
                        step.intercepted === true &&
                        step.hover != null &&
                        step.hover.body != null &&
                        step.hover.body.accept === true &&
                        step.hover.overlay != null &&
                        step.hover.overlay.accept === true &&
                        step.afterDrop != null &&
                        step.afterDrop.body != null &&
                        step.afterDrop.body.active === false &&
                        step.afterDrop.overlay != null &&
                        step.afterDrop.overlay.visible === false;
                }) &&
                report.afterDrop.leftParentOk === true &&
                report.afterDrop.leftSplitParentOk === true &&
                report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.splitGroupRemoved === true &&
                report.afterDrop.splitCloneRoundtripCompletedSteps === 2 &&
                report.afterDrop.splitContentMovedToNewGroup === true &&
                report.afterDrop.splitContentElementPreserved === true &&
                report.afterDrop.splitHostElementPreserved === true &&
                report.afterDrop.splitHostStillNested === true &&
                report.afterDrop.splitContentConnected === true &&
                report.afterDrop.splitHostConnected === true &&
                report.afterDrop.splitContentInsertCount === 0 &&
                report.afterDrop.splitContentRemoveCount === 0 &&
                report.afterDrop.splitHostInsertCount === 0 &&
                report.afterDrop.splitHostRemoveCount === 0);
        let monacoSplitCloneRoundtripNewGroupIntegrityOk = !expectsDnd2MonacoSplitCloneRoundtripNewGroupIntegrity(scenario) ||
            (Array.isArray(report.steps) &&
                report.steps.length === 2 &&
                report.steps.every(function (step) {
                    return step.mouseStarted === true &&
                        step.intercepted === true &&
                        step.hover != null &&
                        step.hover.body != null &&
                        step.hover.body.accept === true &&
                        step.hover.overlay != null &&
                        step.hover.overlay.accept === true &&
                        step.afterDrop != null &&
                        step.afterDrop.body != null &&
                        step.afterDrop.body.active === false &&
                        step.afterDrop.overlay != null &&
                        step.afterDrop.overlay.visible === false;
                }) &&
                report.afterDrop.leftParentOk === true &&
                report.afterDrop.leftSplitParentOk === true &&
                report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.monacoSplitCloneRoundtripCompletedSteps === 2 &&
                report.afterDrop.monacoSplitGroupRemoved === true &&
                report.afterDrop.monacoSplitContentMovedToNewGroup === true &&
                report.afterDrop.monacoSplitContentElementPreserved === true &&
                report.afterDrop.monacoSplitHostElementPreserved === true &&
                report.afterDrop.monacoSplitPluginMounted === true &&
                report.afterDrop.monacoSplitPluginElementPreserved === true &&
                report.afterDrop.monacoSplitPluginModelPreserved === true &&
                report.afterDrop.monacoSplitPluginModelAlive === true &&
                report.afterDrop.monacoSplitPluginUnmountCount === 0 &&
                report.afterDrop.monacoSplitContentConnected === true &&
                report.afterDrop.monacoSplitHostConnected === true &&
                report.afterDrop.monacoSplitContentInsertCount === 0 &&
                report.afterDrop.monacoSplitContentRemoveCount === 0 &&
                report.afterDrop.monacoSplitHostInsertCount === 0 &&
                report.afterDrop.monacoSplitHostRemoveCount === 0);
        let monacoRepeatedNewGroupIntegrityOk = !expectsDnd2MonacoRepeatedNewGroupIntegrity(scenario) ||
            (Array.isArray(report.steps) &&
                report.steps.length === 2 &&
                report.steps.every(function (step) {
                    return step.mouseStarted === true &&
                        step.intercepted === true &&
                        step.hover != null &&
                        step.hover.body != null &&
                        step.hover.body.accept === true &&
                        step.hover.overlay != null &&
                        step.hover.overlay.accept === true &&
                        step.afterDrop != null &&
                        step.afterDrop.body != null &&
                        step.afterDrop.body.active === false &&
                        step.afterDrop.overlay != null &&
                        step.afterDrop.overlay.visible === false;
                }) &&
                report.afterDrop.workspaceParentOk === true &&
                (expectsDnd2MonacoRepeatedPreviewRemoved(scenario)
                    ? report.afterDrop.monacoRepeatedPreviewRemoved === true
                    : report.afterDrop.previewParentOk === true) &&
                report.afterDrop.monacoRepeatedCompletedSteps === 2 &&
                report.afterDrop.monacoRepeatedFirstGroupRemoved === true &&
                report.afterDrop.monacoRepeatedMarkdownPaneId === 'start-split-split' &&
                report.afterDrop.monacoRepeatedMarkdownDirectPaneOk === true &&
                report.afterDrop.monacoRepeatedAllDirectPanesNonEmpty === true &&
                report.afterDrop.monacoRepeatedContentMovedToCurrentGroup === true &&
                report.afterDrop.monacoRepeatedContentElementPreserved === true &&
                report.afterDrop.monacoRepeatedHostElementPreserved === true &&
                report.afterDrop.monacoRepeatedPluginMounted === true &&
                report.afterDrop.monacoRepeatedPluginElementPreserved === true &&
                report.afterDrop.monacoRepeatedPluginModelPreserved === true &&
                report.afterDrop.monacoRepeatedPluginModelAlive === true &&
                report.afterDrop.monacoRepeatedReplaceEditorModelCount === 0 &&
                report.afterDrop.monacoRepeatedPluginUnmountCount === 0 &&
                report.afterDrop.monacoRepeatedContentConnected === true &&
                report.afterDrop.monacoRepeatedHostConnected === true &&
                report.afterDrop.monacoRepeatedContentInsertCount === 0 &&
                report.afterDrop.monacoRepeatedContentRemoveCount === 0 &&
                report.afterDrop.monacoRepeatedHostInsertCount === 0 &&
                report.afterDrop.monacoRepeatedHostRemoveCount === 0);
        let returnSplitCloneCloseIntegrityOk = !expectsDnd2ReturnSplitCloneCloseIntegrity(scenario) ||
            (report.afterDrop.splitGroupRemoved === true &&
                report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.incomingSplitContextClosed === true &&
                report.afterDrop.workspaceAlphaContextCount === 1 &&
                report.afterDrop.originalStillInWorkspace === true &&
                report.afterDrop.originalContentElementPreserved === true &&
                report.afterDrop.originalHostElementPreserved === true &&
                report.afterDrop.originalHostStillNested === true &&
                report.afterDrop.originalContentConnected === true &&
                report.afterDrop.originalHostConnected === true &&
                report.afterDrop.originalContentInsertCount === 0 &&
                report.afterDrop.originalContentRemoveCount === 0 &&
                report.afterDrop.originalHostInsertCount === 0 &&
                report.afterDrop.originalHostRemoveCount === 0 &&
                report.afterDrop.incomingContentDetached === true &&
                report.afterDrop.incomingContentDisconnected === true &&
                report.afterDrop.incomingHostDisconnected === true);
        let originalToSplitCloneCloseIntegrityOk = !expectsDnd2OriginalToSplitCloneCloseIntegrity(scenario) ||
            (report.afterDrop.workspaceParentOk === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.sourceContextClosed === true &&
                report.afterDrop.workspaceAlphaContextCount === 0 &&
                report.afterDrop.previewAlphaContextCount === 1 &&
                report.afterDrop.existingSplitStillInPreview === true &&
                report.afterDrop.existingContentElementPreserved === true &&
                report.afterDrop.existingHostElementPreserved === true &&
                report.afterDrop.existingHostStillNested === true &&
                report.afterDrop.existingContentConnected === true &&
                report.afterDrop.existingHostConnected === true &&
                report.afterDrop.existingContentInsertCount === 0 &&
                report.afterDrop.existingContentRemoveCount === 0 &&
                report.afterDrop.existingHostInsertCount === 0 &&
                report.afterDrop.existingHostRemoveCount === 0 &&
                report.afterDrop.sourceContentDetached === true &&
                report.afterDrop.sourceContentDisconnected === true &&
                report.afterDrop.sourceHostDisconnected === true);
        let originalToSplitCloneRemoveSourceIntegrityOk = !expectsDnd2OriginalToSplitCloneRemoveSourceIntegrity(scenario) ||
            (report.afterDrop.workspaceParentRemoved === true &&
                report.afterDrop.previewParentOk === true &&
                report.afterDrop.sourceContextClosed === true &&
                report.afterDrop.workspaceAlphaContextCount === 0 &&
                report.afterDrop.previewAlphaContextCount === 1 &&
                report.afterDrop.existingSplitStillInPreview === true &&
                report.afterDrop.existingContentElementPreserved === true &&
                report.afterDrop.existingHostElementPreserved === true &&
                report.afterDrop.existingHostStillNested === true &&
                report.afterDrop.existingContentConnected === true &&
                report.afterDrop.existingHostConnected === true &&
                report.afterDrop.existingContentInsertCount === 0 &&
                report.afterDrop.existingContentRemoveCount === 0 &&
                report.afterDrop.existingHostInsertCount === 0 &&
                report.afterDrop.existingHostRemoveCount === 0 &&
                report.afterDrop.sourceContentDetached === true &&
                report.afterDrop.sourceContentDisconnected === true &&
                report.afterDrop.sourceHostDisconnected === true);
        let runtimeExceptionsOk = !expectsNoUnexpectedRuntimeExceptions(scenario) ||
            report.unexpectedRuntimeExceptionCount === 0;
        let workspaceShieldOk = !expectsDnd2WorkspaceShield(scenario) ||
            (report.hover.workspaceShieldPresent === true &&
                report.hover.workspaceShieldDisplay === 'block' &&
                report.hover.workspaceShieldPointerEvents === 'auto' &&
                report.hover.workspaceShieldElementFromPoint === true &&
                report.afterDrop.rootDndCurrentDraggable === null &&
                report.afterDrop.workspaceShieldDisplay === 'none' &&
                report.afterDrop.workspaceShieldPointerEvents === 'none');

        return forbiddenOk &&
            tabGroupOverflowAnchorOk &&
            paneIdsOk &&
            workspaceRemovedOk &&
            paneParentIntegrityOk &&
            nestedGroupTransferIntegrityOk &&
            nestedHorizontalSplitIntegrityOk &&
            nestedVerticalSplitRoundtripIntegrityOk &&
            nestedSplitSizeCollisionIntegrityOk &&
            nestedMixedTransferIntegrityOk &&
            nestedHorizontalSplitRoundtripIntegrityOk &&
            singleOverflowTriggerPerGroupOk &&
            nonEmptySourceTransferIntegrityOk &&
            emptiedTargetTransferIntegrityOk &&
            lastSourceEmptiedTargetTransferIntegrityOk &&
            sequentialNewGroupTransferIntegrityOk &&
            splitCloneHostIntegrityOk &&
            duplicateSplitCloneHostIntegrityOk &&
            splitCloneNonEmptySourceIntegrityOk &&
            splitCloneRoundtripNewGroupIntegrityOk &&
            monacoSplitCloneRoundtripNewGroupIntegrityOk &&
            monacoRepeatedNewGroupIntegrityOk &&
            returnSplitCloneCloseIntegrityOk &&
            originalToSplitCloneCloseIntegrityOk &&
            originalToSplitCloneRemoveSourceIntegrityOk &&
            runtimeExceptionsOk &&
            workspaceShieldOk &&
            report.hover.body.accept === true &&
            report.hover.body.target != null &&
            report.hover.overlay.visible === true &&
            report.hover.overlay.accept === true &&
            report.hover.overlay.positionMode === 'cursor' &&
            report.hover.body.effect === 'move' &&
            report.hover.overlay.effectValue === 'move' &&
            report.hover.previewIndex === getDnd2ExpectedPreviewIndex(scenario) &&
            labelsEqual(report.afterDrop.labels, getDnd2ExpectedLabels(scenario));
    }

    return false;
}

async function getRealDragStepCount(client) {
    let value = await evaluateValue(
        client,
        '(typeof window.__CH_REAL_DRAG_FIXTURE__.getStepCount === "function" ? window.__CH_REAL_DRAG_FIXTURE__.getStepCount() : 1)'
    );
    return Number.isInteger(value) && value > 0 ? value : 1;
}

async function usesCdpDropSequence(client) {
    return await evaluateValue(
        client,
        'window.__CH_REAL_DRAG_FIXTURE__.useCdpDropSequence === true'
    ) === true;
}

async function completeCdpDrop(client, geometry, dragData) {
    let point = geometry.targetPoint;
    if (dragData == null) {
        throw new Error('CDP drop sequence requires intercepted drag data');
    }

    await client.send('Input.dispatchDragEvent', {
        type: 'dragEnter',
        x: point.centerX,
        y: point.centerY,
        data: dragData
    });
    await client.send('Input.dispatchDragEvent', {
        type: 'dragOver',
        x: point.centerX,
        y: point.centerY,
        data: dragData
    });

    let lastHoverReport = null;
    let hover = await waitFor(async function () {
        let report = await evaluateValue(
            client,
            'window.__CH_REAL_DRAG_FIXTURE__.getReport()'
        );
        lastHoverReport = report;
        return report != null &&
            report.body != null &&
            report.body.accept === true &&
            report.overlay != null &&
            report.overlay.accept === true
            ? report
            : null;
    }, {
        timeoutMs: 2000,
        label: 'real CDP drag over accept'
    }).catch(async function (error) {
        let pointDiagnostics = await evaluateValue(
            client,
            `(function () {
                let element = document.elementFromPoint(${JSON.stringify(point.centerX)}, ${JSON.stringify(point.centerY)});
                let dropzone = element instanceof Element ? element.closest('[data-dnd-dropzone]') : null;
                let ancestors = [];
                let cursor = element;
                while (cursor instanceof Element && ancestors.length < 8) {
                    ancestors.push({
                        tag: cursor.tagName,
                        role: cursor.getAttribute('data-ym-role'),
                        dndDropzone: cursor.getAttribute('data-dnd-dropzone'),
                        dndRole: cursor.getAttribute('data-dnd-role'),
                        className: String(cursor.className || ''),
                        id: cursor.id || null
                    });
                    cursor = cursor.parentElement;
                }
                return {
                    point: {x: ${JSON.stringify(point.centerX)}, y: ${JSON.stringify(point.centerY)}},
                    elementTag: element instanceof Element ? element.tagName : null,
                    elementRole: element instanceof Element ? element.getAttribute('data-ym-role') : null,
                    elementDropzone: element instanceof Element ? element.getAttribute('data-dnd-dropzone') : null,
                    elementClass: element instanceof Element ? element.className : null,
                    ancestors: ancestors,
                    dropzoneRole: dropzone instanceof Element ? dropzone.getAttribute('data-ym-role') : null,
                    dropzoneName: dropzone instanceof Element ? dropzone.getAttribute('data-dnd-dropzone') : null,
                    dropzoneDndRole: dropzone instanceof Element ? dropzone.getAttribute('data-dnd-role') : null,
                    dropzoneClass: dropzone instanceof Element ? dropzone.className : null
                };
            })()`
        );
        error.message += ': ' + JSON.stringify({
            body: lastHoverReport != null ? lastHoverReport.body : null,
            overlay: lastHoverReport != null ? lastHoverReport.overlay : null,
            previewIndex: lastHoverReport != null ? lastHoverReport.previewIndex : null,
            point: pointDiagnostics,
            afterDrop: lastHoverReport != null ? lastHoverReport.afterDrop : null
        });
        throw error;
    });

    await client.send('Input.dispatchDragEvent', {
        type: 'drop',
        x: point.centerX,
        y: point.centerY,
        data: dragData
    });

    await evaluateValue(
        client,
        '(typeof window.__CH_REAL_DRAG_FIXTURE__.completeStep === "function" ? window.__CH_REAL_DRAG_FIXTURE__.completeStep() : true)'
    );

    return {
        hover: hover,
        extraReports: null
    };
}

async function runRealDragStep(client, scenario, geometry, stepIndex, stepCount) {
    let source = geometry.source;
    let sourcePoint = geometry.sourcePoint != null &&
        Number.isFinite(geometry.sourcePoint.centerX) &&
        Number.isFinite(geometry.sourcePoint.centerY)
        ? geometry.sourcePoint
        : {
            centerX: source.centerX,
            centerY: source.centerY
        };
    let stepLabel = stepCount > 1 ? ' step ' + (stepIndex + 1) + '/' + stepCount : '';
    let startMoveX = sourcePoint.centerX + Math.max(18, Math.min(36, source.width / 2));
    let startMoveY = sourcePoint.centerY + 12;
    let cdpDropSequence = await usesCdpDropSequence(client);

    logStep('drag:prepare', {
        step: stepIndex + 1,
        stepCount: stepCount,
        sourceId: geometry.sourceId,
        source: source,
        sourcePoint: sourcePoint,
        target: geometry.target
    });

    await client.send('Input.setInterceptDrags', {enabled: true});

    let intercepted = client.waitForEvent('Input.dragIntercepted', function () {
        return true;
    }, 1200).catch(function () {
        return null;
    });

    await dispatchMouse(client, 'mouseMoved', sourcePoint.centerX, sourcePoint.centerY, {
        button: 'none',
        buttons: 0
    });
    await dispatchMouse(client, 'mousePressed', sourcePoint.centerX, sourcePoint.centerY, {
        button: 'left',
        buttons: 1,
        clickCount: 1
    });
    await dispatchMouse(client, 'mouseMoved', startMoveX, startMoveY, {
        button: 'left',
        buttons: 1
    });

    logStep('drag:mouse-started' + stepLabel);

    let startReport;
    try {
        startReport = await waitFor(async function () {
            let report = await evaluateValue(
                client,
                'window.__CH_REAL_DRAG_FIXTURE__.getReport()'
            );
            return isStartReportReady(scenario, report) ? report : null;
        }, {
            timeoutMs: 2000,
            label: 'real mouse-driven drag start' + stepLabel
        });
    } catch (error) {
        let failedStartReport = await evaluateValue(
            client,
            'window.__CH_REAL_DRAG_FIXTURE__.getReport()'
        ).catch(function () {
            return null;
        });
        logStep('drag:start-timeout' + stepLabel, {
            step: stepIndex + 1,
            stepCount: stepCount,
            report: failedStartReport
        });
        throw error;
    }

    logStep('drag:started', {
        step: stepIndex + 1,
        stepCount: stepCount,
        body: startReport.body,
        overlay: startReport.overlay
    });

    let drag = await intercepted;
    logStep('drag:payload', {
        step: stepIndex + 1,
        stepCount: stepCount,
        intercepted: !!drag,
        items: drag && drag.data && Array.isArray(drag.data.items) ? drag.data.items.length : 0
    });

    let completion = cdpDropSequence
        ? await completeCdpDrop(client, geometry, drag != null ? drag.data : null)
        : await evaluateValue(
            client,
            'window.__CH_REAL_DRAG_FIXTURE__.completeDrop()'
        );
    let hoverReport = completion.hover;
    let extraReports = completion.extraReports || null;

    logStep('drag:hover', {
        step: stepIndex + 1,
        stepCount: stepCount,
        body: hoverReport.body,
        overlay: hoverReport.overlay
    });

    await client.send('Input.cancelDragging').catch(function () {
        return null;
    });

    await dispatchMouse(client, 'mouseReleased', startMoveX, startMoveY, {
        button: 'left',
        buttons: 0,
        clickCount: 1
    });

    let finalReport;
    try {
        let isFinalStep = stepIndex === stepCount - 1;
        finalReport = await waitFor(async function () {
            let report = await evaluateValue(
                client,
                'window.__CH_REAL_DRAG_FIXTURE__.getReport()'
            );
            return isStepFinalReportReady(scenario, report, isFinalStep) ? report : null;
        }, {
            timeoutMs: 5000,
            label: 'real drag drop result' + stepLabel
        });
    } catch (error) {
        let report = await evaluateValue(
            client,
            'window.__CH_REAL_DRAG_FIXTURE__.getReport()'
        );
        logStep('drag:final-timeout', {
            labels: report != null ? report.labels : null,
            body: report != null ? report.body : null,
            overlay: report != null ? report.overlay : null,
            previewIndex: report != null ? report.previewIndex : null
        });
        throw error;
    }

    logStep('drag:complete', {
        step: stepIndex + 1,
        stepCount: stepCount,
        tabCount: finalReport.tabCount,
        labels: finalReport.labels
    });

    await client.send('Input.setInterceptDrags', {enabled: false});

    return {
        stepIndex: stepIndex,
        stepCount: stepCount,
        geometry: geometry,
        drag: drag,
        startReport: startReport,
        hoverReport: hoverReport,
        finalReport: finalReport,
        extraReports: extraReports
    };
}

async function runRealDrag(client, scenario, initialGeometry) {
    let stepCount = await getRealDragStepCount(client);
    let steps = [];
    let geometry = initialGeometry;

    for (let i = 0; i < stepCount; i++) {
        if (i > 0) {
            geometry = await evaluateValue(
                client,
                'window.__CH_REAL_DRAG_FIXTURE__.getGeometry()'
            );
            logStep('fixture:geometry', Object.assign({
                step: i + 1,
                stepCount: stepCount
            }, geometry));
        }

        steps.push(await runRealDragStep(client, scenario, geometry, i, stepCount));
    }

    let last = steps[steps.length - 1];
    return Object.assign({}, last, {
        steps: steps,
        stepCount: stepCount,
        geometry: last.geometry
    });
}

function compactStepReport(step) {
    let dragData = step.drag && step.drag.data ? step.drag.data : {};
    return {
        step: step.stepIndex + 1,
        stepCount: step.stepCount,
        mouseStarted: !!(step.startReport && step.startReport.body && step.startReport.body.active === true),
        intercepted: !!step.drag,
        interceptedItems: Array.isArray(dragData.items) ? dragData.items.length : 0,
        source: step.geometry.source,
        sourcePoint: step.geometry.sourcePoint,
        target: step.geometry.target,
        targetPoint: step.geometry.targetPoint,
        start: {
            tabCount: step.startReport.tabCount,
            labels: step.startReport.labels,
            body: step.startReport.body,
            overlay: step.startReport.overlay,
            previewIndex: step.startReport.previewIndex
        },
        hover: {
            tabCount: step.hoverReport.tabCount,
            labels: step.hoverReport.labels,
            body: step.hoverReport.body,
            overlay: step.hoverReport.overlay,
            previewIndex: step.hoverReport.previewIndex,
            rootDndCurrentDraggable: step.hoverReport.rootDndCurrentDraggable,
            workspaceShieldPresent: step.hoverReport.workspaceShieldPresent,
            workspaceShieldDisplay: step.hoverReport.workspaceShieldDisplay,
            workspaceShieldPointerEvents: step.hoverReport.workspaceShieldPointerEvents,
            workspaceShieldElementFromPoint: step.hoverReport.workspaceShieldElementFromPoint
        },
        afterDrop: {
            tabCount: step.finalReport.tabCount,
            labels: step.finalReport.labels,
            body: step.finalReport.body,
            overlay: step.finalReport.overlay,
            previewIndex: step.finalReport.previewIndex,
            paneIds: step.finalReport.paneIds,
            nestedPaneIds: step.finalReport.nestedPaneIds,
            workspaceParentRemoved: step.finalReport.workspaceParentRemoved,
            leftParentOk: step.finalReport.leftParentOk,
            rightParentOk: step.finalReport.rightParentOk,
            lowerParentOk: step.finalReport.lowerParentOk,
            lowerParentRemoved: step.finalReport.lowerParentRemoved,
            lowerSplitCreated: step.finalReport.lowerSplitCreated,
            lowerSplitParentOk: step.finalReport.lowerSplitParentOk,
            lowerSplitRemoved: step.finalReport.lowerSplitRemoved,
            previewParentOk: step.finalReport.previewParentOk,
            sourceParentOk: step.finalReport.sourceParentOk,
            targetParentOk: step.finalReport.targetParentOk,
            movedParentOk: step.finalReport.movedParentOk,
            siblingParentOk: step.finalReport.siblingParentOk,
            nestedSplitCreated: step.finalReport.nestedSplitCreated,
            nestedSplitOrientation: step.finalReport.nestedSplitOrientation,
            outerPaneSizesBefore: step.finalReport.outerPaneSizesBefore,
            outerPaneSizesAfter: step.finalReport.outerPaneSizesAfter,
            outerPaneSizesPreserved: step.finalReport.outerPaneSizesPreserved,
            monacoRepeatedPreviewRemoved: step.finalReport.monacoRepeatedPreviewRemoved,
            workspaceParentOk: step.finalReport.workspaceParentOk,
            rootDndCurrentDraggable: step.finalReport.rootDndCurrentDraggable,
            workspaceShieldPresent: step.finalReport.workspaceShieldPresent,
            workspaceShieldDisplay: step.finalReport.workspaceShieldDisplay,
            workspaceShieldPointerEvents: step.finalReport.workspaceShieldPointerEvents,
            workspaceShieldElementFromPoint: step.finalReport.workspaceShieldElementFromPoint,
            verticalSplitRemoved: step.finalReport.verticalSplitRemoved,
            rootWorkspaceIsHorizontalSplit: step.finalReport.rootWorkspaceIsHorizontalSplit,
            nestedVerticalRoundtripCompletedSteps: step.finalReport.nestedVerticalRoundtripCompletedSteps,
            nestedMixedTransferCompletedSteps: step.finalReport.nestedMixedTransferCompletedSteps,
            horizontalSplitCreated: step.finalReport.horizontalSplitCreated,
            horizontalSplitOrientation: step.finalReport.horizontalSplitOrientation,
            horizontalSplitRemoved: step.finalReport.horizontalSplitRemoved,
            nestedHorizontalRoundtripCompletedSteps: step.finalReport.nestedHorizontalRoundtripCompletedSteps,
            sequentialCompletedSteps: step.finalReport.sequentialCompletedSteps,
            maxOverflowTriggerCount: step.finalReport.maxOverflowTriggerCount,
            overflowTriggerGroups: step.finalReport.overflowTriggerGroups
        }
    };
}

async function runScenario(args, serverRef, scenario) {
    let chromeRef = null;
    let client = null;
    let fixtureReady = false;

    try {
        let url = serverRef.origin + '/smoke/runner.html?scenario=' + encodeURIComponent(scenario);
        logStep('scenario:start', {origin: serverRef.origin, scenario: scenario});
        chromeRef = await launchChrome(args.chromePath, url);
        logStep('chrome:ready', {browserWsUrl: chromeRef.browserWsUrl});
        let targetWsUrl = await getTargetWebSocketUrl(chromeRef.browserWsUrl, url);
        logStep('target:ready', {targetWsUrl: targetWsUrl});

        client = new CdpClient(targetWsUrl);
        await client.connect();
        logStep('cdp:connected');
        await client.send('Runtime.enable');
        await client.send('Page.enable');
        logStep('cdp:enabled');

        await waitFor(async function () {
            return await evaluateValue(
                client,
                '!!(window.__CH_REAL_DRAG_FIXTURE__ && window.__CH_REAL_DRAG_FIXTURE__.ready === true)'
            );
        }, {
            timeoutMs: 10000,
            label: 'real drag fixture ready'
        });
        fixtureReady = true;

        logStep('fixture:ready');

        let geometry = await evaluateValue(
            client,
            'window.__CH_REAL_DRAG_FIXTURE__.getGeometry()'
        );

        logStep('fixture:geometry', geometry);

        let run = await runRealDrag(client, scenario, geometry);
        geometry = run.geometry || geometry;
        let startReport = run.startReport;
        let hoverReport = run.hoverReport;
        let finalReport = run.finalReport;
        let dragData = run.drag && run.drag.data ? run.drag.data : {};
        let runtimeExceptions = summarizeRuntimeExceptions(client.runtimeExceptions);
        let unexpectedRuntimeExceptions = filterUnexpectedRuntimeExceptions(runtimeExceptions);
        let consoleErrors = summarizeConsoleErrors(client.consoleErrors);
        let result = {
            scenario: scenario,
            ok: false,
            report: {
                runtimeExceptionCount: runtimeExceptions.length,
                runtimeExceptions: runtimeExceptions,
                unexpectedRuntimeExceptionCount: unexpectedRuntimeExceptions.length,
                unexpectedRuntimeExceptions: unexpectedRuntimeExceptions,
                suppressedRuntimeExceptionCount: runtimeExceptions.length - unexpectedRuntimeExceptions.length,
                consoleErrorCount: consoleErrors.length,
                consoleErrors: consoleErrors,
                mouseStarted: !!(startReport && startReport.body && startReport.body.active === true),
                intercepted: !!run.drag,
                interceptedItems: Array.isArray(dragData.items) ? dragData.items.length : 0,
                source: geometry.source,
                sourcePoint: geometry.sourcePoint,
                target: geometry.target,
                targetPoint: geometry.targetPoint,
                start: {
                    tabCount: startReport.tabCount,
                    labels: startReport.labels,
                    body: startReport.body,
                    overlay: startReport.overlay,
                    previewIndex: startReport.previewIndex
                },
                hover: {
                    tabCount: hoverReport.tabCount,
                    labels: hoverReport.labels,
                    body: hoverReport.body,
                    overlay: hoverReport.overlay,
                    previewIndex: hoverReport.previewIndex,
                    rootDndCurrentDraggable: hoverReport.rootDndCurrentDraggable,
                    workspaceShieldPresent: hoverReport.workspaceShieldPresent,
                    workspaceShieldDisplay: hoverReport.workspaceShieldDisplay,
                    workspaceShieldPointerEvents: hoverReport.workspaceShieldPointerEvents,
                    workspaceShieldElementFromPoint: hoverReport.workspaceShieldElementFromPoint,
                    targetReject: hoverReport.targetReject,
                    targetAccept: hoverReport.targetAccept,
                    dropCalls: hoverReport.dropCalls,
                    lastCompletedSession: hoverReport.lastCompletedSession
                },
                afterDrop: {
                    tabCount: finalReport.tabCount,
                    labels: finalReport.labels,
                    openedLabel: finalReport.openedLabel,
                    openedResourceRef: finalReport.openedResourceRef,
                    activeLabel: finalReport.activeLabel,
                    activeContextId: finalReport.activeContextId,
                    body: finalReport.body,
                    overlay: finalReport.overlay,
                    previewIndex: finalReport.previewIndex,
                    targetReject: finalReport.targetReject,
                    targetAccept: finalReport.targetAccept,
                    dropCalls: finalReport.dropCalls,
                    lastCompletedSession: finalReport.lastCompletedSession,
                    previewOffsetLeft: finalReport.previewOffsetLeft,
                    movedOffsetLeft: finalReport.movedOffsetLeft,
                    tabGroupOverflowAnchorOk: finalReport.tabGroupOverflowAnchorOk,
                    paneIds: finalReport.paneIds,
                    nestedPaneIds: finalReport.nestedPaneIds,
                    workspaceParentRemoved: finalReport.workspaceParentRemoved,
                    leftParentOk: finalReport.leftParentOk,
                    rightParentOk: finalReport.rightParentOk,
                    lowerParentOk: finalReport.lowerParentOk,
                    lowerParentRemoved: finalReport.lowerParentRemoved,
                    lowerSplitCreated: finalReport.lowerSplitCreated,
                    lowerSplitParentOk: finalReport.lowerSplitParentOk,
                    lowerSplitRemoved: finalReport.lowerSplitRemoved,
                    previewParentOk: finalReport.previewParentOk,
                    sourceParentOk: finalReport.sourceParentOk,
                    targetParentOk: finalReport.targetParentOk,
                    movedParentOk: finalReport.movedParentOk,
                    siblingParentOk: finalReport.siblingParentOk,
                    nestedSplitCreated: finalReport.nestedSplitCreated,
                    nestedSplitOrientation: finalReport.nestedSplitOrientation,
                    outerPaneSizesBefore: finalReport.outerPaneSizesBefore,
                    outerPaneSizesAfter: finalReport.outerPaneSizesAfter,
                    outerPaneSizesPreserved: finalReport.outerPaneSizesPreserved,
                    monacoRepeatedPreviewRemoved: finalReport.monacoRepeatedPreviewRemoved,
                    workspaceParentOk: finalReport.workspaceParentOk,
                    rootDndCurrentDraggable: finalReport.rootDndCurrentDraggable,
                    workspaceShieldPresent: finalReport.workspaceShieldPresent,
                    workspaceShieldDisplay: finalReport.workspaceShieldDisplay,
                    workspaceShieldPointerEvents: finalReport.workspaceShieldPointerEvents,
                    workspaceShieldElementFromPoint: finalReport.workspaceShieldElementFromPoint,
                    verticalSplitRemoved: finalReport.verticalSplitRemoved,
                    rootWorkspaceIsHorizontalSplit: finalReport.rootWorkspaceIsHorizontalSplit,
                    nestedVerticalRoundtripCompletedSteps: finalReport.nestedVerticalRoundtripCompletedSteps,
                    nestedMixedTransferCompletedSteps: finalReport.nestedMixedTransferCompletedSteps,
                    horizontalSplitCreated: finalReport.horizontalSplitCreated,
                    horizontalSplitOrientation: finalReport.horizontalSplitOrientation,
                    horizontalSplitRemoved: finalReport.horizontalSplitRemoved,
                    nestedHorizontalRoundtripCompletedSteps: finalReport.nestedHorizontalRoundtripCompletedSteps,
                    targetClosedBeforeDrag: finalReport.targetClosedBeforeDrag,
                    targetEmptyBeforeDrag: finalReport.targetEmptyBeforeDrag,
                    targetParentAfterClose: finalReport.targetParentAfterClose,
                    leftAnchorParentAfterClose: finalReport.leftAnchorParentAfterClose,
                    leftAnchorStillInPane: finalReport.leftAnchorStillInPane,
                    splitGroupParentOk: finalReport.splitGroupParentOk,
                    leftSplitParentOk: finalReport.leftSplitParentOk,
                    splitSiblingStillInSource: finalReport.splitSiblingStillInSource,
                    splitGroupRemoved: finalReport.splitGroupRemoved,
                    splitCloneRoundtripCompletedSteps: finalReport.splitCloneRoundtripCompletedSteps,
                    splitContentMovedToPreview: finalReport.splitContentMovedToPreview,
                    splitContentMovedToNewGroup: finalReport.splitContentMovedToNewGroup,
                    splitContentElementPreserved: finalReport.splitContentElementPreserved,
                    splitHostElementPreserved: finalReport.splitHostElementPreserved,
                    splitHostStillNested: finalReport.splitHostStillNested,
                    splitContentConnected: finalReport.splitContentConnected,
                    splitHostConnected: finalReport.splitHostConnected,
                    splitContentInsertCount: finalReport.splitContentInsertCount,
                    splitContentRemoveCount: finalReport.splitContentRemoveCount,
                    splitHostInsertCount: finalReport.splitHostInsertCount,
                    splitHostRemoveCount: finalReport.splitHostRemoveCount,
                    monacoSplitCloneRoundtripCompletedSteps: finalReport.monacoSplitCloneRoundtripCompletedSteps,
                    monacoSplitGroupRemoved: finalReport.monacoSplitGroupRemoved,
                    monacoSplitContentMovedToNewGroup: finalReport.monacoSplitContentMovedToNewGroup,
                    monacoSplitContentElementPreserved: finalReport.monacoSplitContentElementPreserved,
                    monacoSplitHostElementPreserved: finalReport.monacoSplitHostElementPreserved,
                    monacoSplitPluginMounted: finalReport.monacoSplitPluginMounted,
                    monacoSplitPluginElementPreserved: finalReport.monacoSplitPluginElementPreserved,
                    monacoSplitPluginModelPreserved: finalReport.monacoSplitPluginModelPreserved,
                    monacoSplitPluginModelAlive: finalReport.monacoSplitPluginModelAlive,
                    monacoSplitPluginUnmountCount: finalReport.monacoSplitPluginUnmountCount,
                    monacoSplitContentConnected: finalReport.monacoSplitContentConnected,
                    monacoSplitHostConnected: finalReport.monacoSplitHostConnected,
                    monacoSplitContentInsertCount: finalReport.monacoSplitContentInsertCount,
                    monacoSplitContentRemoveCount: finalReport.monacoSplitContentRemoveCount,
                    monacoSplitHostInsertCount: finalReport.monacoSplitHostInsertCount,
                    monacoSplitHostRemoveCount: finalReport.monacoSplitHostRemoveCount,
                    monacoRepeatedMarkdownPaneId: finalReport.monacoRepeatedMarkdownPaneId,
                    monacoRepeatedDirectPaneMetrics: finalReport.monacoRepeatedDirectPaneMetrics,
                    monacoRepeatedMarkdownDirectPaneOk: finalReport.monacoRepeatedMarkdownDirectPaneOk,
                    monacoRepeatedAllDirectPanesNonEmpty: finalReport.monacoRepeatedAllDirectPanesNonEmpty,
                    monacoRepeatedCompletedSteps: finalReport.monacoRepeatedCompletedSteps,
                    monacoRepeatedFirstGroupRemoved: finalReport.monacoRepeatedFirstGroupRemoved,
                    monacoRepeatedContentMovedToCurrentGroup: finalReport.monacoRepeatedContentMovedToCurrentGroup,
                    monacoRepeatedContentElementPreserved: finalReport.monacoRepeatedContentElementPreserved,
                    monacoRepeatedHostElementPreserved: finalReport.monacoRepeatedHostElementPreserved,
                    monacoRepeatedPluginMounted: finalReport.monacoRepeatedPluginMounted,
                    monacoRepeatedPluginElementPreserved: finalReport.monacoRepeatedPluginElementPreserved,
                    monacoRepeatedPluginModelPreserved: finalReport.monacoRepeatedPluginModelPreserved,
                    monacoRepeatedPluginModelAlive: finalReport.monacoRepeatedPluginModelAlive,
                    monacoRepeatedReplaceEditorModelCount: finalReport.monacoRepeatedReplaceEditorModelCount,
                    monacoRepeatedOwnerContextChanges: finalReport.monacoRepeatedOwnerContextChanges,
                    monacoRepeatedPluginUnmountCount: finalReport.monacoRepeatedPluginUnmountCount,
                    monacoRepeatedContentConnected: finalReport.monacoRepeatedContentConnected,
                    monacoRepeatedHostConnected: finalReport.monacoRepeatedHostConnected,
                    monacoRepeatedContentInsertCount: finalReport.monacoRepeatedContentInsertCount,
                    monacoRepeatedContentRemoveCount: finalReport.monacoRepeatedContentRemoveCount,
                    monacoRepeatedHostInsertCount: finalReport.monacoRepeatedHostInsertCount,
                    monacoRepeatedHostRemoveCount: finalReport.monacoRepeatedHostRemoveCount,
                    incomingSplitContextClosed: finalReport.incomingSplitContextClosed,
                    previewAlphaContextCount: finalReport.previewAlphaContextCount,
                    existingSplitStillInPreview: finalReport.existingSplitStillInPreview,
                    existingContentElementPreserved: finalReport.existingContentElementPreserved,
                    existingHostElementPreserved: finalReport.existingHostElementPreserved,
                    existingHostStillNested: finalReport.existingHostStillNested,
                    existingContentConnected: finalReport.existingContentConnected,
                    existingHostConnected: finalReport.existingHostConnected,
                    existingContentInsertCount: finalReport.existingContentInsertCount,
                    existingContentRemoveCount: finalReport.existingContentRemoveCount,
                    existingHostInsertCount: finalReport.existingHostInsertCount,
                    existingHostRemoveCount: finalReport.existingHostRemoveCount,
                    workspaceAlphaContextCount: finalReport.workspaceAlphaContextCount,
                    originalStillInWorkspace: finalReport.originalStillInWorkspace,
                    originalContentElementPreserved: finalReport.originalContentElementPreserved,
                    originalHostElementPreserved: finalReport.originalHostElementPreserved,
                    originalHostStillNested: finalReport.originalHostStillNested,
                    originalContentConnected: finalReport.originalContentConnected,
                    originalHostConnected: finalReport.originalHostConnected,
                    originalContentInsertCount: finalReport.originalContentInsertCount,
                    originalContentRemoveCount: finalReport.originalContentRemoveCount,
                    originalHostInsertCount: finalReport.originalHostInsertCount,
                    originalHostRemoveCount: finalReport.originalHostRemoveCount,
                    incomingContentDetached: finalReport.incomingContentDetached,
                    incomingContentDisconnected: finalReport.incomingContentDisconnected,
                    incomingHostDisconnected: finalReport.incomingHostDisconnected,
                    sourceContextClosed: finalReport.sourceContextClosed,
                    sourceContentDetached: finalReport.sourceContentDetached,
                    sourceContentDisconnected: finalReport.sourceContentDisconnected,
                    sourceHostDisconnected: finalReport.sourceHostDisconnected,
                    sourceSiblingStillInWorkspace: finalReport.sourceSiblingStillInWorkspace,
                    movedContentInLeft: finalReport.movedContentInLeft,
                    movedContentElementPreserved: finalReport.movedContentElementPreserved,
                    movedHostElementPreserved: finalReport.movedHostElementPreserved,
                    movedHostStillNested: finalReport.movedHostStillNested,
                    movedContentConnected: finalReport.movedContentConnected,
                    movedHostConnected: finalReport.movedHostConnected,
                    movedContentInsertCount: finalReport.movedContentInsertCount,
                    movedContentRemoveCount: finalReport.movedContentRemoveCount,
                    movedHostInsertCount: finalReport.movedHostInsertCount,
                    movedHostRemoveCount: finalReport.movedHostRemoveCount,
                    sequentialCompletedSteps: finalReport.sequentialCompletedSteps,
                    maxOverflowTriggerCount: finalReport.maxOverflowTriggerCount,
                    overflowTriggerGroups: finalReport.overflowTriggerGroups
                },
                extraReports: run.extraReports,
                steps: Array.isArray(run.steps) ? run.steps.map(compactStepReport) : []
            }
        };

        result.ok = isSuccessfulResult(scenario, result);

        logStep('fixture:cleanup');
        await evaluateValue(client, 'window.__CH_REAL_DRAG_FIXTURE__.cleanup()');
        fixtureReady = false;
        return result;
    } finally {
        if (client != null && fixtureReady) {
            try {
                logStep('fixture:cleanup');
                await evaluateValue(client, 'window.__CH_REAL_DRAG_FIXTURE__.cleanup()');
            } catch (error) {
                logStep('fixture:cleanup-failed', String(error && error.message ? error.message : error));
            }
        }
        if (client != null) {
            logStep('cdp:close');
            client.close();
        }
        if (chromeRef != null) {
            logStep('chrome:cleanup');
            await cleanupChrome(chromeRef);
        }
    }
}

async function main() {
    let args = parseArgs(process.argv.slice(2));
    let rootDir = process.cwd();
    let serverRef = await createStaticServer(rootDir);
    let scenarios = resolveScenarioNames(args);

    try {
        logStep('server:ready', {origin: serverRef.origin, scenarios: scenarios});
        let results = [];
        for (let i = 0; i < scenarios.length; i++) {
            results.push(await runScenario(args, serverRef, scenarios[i]));
        }

        if (results.length === 1 && args.suite == null) {
            process.stdout.write(JSON.stringify(results[0], null, 2) + '\n');
            if (!results[0].ok) {
                process.exitCode = 1;
            }
            return;
        }

        let suiteResult = {
            suite: args.suite,
            ok: results.every(function (result) {
                return result.ok === true;
            }),
            results: results
        };

        process.stdout.write(JSON.stringify(suiteResult, null, 2) + '\n');
        if (!suiteResult.ok) {
            process.exitCode = 1;
        }
    } finally {
        logStep('server:close');
        await new Promise(function (resolve) {
            serverRef.server.close(function () {
                resolve();
            });
        });
    }
}

main().catch(function (error) {
    process.stderr.write(String(error && error.stack ? error.stack : error) + '\n');
    process.exitCode = 1;
});
