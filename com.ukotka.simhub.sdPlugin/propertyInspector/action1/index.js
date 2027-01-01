/// <reference path="../utils/common.js" />
/// <reference path="../utils/action.js" />

// $local 是否国际化
// $back 是否自行决定回显时机
// $dom 获取文档元素 - 不是动态的都写在这里面
const $local = false, $back = false, $dom = {
    main: $('.sdpi-wrapper'),
    preset: $('#preset'),
    actionMode: $('#actionMode'),
    inputName: $('#inputName'),
    httpEndpoint: $('#httpEndpoint'),
    propertyName: $('#propertyName'),
    refreshProps: $('#refreshProps'),
    propertyDropdown: $('#propertyDropdown'),
    targetValue: $('#targetValue'),
    titleOn: $('#titleOn'),
    titleOff: $('#titleOff'),
    valueUnit: $('#valueUnit'),
    showValue: $('#showValue'),
    localToggle: $('#localToggle'),
    inputNameCw: $('#inputNameCw'),
    inputNameCcw: $('#inputNameCcw'),
    rowInputName: $('#row-inputName'),
    hintInputName: $('#hint-inputName'),
    rowHttpEndpoint: $('#row-httpEndpoint'),
    hintHttpEndpoint: $('#hint-httpEndpoint'),
    rowTargetValue: $('#row-targetValue'),
    rowTitleOff: $('#row-titleOff'),
    rowShowValue: $('#row-showValue'),
    labelTitleOn: $('#label-titleOn')
};

const TEXT_FIELDS = [
    'inputName',
    'httpEndpoint',
    'propertyName',
    'targetValue',
    'titleOn',
    'titleOff',
    'valueUnit',
    'inputNameCw',
    'inputNameCcw'
];

const TRIM_FIELDS = ['inputName', 'httpEndpoint', 'propertyName', 'inputNameCw', 'inputNameCcw'];

const PRESETS = {
    motion: {
        actionMode: 'trigger-input',
        inputName: 'MotionToggle',
        httpEndpoint: '',
        propertyName: 'MotionPlugin.Global.MotionEnabled',
        targetValue: '',
        titleOn: 'MOTION ON',
        titleOff: 'MOTION OFF',
        valueUnit: '',
        inputNameCw: '',
        inputNameCcw: ''
    },
    wind: {
        actionMode: 'trigger-input',
        inputName: 'WindToggle',
        httpEndpoint: '',
        propertyName: 'ShakeItWindPlugin.IsEnabled',
        targetValue: '',
        titleOn: 'WIND ON',
        titleOff: 'WIND OFF',
        valueUnit: '',
        inputNameCw: '',
        inputNameCcw: ''
    },
    led: {
        actionMode: 'trigger-input',
        inputName: 'LedToggle',
        httpEndpoint: '',
        propertyName: 'RGBLedsPlugin.IsEnabled',
        targetValue: '',
        titleOn: 'LED ON',
        titleOff: 'LED OFF',
        valueUnit: '',
        inputNameCw: '',
        inputNameCcw: ''
    },
    nextDash: {
        actionMode: 'http-api',
        inputName: '',
        httpEndpoint: '/api/NextDash',
        propertyName: '',
        targetValue: '',
        titleOn: 'NEXT DASH',
        titleOff: 'NEXT DASH',
        valueUnit: '',
        inputNameCw: '',
        inputNameCcw: ''
    },
    prevDash: {
        actionMode: 'http-api',
        inputName: '',
        httpEndpoint: '/api/PreviousDash',
        propertyName: '',
        targetValue: '',
        titleOn: 'PREV DASH',
        titleOff: 'PREV DASH',
        valueUnit: '',
        inputNameCw: '',
        inputNameCcw: ''
    },
    holdFlash: {
        actionMode: 'hold',
        inputName: 'FlashHeadlights',
        httpEndpoint: '',
        propertyName: '',
        targetValue: '',
        titleOn: 'FLASH',
        titleOff: 'FLASH',
        valueUnit: '',
        inputNameCw: '',
        inputNameCcw: ''
    },
    dialBias: {
        actionMode: 'trigger-input',
        inputName: 'BrakeBiasReset',
        httpEndpoint: '',
        propertyName: 'DataCorePlugin.GameData.NewData.BrakeBias',
        targetValue: '',
        titleOn: 'BIAS',
        titleOff: 'BIAS',
        valueUnit: '%',
        inputNameCw: 'BrakeBiasUp',
        inputNameCcw: 'BrakeBiasDown'
    },
    telemetrySpeed: {
        actionMode: 'telemetry',
        inputName: '',
        httpEndpoint: '',
        propertyName: 'DataCorePlugin.GameData.NewData.SpeedKmh',
        targetValue: '',
        titleOn: 'SPEED',
        titleOff: '',
        valueUnit: 'km/h',
        inputNameCw: '',
        inputNameCcw: ''
    }
};

function updateModeVisibility(mode) {
    const showInput = mode === 'trigger-input' || mode === 'hold';
    const showHttp = mode === 'http-api';
    const showTargetVal = mode === 'set-property';
    const isTelemetry = mode === 'telemetry';

    $dom.rowInputName.classList.toggle('hidden-row', !showInput);
    $dom.hintInputName.classList.toggle('hidden-row', !showInput);
    $dom.rowHttpEndpoint.classList.toggle('hidden-row', !showHttp);
    $dom.hintHttpEndpoint.classList.toggle('hidden-row', !showHttp);
    $dom.rowTargetValue.classList.toggle('hidden-row', !showTargetVal);
    $dom.rowTitleOff.classList.toggle('hidden-row', isTelemetry);
    $dom.rowShowValue.classList.toggle('hidden-row', isTelemetry);
    $dom.labelTitleOn.textContent = isTelemetry ? 'Nagłówek' : 'Tytuł ON';
}

