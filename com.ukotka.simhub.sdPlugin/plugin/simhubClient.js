const net = require("net");
const http = require("http");
const EventEmitter = require("events");

class SimHubClient extends EventEmitter {
    constructor(host = "127.0.0.1", tcpPort = 18082, httpPort = 8888) {
        super();
        this.host = host;
        this.tcpPort = Number(tcpPort) || 18082;
        this.httpPort = Number(httpPort) || 8888;
        this.socket = null;
        this.connected = false;
        this.buffer = "";
        this.subscriptions = new Set();
        this.reconnectTimer = null;
    }

    connect() {
        if (this.socket) return;
        this.socket = new net.Socket();

        this.socket.on("connect", () => {
            this.connected = true;
            this.emit("connected");
            for (const prop of this.subscriptions) {
                this._write(`subscribe ${prop}`);
            }
        });

        this.socket.on("data", (chunk) => {
            this.buffer += chunk.toString("utf8");
            const lines = this.buffer.split(/\r?\n/);
            this.buffer = lines.pop() || "";
            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;
                const match = trimmed.match(/^Property\s+([^\s]+)\s+([^\s]+)(?:\s+(.*))?$/i);
                if (match) {
                    this.emit("property", match[1], match[3] !== undefined ? match[3] : "");
                }
            }
        });

        this.socket.on("error", () => { this._cleanup(); });
        this.socket.on("close", () => {
            this._cleanup();
            if (!this.reconnectTimer) {
                this.reconnectTimer = setTimeout(() => {
                    this.reconnectTimer = null;
                    this.connect();
                }, 3000);
            }
        });

        this.socket.connect(this.tcpPort, this.host);
    }

    _cleanup() {
        this.connected = false;
        if (this.socket) {
            this.socket.destroy();
            this.socket = null;
        }
    }

    _write(cmd) {
        if (this.socket && this.connected) {
            this.socket.write(cmd + "\n");
            return true;
        }
        return false;
    }

    _httpGet(path) {
        const normalized = path.startsWith("/") ? path : `/${path}`;
        const url = `http://${this.host}:${this.httpPort}${normalized}`;
        http.get(url, (res) => res.resume()).on("error", () => {});
    }

    subscribe(prop) {
        if (!prop) return;
        this.subscriptions.add(prop);
        if (this.connected) {
            this._write(`subscribe ${prop}`);
        } else {
            this.connect();
        }
    }

    getProperty(prop) {
        if (!prop) return;
        if (this.connected) {
            this._write(`get ${prop}`);
        } else {
            this.connect();
        }
    }

    setProperty(prop, value) {
        if (!prop || value === undefined || value === null) return;
        if (!this._write(`set ${prop} ${value}`)) {
            this.connect();
        }
    }

    triggerInput(inputName) {
        if (!inputName) return;
        this._httpGet(`/api/triggerinput/${encodeURIComponent(inputName)}`);
    }

    triggerInputPressed(inputName) {
        if (!inputName) return;
        if (!this._write(`trigger-input-pressed ${inputName}`)) {
            this._httpGet(`/api/triggerinputpressed/${encodeURIComponent(inputName)}`);
        }
    }

    triggerInputReleased(inputName) {
        if (!inputName) return;
        if (!this._write(`trigger-input-released ${inputName}`)) {
            this._httpGet(`/api/triggerinputreleased/${encodeURIComponent(inputName)}`);
        }
    }

    callHttpApi(endpointPath) {
        if (!endpointPath) return;
        this._httpGet(endpointPath);
    }

    getAvailableProperties(timeoutMs = 2000) {
        return new Promise((resolve) => {
            const socket = new net.Socket();
            let raw = "";
            let settled = false;
            let idleTimer = null;

            const finish = () => {
                if (settled) return;
                settled = true;
                clearTimeout(idleTimer);
                clearTimeout(totalTimer);
                socket.destroy();

                const props = new Set();
                for (const line of raw.split(/\r?\n/)) {
                    const trimmed = line.trim();
                    if (!trimmed) continue;
                    if (/^(available|commands|properties|help|subscribe|unsubscribe|get|set|trigger-input|---)/i.test(trimmed)) {
                        continue;
                    }
                    const token = trimmed.split(/[\s=]+/)[0];
                    if (token && /^[A-Za-z0-9_.]+$/.test(token) && token.includes(".")) {
                        props.add(token);
                    }
                }
                resolve(Array.from(props).sort());
            };

            const totalTimer = setTimeout(finish, timeoutMs);

            socket.on("connect", () => {
                socket.write("help\n");
                idleTimer = setTimeout(finish, 400);
            });

            socket.on("data", (chunk) => {
                raw += chunk.toString("utf8");
                clearTimeout(idleTimer);
                idleTimer = setTimeout(finish, 250);
            });

            socket.on("error", finish);
            socket.on("close", finish);
            socket.connect(this.tcpPort, this.host);
        });
    }
}

module.exports = SimHubClient;
