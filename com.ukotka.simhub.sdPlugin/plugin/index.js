const fs = require("fs");
const path = require("path");

const errorLogPath = path.join(path.dirname(process.execPath), "plugin_error.log");
function logStartupError(label, err) {
    try {
        const msg = `[${new Date().toISOString()}] ${label}: ${err && err.stack ? err.stack : String(err)}\n`;
        fs.appendFileSync(errorLogPath, msg, "utf8");
    } catch {}
}

process.on("uncaughtException", (err) => {
    logStartupError("uncaughtException", err);
});
process.on("unhandledRejection", (reason) => {
    logStartupError("unhandledRejection", reason);
});

const { Plugins, Actions } = require("./utils/plugin");
const SimHubClient = require("./simhubClient");

const plugin = new Plugins();
const client = new SimHubClient("127.0.0.1", 18082, 8888);
const contexts = new Map();
const localStates = new Map();

function isTruthy(val) {
    if (val === undefined || val === null) return false;
    const s = String(val).trim().toLowerCase();
    return s === "true" || s === "1" || s === "on" || Number(s) > 0;
}

function updateContextDisplay(context, settings, value) {
    const unit = settings.valueUnit ? ` ${settings.valueUnit}` : "";
    const formattedValue = `${value}${unit}`;
    const mode = settings.actionMode || "trigger-input";

    if (mode === "telemetry") {
        plugin.setState(context, isTruthy(value) ? 1 : 0);
        const title = settings.titleOn
            ? `${settings.titleOn}\n${formattedValue}`
            : formattedValue;
        plugin.setTitle(context, title);
        return;
    }

    const active = isTruthy(value);
    localStates.set(context, active ? 1 : 0);
    plugin.setState(context, active ? 1 : 0);
    const title = active ? (settings.titleOn || "ON") : (settings.titleOff || "OFF");
    if (settings.showValue) {
        plugin.setTitle(context, `${title}\n${formattedValue}`);
    } else if (settings.titleOn || settings.titleOff) {
        plugin.setTitle(context, title);
    }
}

function handlePressDown(context) {
    const settings = contexts.get(context) || {};
    const mode = settings.actionMode || "trigger-input";
    if (mode === "hold" && settings.inputName) {
        client.triggerInputPressed(settings.inputName);
    }
}

function handlePressUp(context) {
    const settings = contexts.get(context) || {};
    const mode = settings.actionMode || "trigger-input";

    switch (mode) {
        case "hold":
            if (settings.inputName) client.triggerInputReleased(settings.inputName);
            break;
        case "set-property": {
            const targetProp = settings.targetProperty || settings.propertyName;
            if (targetProp && settings.targetValue !== undefined && settings.targetValue !== "") {
                client.setProperty(targetProp, settings.targetValue);
            }
            break;
        }
        case "http-api":
            if (settings.httpEndpoint) client.callHttpApi(settings.httpEndpoint);
            break;
        case "telemetry":
            if (settings.propertyName) client.getProperty(settings.propertyName);
            break;
        case "trigger-input":
        default:
            if (settings.inputName) client.triggerInput(settings.inputName);
            break;
    }

    if (settings.localToggle) {
        const nextState = localStates.get(context) === 1 ? 0 : 1;
        localStates.set(context, nextState);
        plugin.setState(context, nextState);
        const title = nextState === 1 ? (settings.titleOn || "ON") : (settings.titleOff || "OFF");
        if (settings.titleOn || settings.titleOff) {
            plugin.setTitle(context, title);
        }
    }
}

client.on("property", (propName, value) => {
    for (const [context, settings] of contexts.entries()) {
        if (settings.propertyName === propName) {
            updateContextDisplay(context, settings, value);
        }
    }
});

plugin.action1 = new Actions({
    default: {},
    _willAppear({ context, payload }) {
        const settings = (payload && payload.settings) || {};
        contexts.set(context, settings);
        if (settings.localToggle && !localStates.has(context)) {
            const initialState = (payload && payload.state === 1) ? 1 : 0;
            localStates.set(context, initialState);
            plugin.setState(context, initialState);
            if (settings.titleOn || settings.titleOff) {
                plugin.setTitle(context, initialState === 1 ? (settings.titleOn || "ON") : (settings.titleOff || "OFF"));
            }
        }
        if (settings.propertyName) {
            client.subscribe(settings.propertyName);
            client.getProperty(settings.propertyName);
        }
    },
    _willDisappear() {},
    deleteAction({ context }) {
        contexts.delete(context);
        localStates.delete(context);
    },
    didReceiveSettings({ context, payload }) {
        const settings = (payload && payload.settings) || {};
        contexts.set(context, settings);
        if (settings.propertyName) {
            client.subscribe(settings.propertyName);
            client.getProperty(settings.propertyName);
        }
    },
    keyDown({ context }) { handlePressDown(context); },
    keyUp({ context }) { handlePressUp(context); },
    dialDown({ context }) { handlePressDown(context); },
    dialUp({ context }) { handlePressUp(context); },
    async sendToPlugin({ payload }) {
        if (payload && payload.action === "getProperties") {
            const properties = await client.getAvailableProperties();
            plugin.sendToPropertyInspector({ action: "propertiesList", properties });
        }
    },
    dialRotate({ context, payload }) {
        const settings = contexts.get(context) || {};
        const ticks = Number(payload && payload.ticks) || 0;
        if (!ticks) return;
        const input = ticks > 0 ? settings.inputNameCw : settings.inputNameCcw;
        if (!input) return;
        const count = Math.min(Math.abs(ticks), 10);
        for (let i = 0; i < count; i++) {
            client.triggerInput(input);
        }
    }
});

client.connect();
