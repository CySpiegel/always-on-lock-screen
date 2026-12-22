import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {getLoginManager} from 'resource:///org/gnome/shell/misc/loginManager.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

// Mutter 49 doesn't expose its DisplayConfig object through the public API.
// Observe one read-only query inside Shell, then immediately remove the hook.
async function getDisplayConfig() {
    const type = GObject.type_from_name('MetaDBusDisplayConfig');
    const signal = type && GObject.signal_lookup('handle-get-current-state', type);
    if (!signal)
        throw new Error('Mutter DisplayConfig is unavailable');

    let config;
    const hook = GObject.signal_add_emission_hook(signal, 0, (_hint, [object]) => {
        config = object;
        return false;
    });
    try {
        await Gio.DBus.session.call('org.gnome.Mutter.DisplayConfig',
            '/org/gnome/Mutter/DisplayConfig', 'org.gnome.Mutter.DisplayConfig',
            'GetCurrentState', null, null, Gio.DBusCallFlags.NO_AUTO_START, 3000, null);
    } finally {
        if (!config && hook)
            GObject.signal_remove_emission_hook(signal, hook);
    }
    if (!config)
        throw new Error('Could not access Mutter DisplayConfig');
    return config;
}

function keepOn(config) {
    if (config.power_save_mode > 0)
        config.power_save_mode = 0;
}

function unblank(box) {
    if (box.active)
        box.lightOff();
}

export default class AlwaysOnExtension extends Extension {
    async enable() {
        const shield = Main.screenShield;
        if (!shield)
            return;

        const config = await getDisplayConfig();
        const handler = GObject.signal_handler_find(config,
            {signalId: 'notify', detail: 'power-save-mode'});
        if (!handler || typeof config.power_save_mode !== 'number')
            throw new Error('Unsupported Mutter power-save handler');

        this._config = config;
        this._handler = handler;
        this._fadeFactors = new Map();
        shield.connectObject('locked-changed', () => this._sync(), this);
        getLoginManager().connectObject('prepare-for-sleep', () => this._sync(), this);
        this._sync();
    }

    _sync() {
        if (!Main.screenShield.locked || getLoginManager().preparingForSleep) {
            this._stop();
            return;
        }
        if (this._guard)
            return;

        // Block Mutter's DPMS callback BEFORE any off request reaches the GPU.
        // A D-Bus PropertiesChanged listener would run after the link went down.
        keepOn(this._config);
        this._guard = this._config.connect('notify::power-save-mode', keepOn);
        this._config.block_signal_handler(this._handler);

        // Shell needs the fade completion to mark the screen saver active.
        // Keep both animations transparent from the first frame instead.
        const shield = Main.screenShield;
        for (const box of [shield._shortLightbox, shield._longLightbox]) {
            this._fadeFactors.set(box, box._fadeFactor);
            box._fadeFactor = 0;
            box.connectObject('notify::active', unblank, this);
            unblank(box);
        }
    }

    _stop() {
        if (!this._guard)
            return;
        this._config.unblock_signal_handler(this._handler);
        this._config.disconnect(this._guard);
        this._guard = 0;
        for (const [box, factor] of this._fadeFactors) {
            box.disconnectObject(this);
            box._fadeFactor = factor;
        }
        this._fadeFactors.clear();
    }

    disable() {
        Main.screenShield?.disconnectObject(this);
        getLoginManager().disconnectObject(this);
        this._stop();
        this._config = null;
        this._fadeFactors = null;
    }
}