function detectPreset(settings) {
    const mode = settings.actionMode || 'trigger-input';
    for (const [key, preset] of Object.entries(PRESETS)) {
        if (preset.actionMode !== mode) continue;
        const matches = TEXT_FIELDS.every((field) => (settings[field] ?? '') === preset[field]);
        if (matches) return key;
    }
    return 'custom';
}

function syncPresetDropdown() {
    const current = { actionMode: $dom.actionMode.value };
    TEXT_FIELDS.forEach((key) => {
        current[key] = $dom[key].value;
    });
    $dom.preset.value = detectPreset(current);
}

$dom.preset.on('change', (e) => {
    const preset = PRESETS[e.target.value];
    if (!preset) return;
    $dom.actionMode.value = preset.actionMode;
    updateModeVisibility(preset.actionMode);
    if ($settings) {
        $settings.actionMode = preset.actionMode;
    }
    TEXT_FIELDS.forEach((key) => {
        $dom[key].value = preset[key];
        if ($settings) {
            $settings[key] = preset[key];
        }
    });
});

$dom.actionMode.on('change', (e) => {
    const mode = e.target.value;
    updateModeVisibility(mode);
    if ($settings) {
        $settings.actionMode = mode;
    }
    syncPresetDropdown();
});

TEXT_FIELDS.forEach((key) => {
    $dom[key].on('input', (e) => {
        if ($settings) {
            $settings[key] = e.target.value;
        }
        syncPresetDropdown();
    });
});

TRIM_FIELDS.forEach((key) => {
    $dom[key].on('change', (e) => {
        const trimmed = e.target.value.trim();
        e.target.value = trimmed;
        if ($settings) {
            $settings[key] = trimmed;
        }
        syncPresetDropdown();
    });
});

$dom.showValue.on('change', (e) => {
    if ($settings) {
        $settings.showValue = Boolean(e.target.checked);
    }
});

$dom.localToggle.on('change', (e) => {
    if ($settings) {
        $settings.localToggle = Boolean(e.target.checked);
    }
});

let propertiesLoaded = false;
let availableProperties = [];

function hidePropertyDropdown() {
    $dom.propertyDropdown.classList.add('hidden-row');
}

function renderPropertyDropdown(query) {
    if (!availableProperties.length) {
        hidePropertyDropdown();
        return;
    }
    const q = (query || '').trim().toLowerCase();
    const matches = [];
    for (let i = 0; i < availableProperties.length && matches.length < 40; i++) {
        const prop = availableProperties[i];
        if (!q || prop.toLowerCase().includes(q)) {
            matches.push(prop);
        }
    }
    if (!matches.length) {
        hidePropertyDropdown();
        return;
    }
    const frag = document.createDocumentFragment();
    matches.forEach((prop) => {
        const item = document.createElement('div');
        item.className = 'dropdown-item';
        item.textContent = prop;
        item.title = prop;
        item.addEventListener('mousedown', (e) => {
            e.preventDefault();
            $dom.propertyName.value = prop;
            if ($settings) {
                $settings.propertyName = prop;
            }
            syncPresetDropdown();
            hidePropertyDropdown();
        });
        frag.appendChild(item);
    });
    $dom.propertyDropdown.innerHTML = '';
    $dom.propertyDropdown.appendChild(frag);
    $dom.propertyDropdown.classList.remove('hidden-row');
}

$dom.propertyName.on('focus', () => renderPropertyDropdown($dom.propertyName.value));
$dom.propertyName.on('click', () => renderPropertyDropdown($dom.propertyName.value));
$dom.propertyName.on('input', (e) => renderPropertyDropdown(e.target.value));
$dom.propertyName.on('blur', () => setTimeout(hidePropertyDropdown, 150));
$dom.propertyName.on('keydown', (e) => {
    if (e.key === 'Escape') hidePropertyDropdown();
});

function requestProperties() {
    if ($websocket && $websocket.readyState === WebSocket.OPEN) {
        $websocket.sendToPlugin({ action: 'getProperties' });
    }
}

$dom.refreshProps.on('click', () => {
    $dom.refreshProps.textContent = 'Ładowanie...';
    requestProperties();
});

const $propEvent = {
    didReceiveSettings(data) {
        const settings = (data && data.settings) || {};
        const mode = settings.actionMode || 'trigger-input';
        $dom.actionMode.value = mode;
        updateModeVisibility(mode);
        TEXT_FIELDS.forEach((key) => {
            $dom[key].value = settings[key] ?? '';
        });
        $dom.showValue.checked = Boolean(settings.showValue);
        $dom.localToggle.checked = Boolean(settings.localToggle);
        $dom.preset.value = detectPreset(settings);
        if (!propertiesLoaded) {
            propertiesLoaded = true;
            requestProperties();
        }
    },
    sendToPropertyInspector(data) {
        if (data && data.action === 'propertiesList' && Array.isArray(data.properties)) {
            availableProperties = data.properties;
            $dom.refreshProps.textContent = `Odśwież listę (${data.properties.length})`;
            if (document.activeElement === $dom.propertyName) {
                renderPropertyDropdown($dom.propertyName.value);
            }
        }
    }
};
