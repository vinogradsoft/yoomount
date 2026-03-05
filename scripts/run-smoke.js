const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const {spawn} = require('child_process');

function parseArgs(argv) {
    let args = {
        scenario: null,
        suite: null,
        chromePath: process.env.CHROME_BIN || 'google-chrome'
    };

    for (let i = 0; i < argv.length; i++) {
        let value = argv[i];
        if (value === '--scenario' && typeof argv[i + 1] === 'string') {
            args.scenario = argv[i + 1];
            i += 1;
            continue;
        }
        if (value === '--suite' && typeof argv[i + 1] === 'string') {
            args.suite = argv[i + 1];
            i += 1;
            continue;
        }
        if (value === '--chrome' && typeof argv[i + 1] === 'string') {
            args.chromePath = argv[i + 1];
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
    if (ext === '.png') {
        return 'image/png';
    }
    if (ext === '.jpg' || ext === '.jpeg') {
        return 'image/jpeg';
    }
    if (ext === '.gif') {
        return 'image/gif';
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

function readRequestBody(req) {
    return new Promise(function (resolve, reject) {
        let body = '';

        req.on('data', function (chunk) {
            body += chunk.toString();
        });

        req.on('end', function () {
            resolve(body);
        });

        req.on('error', reject);
    });
}

function writeJson(res, statusCode, payload) {
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(payload));
}

async function handlePlanningSmokeRoute(req, res) {
    let rawBody = await readRequestBody(req);
    let payload = rawBody.length > 0 ? JSON.parse(rawBody) : {};
    let request = payload != null && typeof payload === 'object' ? payload.request : null;
    let goalText = request != null && request.goal != null && typeof request.goal.text === 'string'
        ? request.goal.text
        : null;
    let views = request != null && request.capabilities != null && Array.isArray(request.capabilities.views)
        ? request.capabilities.views
            .map(function (view) {
                return view != null && typeof view.viewId === 'string' ? view.viewId : null;
            })
            .filter(Boolean)
        : [];
    let sourceViewId = views.indexOf('source') !== -1 ? 'source' : (views[views.length - 1] || 'source');
    let openViewId = views.length > 0 ? views[0] : 'visual';

    writeJson(res, 200, {
        status: 'ok',
        explanation: 'Remote HTTP planner opened the document and switched to source view.',
        diagnostics: [
            {
                level: 'info',
                code: 'REMOTE_HTTP_SIMULATED',
                goal: goalText,
                views: views
            }
        ],
        plan: {
            planId: 'smoke-planning-plugin-http',
            steps: [
                {
                    type: 'intent',
                    name: 'WORKSPACE_OPEN_CONTEXT',
                    meta: {
                        title: 'HTTP Planned Document',
                        editorType: openViewId,
                        resourceRef: 'workspace-document:remote-http-planned',
                        projectData: {
                            source: 'json-menu',
                            menuPath: 'Debug/Remote HTTP Planned Document',
                            resourceRef: 'workspace-document:remote-http-planned'
                        }
                    }
                },
                {
                    type: 'intent',
                    name: 'WORKSPACE_SET_ACTIVE_VIEW',
                    meta: {
                        contextRef: '@last-opened',
                        viewId: sourceViewId
                    }
                }
            ]
        }
    });
}

function createStaticServer(rootDir) {
    let server = http.createServer(async function (req, res) {
        let requestUrl = new URL(req.url || '/', 'http://127.0.0.1');

        if (req.method === 'POST' && requestUrl.pathname === '/__smoke/planning') {
            try {
                await handlePlanningSmokeRoute(req, res);
            } catch (error) {
                writeJson(res, 500, {
                    status: 'error',
                    error: String(error && error.stack ? error.stack : error)
                });
            }
            return;
        }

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

function decodeHtml(value) {
    return value
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, '\'')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
}

function parseSmokeDom(dom) {
    let statusMatch = dom.match(/data-smoke-status="([^"]+)"/);
    let reportMatch = dom.match(/<pre id="smoke-report">([\s\S]*?)<\/pre>/);

    if (!reportMatch) {
        throw new Error('Smoke report element not found in DOM output');
    }

    let status = statusMatch ? statusMatch[1] : 'unknown';
    let payload = decodeHtml(reportMatch[1]);
    let result = JSON.parse(payload);
    return {
        status: status,
        result: result
    };
}

function runChrome(url, chromePath) {
    let userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yoomount-smoke-'));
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
        '--user-data-dir=' + userDataDir,
        '--virtual-time-budget=20000',
        '--dump-dom',
        url
    ];

    return new Promise(function (resolve, reject) {
        let child = spawn(chromePath, args, {
            stdio: ['ignore', 'pipe', 'pipe']
        });
        let stdout = '';
        let stderr = '';

        child.stdout.on('data', function (chunk) {
            stdout += chunk.toString();
        });

        child.stderr.on('data', function (chunk) {
            stderr += chunk.toString();
        });

        child.on('error', function (error) {
            fs.rmSync(userDataDir, {recursive: true, force: true});
            reject(error);
        });

        child.on('close', function (code) {
            fs.rmSync(userDataDir, {recursive: true, force: true});
            if (code !== 0) {
                reject(new Error('Chrome exited with code ' + code + '\n' + stderr));
                return;
            }
            resolve({
                dom: stdout,
                stderr: stderr
            });
        });
    });
}

async function main() {
    let args = parseArgs(process.argv.slice(2));
    let rootDir = process.cwd();
    let serverRef = await createStaticServer(rootDir);

    try {
        let url = serverRef.origin + '/smoke/runner.html';
        if (args.scenario) {
            url += '?scenario=' + encodeURIComponent(args.scenario);
        } else if (args.suite) {
            url += '?suite=' + encodeURIComponent(args.suite);
        }

        let chromeResult = await runChrome(url, args.chromePath);
        let parsed = parseSmokeDom(chromeResult.dom);

        process.stdout.write(JSON.stringify(parsed.result, null, 2) + '\n');

        if (parsed.status !== 'ok' || parsed.result.ok !== true) {
            process.exitCode = 1;
        }
    } finally {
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
