/* extension.js — Alcove Dynamic Island */

import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import Soup from 'gi://Soup';
import GdkPixbuf from 'gi://GdkPixbuf';

import { Extension, gettext as _ } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const SETTINGS_FILE = `${GLib.get_user_config_dir()}/alcove-settings.json`;

const ALCOVE_DBUS_INTERFACE = `
<node>
  <interface name="org.gnome.Shell.Extensions.Alcove">
    <method name="StartActivity">
      <arg type="s" name="id" direction="in"/>
      <arg type="s" name="icon" direction="in"/>
      <arg type="s" name="title" direction="in"/>
      <arg type="s" name="body" direction="in"/>
      <arg type="d" name="progress" direction="in"/>
    </method>
    <method name="UpdateActivity">
      <arg type="s" name="id" direction="in"/>
      <arg type="s" name="icon" direction="in"/>
      <arg type="s" name="title" direction="in"/>
      <arg type="s" name="body" direction="in"/>
      <arg type="d" name="progress" direction="in"/>
    </method>
    <method name="EndActivity">
      <arg type="s" name="id" direction="in"/>
    </method>
  </interface>
</node>`;

/* ============================================================
 * Config Manager
 * ============================================================ */
const ConfigManager = {
    data: { lat: 51.5074, lon: -0.1278, cityName: 'London', accent: '#3584E4', tempUnit: 'C' },
    load() {
        try {
            const [ok, contents] = GLib.file_get_contents(SETTINGS_FILE);
            if (ok) {
                const loaded = JSON.parse(new TextDecoder().decode(contents));
                this.data = { ...this.data, ...loaded };
            }
        } catch (e) { log(`[alcove] Failed to load settings: ${e.message}`); }
    },
    save() {
        try { GLib.file_set_contents(SETTINGS_FILE, JSON.stringify(this.data)); } 
        catch (e) { log(`[alcove] Failed to save settings: ${e.message}`); }
    }
};

const CITIES = [
    { name: 'Amsterdam', lat: 52.37, lon: 4.89 }, { name: 'Athens', lat: 37.98, lon: 23.72 },
    { name: 'Atlanta', lat: 33.75, lon: -84.39 }, { name: 'Auckland', lat: -36.85, lon: 174.76 },
    { name: 'Austin', lat: 30.27, lon: -97.74 }, { name: 'Bangkok', lat: 13.76, lon: 100.50 },
    { name: 'Barcelona', lat: 41.39, lon: 2.16 }, { name: 'Beijing', lat: 39.90, lon: 116.40 },
    { name: 'Berlin', lat: 52.52, lon: 13.40 }, { name: 'Bogota', lat: 4.71, lon: -74.07 },
    { name: 'Boston', lat: 42.36, lon: -71.06 }, { name: 'Brussels', lat: 50.85, lon: 4.35 },
    { name: 'Bucharest', lat: 44.43, lon: 26.10 }, { name: 'Budapest', lat: 47.50, lon: 19.04 },
    { name: 'Buenos Aires', lat: -34.60, lon: -58.38 }, { name: 'Cairo', lat: 30.04, lon: 31.24 },
    { name: 'Calgary', lat: 51.05, lon: -114.07 }, { name: 'Cape Town', lat: -33.92, lon: 18.42 },
    { name: 'Caracas', lat: 10.49, lon: -66.87 }, { name: 'Chicago', lat: 41.88, lon: -87.63 },
    { name: 'Copenhagen', lat: 55.68, lon: 12.57 }, { name: 'Dallas', lat: 32.78, lon: -96.80 },
    { name: 'Delhi', lat: 28.61, lon: 77.21 }, { name: 'Denver', lat: 39.74, lon: -104.99 },
    { name: 'Doha', lat: 25.29, lon: 51.53 }, { name: 'Dubai', lat: 25.20, lon: 55.27 },
    { name: 'Dublin', lat: 53.35, lon: -6.26 }, { name: 'Frankfurt', lat: 50.11, lon: 8.68 },
    { name: 'Geneva', lat: 46.20, lon: 6.14 }, { name: 'Helsinki', lat: 60.17, lon: 24.94 },
    { name: 'Hong Kong', lat: 22.32, lon: 114.17 }, { name: 'Honolulu', lat: 21.31, lon: -157.86 },
    { name: 'Houston', lat: 29.76, lon: -95.37 }, { name: 'Istanbul', lat: 41.01, lon: 28.98 },
    { name: 'Jakarta', lat: -6.21, lon: 106.85 }, { name: 'Johannesburg', lat: -26.20, lon: 28.05 },
    { name: 'Kansas City', lat: 39.10, lon: -94.58 }, { name: 'Kiev', lat: 50.45, lon: 30.52 },
    { name: 'Kuala Lumpur', lat: 3.14, lon: 101.69 }, { name: 'Las Vegas', lat: 36.17, lon: -115.14 },
    { name: 'Lisbon', lat: 38.72, lon: -9.14 }, { name: 'London', lat: 51.51, lon: -0.13 },
    { name: 'Los Angeles', lat: 34.05, lon: -118.24 }, { name: 'Madrid', lat: 40.42, lon: -3.70 },
    { name: 'Manila', lat: 14.60, lon: 120.98 }, { name: 'Melbourne', lat: -37.81, lon: 144.96 },
    { name: 'Mexico City', lat: 19.43, lon: -99.13 }, { name: 'Miami', lat: 25.76, lon: -80.19 },
    { name: 'Milan', lat: 45.46, lon: 9.19 }, { name: 'Montreal', lat: 45.50, lon: -73.57 },
    { name: 'Moscow', lat: 55.76, lon: 37.62 }, { name: 'Mumbai', lat: 19.08, lon: 72.88 },
    { name: 'Nairobi', lat: -1.29, lon: 36.82 }, { name: 'New York', lat: 40.71, lon: -74.01 },
    { name: 'Oslo', lat: 59.91, lon: 10.75 }, { name: 'Paris', lat: 48.86, lon: 2.35 },
    { name: 'Perth', lat: -31.95, lon: 115.86 }, { name: 'Philadelphia', lat: 39.95, lon: -75.17 },
    { name: 'Phoenix', lat: 33.45, lon: -112.07 }, { name: 'Prague', lat: 50.08, lon: 14.44 },
    { name: 'Reykjavik', lat: 64.15, lon: -21.94 }, { name: 'Rio de Janeiro', lat: -22.91, lon: -43.17 },
    { name: 'Rome', lat: 41.90, lon: 12.50 }, { name: 'San Diego', lat: 32.72, lon: -117.16 },
    { name: 'San Francisco', lat: 37.77, lon: -122.42 }, { name: 'Santiago', lat: -33.45, lon: -70.67 },
    { name: 'Sao Paulo', lat: -23.55, lon: -46.63 }, { name: 'Seattle', lat: 47.61, lon: -122.33 },
    { name: 'Seoul', lat: 37.57, lon: 126.98 }, { name: 'Shanghai', lat: 31.23, lon: 121.47 },
    { name: 'Singapore', lat: 1.35, lon: 103.82 }, { name: 'Stockholm', lat: 59.33, lon: 18.07 },
    { name: 'Sydney', lat: -33.87, lon: 151.21 }, { name: 'Taipei', lat: 25.03, lon: 121.57 },
    { name: 'Tokyo', lat: 35.68, lon: 139.69 }, { name: 'Toronto', lat: 43.65, lon: -79.38 },
    { name: 'Vancouver', lat: 49.28, lon: -123.12 }, { name: 'Vienna', lat: 48.21, lon: 16.37 },
    { name: 'Warsaw', lat: 52.23, lon: 21.01 }, { name: 'Washington DC', lat: 38.91, lon: -77.04 },
    { name: 'Zurich', lat: 47.37, lon: 8.54 }
];

/* ============================================================
 * Media Controller
 * ============================================================ */
const MediaController = GObject.registerClass(
class MediaController extends GObject.Object {
    _init() {
        super._init();
        this._players = {};      
        this._activePlayer = null;
        this._positionPollId = null;
        this._dbusSignalId = null;
        this._pollErrors = 0;
        this._connectBus();
    }

    _connectBus() {
        this._dbusSignalId = Gio.DBus.session.signal_subscribe(
            'org.freedesktop.DBus', 'org.freedesktop.DBus', 'NameOwnerChanged',
            '/org/freedesktop/DBus', null, Gio.DBusSignalFlags.NONE,
            (conn, sender, path, iface, signal, params) => {
                const [name, oldOwner, newOwner] = params.deep_unpack();
                if (!name.startsWith('org.mpris.MediaPlayer2.')) return;
                if (newOwner && !oldOwner) this._onPlayerAppeared(conn, name);
                else if (oldOwner && !newOwner) this._onPlayerVanished(conn, name);
            }
        );

        try {
            const result = Gio.DBus.session.call_sync(
                'org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus',
                'ListNames', null, new GLib.VariantType('(as)'),
                Gio.DBusCallFlags.NONE, -1, null
            );
            const [names] = result.deep_unpack();
            for (const name of names) {
                if (name.startsWith('org.mpris.MediaPlayer2.')) this._onPlayerAppeared(Gio.DBus.session, name);
            }
        } catch (e) { log(`[alcove] Failed to list MPRIS players: ${e.message}`); }
    }

    _onPlayerAppeared(conn, busName) {
        if (this._players[busName]) return;
        this._players[busName] = { pending: true };

        Gio.DBusProxy.new(conn, Gio.DBusProxyFlags.NONE, null, busName,
            '/org/mpris/MediaPlayer2', 'org.mpris.MediaPlayer2.Player', null,
            (source, res) => {
                try {
                    const proxy = Gio.DBusProxy.new_finish(res);
                    if (!this._players[busName] || !this._players[busName].pending) return;

                    this._players[busName] = { proxy, metadata: {}, status: 'Stopped' };
                    this._updatePlayerState(busName);

                    proxy.connect('g-properties-changed', (p, changed, invalidated) => {
                        this._onPropertiesChanged(busName, changed, invalidated);
                    });

                    proxy.connect('g-signal', (p, sender_name, signal_name, params) => {
                        if (signal_name === 'Seeked') {
                            const [newPosition] = params.deep_unpack();
                            if (this._players[busName]) {
                                this._players[busName].metadata.position = newPosition;
                                if (this._callback) this._callback(this.getActiveMetadata());
                            }
                        }
                    });
                } catch (e) {
                    log(`[alcove] Failed to connect to ${busName}: ${e.message}`);
                    delete this._players[busName];
                }
            }
        );
    }

    _onPlayerVanished(conn, busName) {
        if (this._players[busName]) {
            const wasActive = this._activePlayer === busName && !this._players[busName].pending;
            delete this._players[busName];
            if (wasActive) {
                this._updateActivePlayer();
                this._startPositionPollIfNeeded();
                if (this._callback) this._callback(this.getActiveMetadata());
            }
        }
    }

    _updatePlayerState(busName) {
        const player = this._players[busName];
        if (!player || player.pending) return;

        try {
            const metadata = player.proxy.get_cached_property('Metadata');
            if (metadata) {
                const oldUrl = player.metadata?.url;
                const oldPosition = player.metadata?.position || 0;
                player.metadata = this._parseMetadata(metadata.deep_unpack());
                if (oldUrl && player.metadata.url === oldUrl) player.metadata.position = oldPosition;
                else player.metadata.position = 0;
            }

            const status = player.proxy.get_cached_property('PlaybackStatus');
            if (status) player.status = status.deep_unpack();
            
            this._pollErrors = 0;
        } catch (e) { log(`[alcove] Error reading ${busName} state: ${e.message}`); }

        this._updateActivePlayer();
        this._startPositionPollIfNeeded();
        if (this._callback) this._callback(this.getActiveMetadata());
    }

    _parseMetadata(data) {
        const meta = {};
        if (!data) return meta;
        const unpacked = {};
        for (const [key, val] of Object.entries(data)) {
            if (val && typeof val.deep_unpack === 'function') unpacked[key] = val.deep_unpack();
            else unpacked[key] = val;
        }
        if (unpacked['xesam:title']) meta.title = String(unpacked['xesam:title']);
        if (unpacked['xesam:artist']) {
            const artist = unpacked['xesam:artist'];
            meta.artist = Array.isArray(artist) ? artist.join(', ') : String(artist);
        }
        if (unpacked['xesam:album']) meta.album = String(unpacked['xesam:album']);
        if (unpacked['mpris:artUrl']) meta.artUrl = String(unpacked['mpris:artUrl']);
        if (unpacked['xesam:url']) meta.url = String(unpacked['xesam:url']);
        if (unpacked['mpris:length']) {
            const len = unpacked['mpris:length'];
            meta.length = typeof len === 'number' ? len : Number(len);
        }
        if (unpacked['mpris:trackid']) meta.trackId = unpacked['mpris:trackid'];
        return meta;
    }

    _onPropertiesChanged(busName, changed, invalidated) {
        const player = this._players[busName];
        if (!player || player.pending) return;

        if (invalidated && invalidated.length > 0) {
            if (invalidated.includes('Metadata') || invalidated.includes('PlaybackStatus')) {
                this._updatePlayerState(busName);
                return;
            }
        }

        const changedMap = changed.deep_unpack();
        let needsUpdate = false;

        if ('Metadata' in changedMap) {
            const oldUrl = player.metadata?.url;
            const oldPosition = player.metadata?.position || 0;
            const metadataVariant = changedMap['Metadata'];
            player.metadata = this._parseMetadata(metadataVariant ? metadataVariant.deep_unpack() : {});
            if (oldUrl && player.metadata.url === oldUrl) player.metadata.position = oldPosition;
            else player.metadata.position = 0;
            needsUpdate = true;
        }

        if ('PlaybackStatus' in changedMap) {
            player.status = changedMap['PlaybackStatus'].deep_unpack();
            needsUpdate = true;
        }

        if (needsUpdate) {
            this._updateActivePlayer();
            this._startPositionPollIfNeeded();
            if (this._callback) this._callback(this.getActiveMetadata());
        }
    }

    _updateActivePlayer() {
        let best = null;
        let bestPriority = -1;
        for (const [busName, player] of Object.entries(this._players)) {
            if (player.pending || player.status === 'Stopped') continue;
            let priority = 0;
            if (player.status === 'Playing') priority = 2;
            else if (player.status === 'Paused') priority = 1;
            if (priority > bestPriority) { bestPriority = priority; best = busName; }
        }
        this._activePlayer = best;
    }

    _startPositionPollIfNeeded() {
        const anyPlaying = Object.values(this._players).some(p => !p.pending && p.status === 'Playing');
        if (anyPlaying) this._startPositionPoll();
        else this._stopPositionPoll();
    }

    getActiveMetadata() {
        if (!this._activePlayer) return null;
        const player = this._players[this._activePlayer];
        if (!player || player.pending) return null;
        return { ...player.metadata, position: player.metadata.position || 0, status: player.status, busName: this._activePlayer };
    }

    playPause() {
        if (!this._activePlayer) return;
        const player = this._players[this._activePlayer];
        if (!player || player.pending) return;
        try { player.proxy.call('PlayPause', null, Gio.DBusCallFlags.NONE, -1, null, null); } 
        catch (e) { log(`[alcove] PlayPause error: ${e.message}`); }
    }

    next() {
        if (!this._activePlayer) return;
        const player = this._players[this._activePlayer];
        if (!player || player.pending) return;
        try { player.proxy.call('Next', null, Gio.DBusCallFlags.NONE, -1, null, null); } 
        catch (e) { log(`[alcove] Next error: ${e.message}`); }
    }

    previous() {
        if (!this._activePlayer) return;
        const player = this._players[this._activePlayer];
        if (!player || player.pending) return;
        try { player.proxy.call('Previous', null, Gio.DBusCallFlags.NONE, -1, null, null); } 
        catch (e) { log(`[alcove] Previous error: ${e.message}`); }
    }

    setPosition(trackId, position) {
        if (!this._activePlayer) return;
        const player = this._players[this._activePlayer];
        if (!player || player.pending || !trackId) return;
        try { 
            player.proxy.call('SetPosition', new GLib.Variant('(ox)', [trackId, position]), Gio.DBusCallFlags.NONE, -1, null, null); 
        } catch (e) { log(`[alcove] SetPosition error: ${e.message}`); }
    }

    _startPositionPoll() {
        if (this._positionPollId) return; 
        this._pollErrors = 0;
        this._positionPollId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, () => {
            this._pollPosition();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _stopPositionPoll() {
        if (this._positionPollId) {
            GLib.source_remove(this._positionPollId);
            this._positionPollId = null;
        }
        this._pollErrors = 0;
    }

    _pollPosition() {
        if (!this._activePlayer) return;
        const player = this._players[this._activePlayer];
        if (!player || player.pending || player.status !== 'Playing') return;
        
        const busName = this._activePlayer;
        Gio.DBus.session.call(busName, '/org/mpris/MediaPlayer2', 'org.freedesktop.DBus.Properties', 'Get',
            new GLib.Variant('(ss)', ['org.mpris.MediaPlayer2.Player', 'Position']),
            new GLib.VariantType('(v)'), Gio.DBusCallFlags.NONE, -1, null,
            (conn, res) => {
                try {
                    const result = conn.call_finish(res);
                    const [value] = result.deep_unpack();
                    const position = Number(value.deep_unpack());
                    if (isNaN(position) || !isFinite(position)) { this._pollErrors++; return; }
                    this._pollErrors = 0;
                    if (this._players[busName]) {
                        this._players[busName].metadata.position = position;
                        if (this._callback) this._callback(this.getActiveMetadata());
                    }
                } catch (e) { this._pollErrors++; }
            }
        );
    }

    onStateChange(callback) { this._callback = callback; }

    destroy() {
        if (this._dbusSignalId) Gio.DBus.session.signal_unsubscribe(this._dbusSignalId);
        this._stopPositionPoll();
        this._players = {};
        this._activePlayer = null;
        this._callback = null;
    }
});

/* ============================================================
 * Bluetooth Controller
 * ============================================================ */
const BluetoothController = GObject.registerClass(
class BluetoothController extends GObject.Object {
    _init() {
        super._init();
        this._signalId = Gio.DBus.system.signal_subscribe(
            'org.bluez', 'org.freedesktop.DBus.Properties', 'PropertiesChanged',
            null, 'org.bluez.Device1', Gio.DBusSignalFlags.NONE,
            this._onPropertiesChanged.bind(this)
        );
    }

    _getBluetoothIcon(deviceClass) {
        if (!deviceClass) return 'bluetooth-symbolic';
        const majorClass = (deviceClass >> 8) & 0x1F;
        if (majorClass === 0x04) return 'audio-headphones-symbolic';
        if (majorClass === 0x05) {
            if ((deviceClass & 0x40) !== 0) return 'input-keyboard-symbolic';
            if ((deviceClass & 0x80) !== 0) return 'input-mouse-symbolic';
            return 'input-gaming-symbolic';
        }
        if (majorClass === 0x02) return 'phone-symbolic';
        if (majorClass === 0x01) return 'computer-symbolic';
        return 'bluetooth-symbolic';
    }

    _onPropertiesChanged(conn, sender, path, iface, signal, params) {
        const [ifaceName, changedProps, invalidated] = params.deep_unpack();
        if (ifaceName !== 'org.bluez.Device1') return;
        if ('Connected' in changedProps) {
            const connected = changedProps['Connected'].deep_unpack();
            if (connected) {
                Gio.DBus.system.call('org.bluez', path, 'org.freedesktop.DBus.Properties', 'GetAll',
                    new GLib.Variant('(s)', ['org.bluez.Device1']), new GLib.VariantType('(a{sv})'),
                    Gio.DBusCallFlags.NONE, -1, null,
                    (conn, res) => {
                        try {
                            const result = conn.call_finish(res);
                            const [propsDict] = result.deep_unpack();
                            const name = propsDict['Name'] ? propsDict['Name'].deep_unpack() : 'Unknown Device';
                            const deviceClass = propsDict['Class'] ? propsDict['Class'].deep_unpack() : 0;
                            const iconName = this._getBluetoothIcon(deviceClass);
                            if (this._callback) this._callback(name, iconName);
                        } catch (e) {
                            if (this._callback) this._callback('Unknown Device', 'bluetooth-symbolic');
                        }
                    }
                );
            }
        }
    }

    onDeviceConnected(callback) { this._callback = callback; }
    destroy() { if (this._signalId) Gio.DBus.system.signal_unsubscribe(this._signalId); }
});

/* ============================================================
 * Weather Controller
 * ============================================================ */
const WeatherController = GObject.registerClass(
class WeatherController extends GObject.Object {
    _init() {
        super._init();
        this._session = new Soup.Session();
        this._data = null;
        this._lat = ConfigManager.data.lat;
        this._lon = ConfigManager.data.lon;
        this._callback = null;
        this._fetchWeather();
        this._pollId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1800000, () => {
            this._fetchWeather();
            return GLib.SOURCE_CONTINUE;
        });
    }

    setLocation(lat, lon) {
        this._lat = lat; this._lon = lon;
        ConfigManager.data.lat = lat; ConfigManager.data.lon = lon;
        ConfigManager.save();
        this._fetchWeather();
    }

    _fetchWeather() {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${this._lat}&longitude=${this._lon}&current_weather=true&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto`;
        const msg = Soup.Message.new('GET', url);
        this._session.send_and_read_async(msg, GLib.PRIORITY_DEFAULT, null, (session, res) => {
            try {
                const bytes = session.send_and_read_finish(res);
                const text = new TextDecoder().decode(bytes.get_data());
                this._data = JSON.parse(text);
                if (this._callback) this._callback(this._data);
            } catch (e) { log(`[alcove] Weather fetch error: ${e.message}`); }
        });
    }

    _mapWeatherCode(code, isDay = true) {
        switch (code) {
            case 0: return isDay ? { icon: 'weather-clear-symbolic', desc: 'Clear sky' } : { icon: 'weather-clear-night-symbolic', desc: 'Clear sky' };
            case 1: case 2: case 3: return { icon: 'weather-few-clouds-symbolic', desc: 'Partly cloudy' };
            case 45: case 48: return { icon: 'weather-fog-symbolic', desc: 'Foggy' };
            case 51: case 53: case 55: return { icon: 'weather-showers-scattered-symbolic', desc: 'Drizzle' };
            case 61: case 63: case 65: return { icon: 'weather-showers-symbolic', desc: 'Rain' };
            case 71: case 73: case 75: return { icon: 'weather-snow-symbolic', desc: 'Snow' };
            case 80: case 81: case 82: return { icon: 'weather-showers-symbolic', desc: 'Rain Showers' };
            case 95: case 96: case 99: return { icon: 'weather-storm-symbolic', desc: 'Thunderstorm' };
            default: return { icon: 'weather-clear-night-symbolic', desc: 'Unknown' };
        }
    }

    getParsedData() {
        if (!this._data) return null;
        const current = this._data.current_weather;
        const daily = this._data.daily;
        const mapped = this._mapWeatherCode(current.weathercode, current.is_day === 1);
        const forecast = [];
        const unit = ConfigManager.data.tempUnit || 'C';
        const convertTemp = (c) => unit === 'F' ? (c * 9/5) + 32 : c;
        
        for (let i = 1; i <= 3; i++) {
            if (i >= daily.time.length) break;
            const dayMapped = this._mapWeatherCode(daily.weathercode[i], true);
            forecast.push({
                day: new Date(daily.time[i] + "T00:00:00").toLocaleDateString('en-US', { weekday: 'short' }),
                icon: dayMapped.icon,
                high: Math.round(convertTemp(daily.temperature_2m_max[i])),
                low: Math.round(convertTemp(daily.temperature_2m_min[i]))
            });
        }
        return { temp: Math.round(convertTemp(current.temperature)), icon: mapped.icon, desc: mapped.desc, forecast, unit };
    }

    onStateChange(callback) { this._callback = callback; }
    destroy() {
        if (this._pollId) GLib.source_remove(this._pollId);
        if (this._session) this._session.abort();
        this._session = null;
        this._callback = null;
    }
});

/* ============================================================
 * Battery Controller
 * ============================================================ */
const BatteryController = GObject.registerClass(
class BatteryController extends GObject.Object {
    _init() {
        super._init();
        this._proxy = null;
        this._percentage = 100;
        this._state = 0;
        this._timeToEmpty = 0;
        this._timeToFull = 0;
        
        Gio.DBusProxy.new(Gio.DBus.system, Gio.DBusProxyFlags.NONE, null,
            'org.freedesktop.UPower', '/org/freedesktop/UPower/devices/DisplayDevice',
            'org.freedesktop.UPower.Device', null,
            (source, res) => {
                try {
                    this._proxy = Gio.DBusProxy.new_finish(res);
                    this._readProps();
                    this._proxy.connect('g-properties-changed', () => this._readProps());
                } catch (e) { log(`[alcove] Battery init error: ${e.message}`); }
            }
        );
    }
    
    _readProps() {
        if (!this._proxy) return;
        try {
            const percentage = this._proxy.get_cached_property('Percentage');
            const state = this._proxy.get_cached_property('State');
            const timeToEmpty = this._proxy.get_cached_property('TimeToEmpty');
            const timeToFull = this._proxy.get_cached_property('TimeToFull');
            
            this._percentage = percentage ? percentage.deep_unpack() : 100;
            this._state = state ? state.deep_unpack() : 0;
            this._timeToEmpty = timeToEmpty ? timeToEmpty.deep_unpack() : 0;
            this._timeToFull = timeToFull ? timeToFull.deep_unpack() : 0;
            
            if (this._callback) this._callback(this.getData());
        } catch (e) { log(`[alcove] Battery read error: ${e.message}`); }
    }
    
    getData() {
        return {
            percentage: this._percentage,
            charging: this._state === 1 || this._state === 5,
            discharging: this._state === 2,
            fullyCharged: this._state === 4,
            timeToEmpty: this._timeToEmpty,
            timeToFull: this._timeToFull,
        };
    }
    
    onStateChange(callback) { this._callback = callback; }
    destroy() { this._proxy = null; this._callback = null; }
});

/* ============================================================
 * Process Monitor (Terminal Downloads)
 * ============================================================ */
const ProcessMonitor = GObject.registerClass(
class ProcessMonitor extends GObject.Object {
    _init() {
        super._init();
        this._downloads = {};
        this._activeDownloadId = null;
        this._tier2Active = null;
        this._tier2Data = null;
        this._session = new Soup.Session();
        
        this._pollId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, () => {
            this._scanProcesses();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _scanProcesses() {
        const procDir = Gio.File.new_for_path('/proc');
        const enumerator = procDir.enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null);
        let info;
        const currentPids = new Set();
        
        while ((info = enumerator.next_file(null))) {
            const name = info.get_name();
            if (/^\d+$/.test(name)) {
                const pid = parseInt(name);
                currentPids.add(pid);
                if (this._downloads[pid] || this._tier2Active === pid) continue;
                
                try {
                    const [ok, contents] = GLib.file_get_contents(`/proc/${pid}/cmdline`);
                    if (ok) {
                        const args = new TextDecoder().decode(contents).split('\0').filter(s => s.length > 0);
                        if (args.length > 0) this._evaluateProcess(pid, args);
                    }
                } catch (e) {}
            }
        }
        enumerator.close(null);
        
        for (const pid in this._downloads) {
            const p = this._downloads[pid];
            try {
                const file = Gio.File.new_for_path(p.fullPath);
                const fileInfo = file.query_info('standard::size', Gio.FileQueryInfoFlags.NONE, null);
                const currentSize = fileInfo.get_size();
                p.currentSize = currentSize;
                
                if (this._activeDownloadId === p.id) {
                    let progress = -1;
                    let body = this._formatSize(currentSize);
                    if (p.totalSize > 0) {
                        progress = currentSize / p.totalSize;
                        body = `${this._formatSize(currentSize)} / ${this._formatSize(p.totalSize)}`;
                    }
                    this._emit('update', { id: p.id, icon: 'folder-download-symbolic', title: `Downloading: ${p.outFile}`, body, progress });
                }
            } catch (e) {}
        }
        
        for (const pid in this._downloads) {
            if (!currentPids.has(parseInt(pid))) this._endDownload(parseInt(pid));
        }
        if (this._tier2Active && !currentPids.has(this._tier2Active)) this._endTier2(this._tier2Active);
    }

    _evaluateProcess(pid, args) {
        const exe = args[0].split('/').pop();
        if (['curl', 'wget'].includes(exe)) {
            let url = null, outFile = null;
            for (let i = 1; i < args.length; i++) {
                if (args[i].startsWith('http://') || args[i].startsWith('https://')) url = args[i];
                if (args[i] === '-o' && i + 1 < args.length) outFile = args[i+1];
                if (args[i] === '-O' && url) outFile = url.substring(url.lastIndexOf('/') + 1);
                if (args[i].startsWith('--output-document=')) outFile = args[i].split('=')[1];
                else if (args[i] === '--output-document' && i + 1 < args.length) outFile = args[i+1];
            }
            if (exe === 'wget' && !outFile && url) outFile = url.substring(url.lastIndexOf('/') + 1);
            
            if (url && outFile) {
                try {
                    const cwd = GLib.file_read_link(`/proc/${pid}/cwd`);
                    const fullPath = `${cwd}/${outFile}`;
                    this._downloads[pid] = { id: `proc-${pid}`, url, outFile, fullPath, totalSize: -1, currentSize: 0 };
                    this._promoteNextDownload();
                    this._fetchContentLength(url, (size) => { if (this._downloads[pid]) this._downloads[pid].totalSize = size; });
                } catch (e) {}
            }
        } else if (['apt', 'apt-get', 'dnf', 'yum', 'pacman', 'pip', 'pip3', 'npm', 'yarn', 'pnpm', 'git', 'docker', 'make', 'cmake'].includes(exe)) {
            if (exe === 'git' && !args.includes('clone') && !args.includes('pull') && !args.includes('push')) return;
            if (exe === 'python' || exe === 'python3') return;
            if (!this._tier2Active) this._startTier2(pid, exe, args.slice(1).join(' ').substring(0, 30));
        }
    }

    _promoteNextDownload() {
        if (this._activeDownloadId) return;
        const pids = Object.keys(this._downloads);
        if (pids.length > 0) {
            const pid = pids[pids.length - 1];
            const data = this._downloads[pid];
            this._activeDownloadId = data.id;
            this._emit('start', { id: data.id, icon: 'folder-download-symbolic', title: `Downloading: ${data.outFile}`, body: 'Starting...', progress: -1 });
        }
    }

    _endDownload(pid) {
        if (this._downloads[pid]) {
            if (this._activeDownloadId === this._downloads[pid].id) {
                this._emit('end', { id: this._activeDownloadId });
                this._activeDownloadId = null;
                this._promoteNextDownload();
                if (!this._activeDownloadId && this._tier2Active) {
                    this._emit('start', { id: `tier2-${this._tier2Active}`, icon: 'task-running-symbolic', title: this._tier2Data.title, body: this._tier2Data.body, progress: -1 });
                }
            }
            delete this._downloads[pid];
        }
    }

    _startTier2(pid, exe, args) {
        if (this._tier2Active) return;
        this._tier2Active = pid;
        this._tier2Data = { title: `Running: ${exe}`, body: args };
        if (!this._activeDownloadId) {
            this._emit('start', { id: `tier2-${pid}`, icon: 'task-running-symbolic', title: this._tier2Data.title, body: this._tier2Data.body, progress: -1 });
        }
    }

    _endTier2(pid) {
        if (this._tier2Active === pid) {
            if (!this._activeDownloadId) this._emit('end', { id: `tier2-${pid}` });
            this._tier2Active = null;
            this._tier2Data = null;
        }
    }

    _fetchContentLength(url, callback) {
        const msg = Soup.Message.new('HEAD', url);
        if (!msg) { callback(-1); return; }
        this._session.send_and_read_async(msg, GLib.PRIORITY_DEFAULT, null, (session, res) => {
            try {
                if (msg.get_status() === Soup.Status.OK) {
                    const headers = msg.get_response_headers();
                    const size = headers.get_content_length();
                    callback(size > 0 ? size : -1);
                } else { callback(-1); }
            } catch (e) { callback(-1); }
        });
    }

    _formatSize(bytes) {
        if (!bytes || bytes <= 0) return '0 B';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
        return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
    }

    onActivity(callback) { this._callback = callback; }
    _emit(action, data) { if (this._callback) this._callback(action, data); }

    destroy() {
        if (this._pollId) GLib.source_remove(this._pollId);
        if (this._session) this._session.abort();
        this._session = null;
        this._callback = null;
    }
});

/* ============================================================
 * UI Components
 * ============================================================ */
const ActionButton = GObject.registerClass(
class ActionButton extends St.Button {
    _init(label, callback) {
        super._init({ style_class: 'alcove-action-button', label, reactive: true, can_focus: true, track_hover: true });
        this._callback = callback;
        this.connect('clicked', () => { if (this._callback) this._callback(); });
        this.connect('button-press-event', () => { this._setParentSuppress(true); return Clutter.EVENT_PROPAGATE; });
        this.connect('button-release-event', () => {
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._setParentSuppress(false); return GLib.SOURCE_REMOVE; });
            return Clutter.EVENT_PROPAGATE;
        });
    }
    _setParentSuppress(state) {
        let parent = this.get_parent();
        while (parent) {
            if (parent instanceof FloatingIsland) { parent._suppressClick = state; break; }
            parent = parent.get_parent();
        }
    }
});

const IconButton = GObject.registerClass(
class IconButton extends St.Button {
    _init(iconName, size, callback) {
        super._init({ style_class: 'alcove-icon-button', reactive: true, can_focus: true, track_hover: true });
        this._callback = callback;
        this._icon = new St.Icon({ icon_name: iconName, icon_size: size, style_class: 'alcove-icon' });
        this.set_child(this._icon);
        this.connect('clicked', () => { if (this._callback) this._callback(); });
        this.set_pivot_point(0.5, 0.5);
        this.connect('button-press-event', () => {
            this._setParentSuppress(true);
            this.ease({ scale_x: 0.82, scale_y: 0.82, duration: 100, mode: Clutter.AnimationMode.EASE_OUT_QUAD });
            return Clutter.EVENT_PROPAGATE;
        });
        this.connect('button-release-event', () => {
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._setParentSuppress(false); return GLib.SOURCE_REMOVE; });
            this.ease({ scale_x: this.hover ? 1.08 : 1.0, scale_y: this.hover ? 1.08 : 1.0, duration: 250, mode: Clutter.AnimationMode.EASE_OUT_BACK });
            return Clutter.EVENT_PROPAGATE;
        });
        this.connect('notify::hover', () => {
            const pressed = (global.get_pointer()[2] & Clutter.ModifierType.BUTTON1_MASK) !== 0;
            if (!pressed) {
                this.ease({ scale_x: this.hover ? 1.08 : 1.0, scale_y: this.hover ? 1.08 : 1.0, duration: 150, mode: Clutter.AnimationMode.EASE_OUT_QUAD });
            }
        });
    }
    _setParentSuppress(state) {
        let parent = this.get_parent();
        while (parent) {
            if (parent instanceof FloatingIsland) { parent._suppressClick = state; break; }
            parent = parent.get_parent();
        }
    }
    setIcon(iconName) { this._icon.set_icon_name(iconName); }
});

const CalendarView = GObject.registerClass(
class CalendarView extends St.Widget {
    _init() {
        super._init({ style_class: 'alcove-calendar', x_expand: true, layout_manager: new Clutter.GridLayout() });
        this._layout = this.layout_manager;
        this._currentDate = new Date();
        this._dayButtons = [];
        this._accentColor = ConfigManager.data.accent;
        this._buildUI();
        this._updateCalendar();
    }

    setAccentColor(color) { this._accentColor = color; this._updateCalendar(); }

    _buildUI() {
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        for (let i = 0; i < 7; i++) {
            let label = new St.Label({ text: days[i], style_class: 'alcove-calendar-dow', x_align: Clutter.ActorAlign.CENTER, x_expand: true });
            this._layout.attach(label, i, 0, 1, 1);
        }
        for (let r = 1; r <= 6; r++) {
            for (let c = 0; c < 7; c++) {
                let btn = new St.Button({ style_class: 'alcove-calendar-day', label: '', x_expand: true, x_align: Clutter.ActorAlign.CENTER, reactive: true });
                this._layout.attach(btn, c, r, 1, 1);
                this._dayButtons.push(btn);
            }
        }
    }

    _updateCalendar() {
        const year = this._currentDate.getFullYear();
        const month = this._currentDate.getMonth();
        const firstDay = new Date(year, month, 1);
        let startDay = firstDay.getDay(); 
        startDay = startDay === 0 ? 6 : startDay - 1; 
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const today = new Date();
        const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

        for (let i = 0; i < 42; i++) {
            const btn = this._dayButtons[i];
            const dayNum = i - startDay + 1;
            if (i >= startDay && dayNum <= daysInMonth) {
                btn.label = `${dayNum}`;
                btn.visible = true;
                btn.remove_style_class_name('is-today');
                btn.set_style('');
                btn.opacity = 255; // Fix: Reset opacity
                if (btn._hoverId) { btn.disconnect(btn._hoverId); btn._hoverId = null; }
                if (isCurrentMonth && dayNum === today.getDate()) {
                    btn.add_style_class_name('is-today');
                    btn.set_style(`background-color: ${this._accentColor};`);
                    btn._hoverId = btn.connect('notify::hover', () => { btn.opacity = btn.hover ? 0.8 : 1.0; });
                }
            } else {
                btn.visible = false;
                if (btn._hoverId) { btn.disconnect(btn._hoverId); btn._hoverId = null; }
            }
        }
        this.updateTitle();
    }

    updateTitle() {
        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        if (this._onMonthChange) this._onMonthChange(`${monthNames[this._currentDate.getMonth()]} ${this._currentDate.getFullYear()}`);
    }

    prevMonth() { this._currentDate.setMonth(this._currentDate.getMonth() - 1); this._updateCalendar(); }
    nextMonth() { this._currentDate.setMonth(this._currentDate.getMonth() + 1); this._updateCalendar(); }
    setOnMonthChange(cb) { this._onMonthChange = cb; }
    resetToToday() { this._currentDate = new Date(); this._updateCalendar(); }
});

const FloatingIsland = GObject.registerClass(
class FloatingIsland extends St.Widget {
    _init(anchor) {
        super._init({
            style_class: 'alcove-floating', x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.START,
            reactive: true, track_hover: true, visible: false, opacity: 0,
        });
        this.set_pivot_point(0.5, 0.5);
        this._anchor = anchor; 
        this._state = 'idle'; 
        this._mode = 'none';  
        this._hasBody = false;
        this._hasActions = false;
        this._notification = null;
        this._mediaMetadata = null;
        this._isTransitioning = false;
        this._suppressClick = false;
        this._cityDropdown = null;
        this._stageEventId = null;
        this._weatherData = null;
        this._liveActivityData = null;
        this._indeterminateTimeline = null;
        this._seeking = false;
        this._seekCallback = null;
        this._mediaArtSession = new Soup.Session();

        this._content = new St.BoxLayout({
            style_class: 'alcove-floating-content', vertical: true,
            x_align: Clutter.ActorAlign.FILL, y_align: Clutter.ActorAlign.CENTER,
            x_expand: true, y_expand: true, reactive: false, clip_to_allocation: true,
        });

        this._topRow = new St.BoxLayout({
            style_class: 'alcove-floating-top', x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER, x_expand: true, reactive: false,
        });

        this._leftBtn = new IconButton('go-previous-symbolic', 14, () => this._calendar.prevMonth());
        this._leftBtn.add_style_class_name('alcove-nav-button');
        this._leftBtn.visible = false;
        
        this._topIcon = new St.Icon({ style_class: 'alcove-top-icon', visible: false });
        
        this._titleLabel = new St.Label({
            text: '', style_class: 'alcove-floating-title',
            y_align: Clutter.ActorAlign.CENTER, x_align: Clutter.ActorAlign.CENTER, x_expand: true,
        });
        
        this._rightBtn = new IconButton('go-next-symbolic', 14, () => this._calendar.nextMonth());
        this._rightBtn.add_style_class_name('alcove-nav-button');
        this._rightBtn.visible = false;

        this._topRow.add_child(this._leftBtn);
        this._topRow.add_child(this._topIcon);
        this._topRow.add_child(this._titleLabel);
        this._topRow.add_child(this._rightBtn);
        this._content.add_child(this._topRow);

        this._bodyLabel = new St.Label({
            text: '', style_class: 'alcove-floating-body',
            y_align: Clutter.ActorAlign.CENTER, x_align: Clutter.ActorAlign.CENTER, x_expand: true,
        });
        this._bodyLabel.clutter_text.line_wrap = true;
        this._bodyLabel.visible = false;
        this._content.add_child(this._bodyLabel);

        this._actionsBox = new St.BoxLayout({
            style_class: 'alcove-actions-row', x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER, x_expand: true,
        });
        this._actionsBox.visible = false;
        this._content.add_child(this._actionsBox);

        this._mediaArt = new St.Icon({ 
            style_class: 'alcove-media-art', 
            icon_name: 'media-optical-symbolic', 
            icon_size: 72, 
            visible: false 
        });
        this._content.add_child(this._mediaArt);

        this._mediaBox = new St.BoxLayout({
            style_class: 'alcove-media-row', x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER, x_expand: true,
        });
        this._mediaBox.visible = false;

        this._prevBtn = new IconButton('media-skip-backward-symbolic', 16, null);
        this._playPauseBtn = new IconButton('media-playback-start-symbolic', 20, null);
        this._nextBtn = new IconButton('media-skip-forward-symbolic', 16, null);

        this._mediaBox.add_child(this._prevBtn);
        this._mediaBox.add_child(this._playPauseBtn);
        this._mediaBox.add_child(this._nextBtn);
        this._content.add_child(this._mediaBox);

        this._mediaProgressBox = new St.BoxLayout({
            vertical: true, x_expand: true, x_align: Clutter.ActorAlign.FILL, style_class: 'alcove-progress-container'
        });

        this._progressTrack = new St.Widget({
            style_class: 'alcove-progress-track', x_expand: true, x_align: Clutter.ActorAlign.FILL, 
            y_align: Clutter.ActorAlign.CENTER, reactive: true, visible: false, opacity: 0, layout_manager: new Clutter.BinLayout(),
        });
        this._progressFill = new St.Widget({
            style_class: 'alcove-progress-fill', x_align: Clutter.ActorAlign.START, y_align: Clutter.ActorAlign.CENTER,
            x_expand: false, reactive: false, style: `background-color: ${ConfigManager.data.accent};`
        });
        this._progressFill.set_height(3);
        this._progressTrack.add_child(this._progressFill);

        // Manual Drag Action for Seeking
        this._progressTrack.connect('button-press-event', (actor, event) => {
            this._seeking = true;
            this._updateSeekFromEvent(event);
            return Clutter.EVENT_STOP;
        });

        this._progressTrack.connect('motion-event', (actor, event) => {
            if (this._seeking) {
                this._updateSeekFromEvent(event);
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        });

        let endSeek = () => {
            if (this._seeking) {
                this._seeking = false;
                if (this._mediaMetadata && this._mediaMetadata.length > 0 && this._seekCallback) {
                    let width = this._progressTrack.width;
                    let fillWidth = this._progressFill.width;
                    let ratio = width > 0 ? Math.max(0, Math.min(1, fillWidth / width)) : 0;
                    let position = Math.floor(ratio * this._mediaMetadata.length);
                    this._seekCallback(this._mediaMetadata.trackId, position);
                }
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        };

        this._progressTrack.connect('button-release-event', endSeek);
        this._progressTrack.connect('leave-event', endSeek);
        
        this._timeRow = new St.BoxLayout({ style_class: 'alcove-time-row', x_expand: true, x_align: Clutter.ActorAlign.FILL });
        this._timeElapsed = new St.Label({ text: '0:00', style_class: 'alcove-time-label', x_align: Clutter.ActorAlign.START, x_expand: true });
        this._timeRemaining = new St.Label({ text: '-0:00', style_class: 'alcove-time-label', x_align: Clutter.ActorAlign.END, x_expand: true });
        this._timeRow.add_child(this._timeElapsed);
        this._timeRow.add_child(this._timeRemaining);

        this._mediaProgressBox.add_child(this._progressTrack);
        this._mediaProgressBox.add_child(this._timeRow);
        this._content.add_child(this._mediaProgressBox);

        this._weatherBox = new St.BoxLayout({
            style_class: 'alcove-weather-container', vertical: true, x_align: Clutter.ActorAlign.CENTER, x_expand: true, visible: false
        });
        this._weatherCurrentBox = new St.BoxLayout({ style_class: 'alcove-weather-current', x_align: Clutter.ActorAlign.CENTER, x_expand: true });
        this._weatherIcon = new St.Icon({ icon_name: 'weather-clear-symbolic', icon_size: 32, style_class: 'alcove-icon' });
        const weatherInfo = new St.BoxLayout({ vertical: true, style_class: 'alcove-weather-info' });
        this._weatherTempLabel = new St.Label({ text: '--°', style_class: 'alcove-weather-temp' });
        this._weatherDescLabel = new St.Label({ text: 'Loading...', style_class: 'alcove-floating-body' });
        weatherInfo.add_child(this._weatherTempLabel);
        weatherInfo.add_child(this._weatherDescLabel);
        this._weatherCurrentBox.add_child(this._weatherIcon);
        this._weatherCurrentBox.add_child(weatherInfo);
        this._weatherBox.add_child(this._weatherCurrentBox);

        this._weatherForecastBox = new St.BoxLayout({ style_class: 'alcove-weather-forecast', x_align: Clutter.ActorAlign.CENTER, x_expand: true });
        this._weatherBox.add_child(this._weatherForecastBox);
        this._content.add_child(this._weatherBox);

        this._calendarBox = new St.BoxLayout({
            style_class: 'alcove-calendar-container', x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER, x_expand: true, visible: false
        });
        this._calendar = new CalendarView();
        this._calendar.setOnMonthChange((title) => { if (this._mode === 'calendar') this._titleLabel.set_text(title); });
        this._calendarBox.add_child(this._calendar);
        this._content.add_child(this._calendarBox);

        this._settingsBox = new St.BoxLayout({
            style_class: 'alcove-settings-container', vertical: true, x_align: Clutter.ActorAlign.CENTER, visible: false
        });

        const locBox = new St.BoxLayout({ vertical: true, x_expand: true, x_align: Clutter.ActorAlign.FILL });
        locBox.add_child(new St.Label({ text: 'CITY', style_class: 'alcove-settings-label', x_align: Clutter.ActorAlign.START }));
        this._cityBtn = new St.Button({ style_class: 'alcove-dropdown-btn', label: ConfigManager.data.cityName || 'Select City', x_expand: true, x_align: Clutter.ActorAlign.FILL });
        this._cityBtn.connect('button-press-event', () => this._setSuppress(true));
        this._cityBtn.connect('button-release-event', () => {
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._setSuppress(false); return GLib.SOURCE_REMOVE; });
            return Clutter.EVENT_PROPAGATE;
        });
        this._cityBtn.connect('clicked', () => this._toggleCityDropdown());
        locBox.add_child(this._cityBtn);
        this._settingsBox.add_child(locBox);

        const unitBox = new St.BoxLayout({ vertical: true, x_expand: true, style_class: 'alcove-settings-row', x_align: Clutter.ActorAlign.FILL });
        unitBox.add_child(new St.Label({ text: 'TEMPERATURE UNIT', style_class: 'alcove-settings-label', x_align: Clutter.ActorAlign.START }));
        const unitRow = new St.BoxLayout({ style_class: 'alcove-settings-colors' });
        this._unitCBtn = new St.Button({ style_class: 'alcove-dropdown-btn', label: '°C', x_expand: true, x_align: Clutter.ActorAlign.FILL });
        this._unitFBtn = new St.Button({ style_class: 'alcove-dropdown-btn', label: '°F', x_expand: true, x_align: Clutter.ActorAlign.FILL });

        const handleUnitClick = (unit) => {
            this._setSuppress(true);
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._setSuppress(false); return GLib.SOURCE_REMOVE; });
            if (this._onSetTempUnitCallback) this._onSetTempUnitCallback(unit);
            this.applyAccent(ConfigManager.data.accent);
            return Clutter.EVENT_PROPAGATE;
        };

        this._unitCBtn.connect('button-press-event', () => this._setSuppress(true));
        this._unitCBtn.connect('button-release-event', () => {
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._setSuppress(false); return GLib.SOURCE_REMOVE; });
            return Clutter.EVENT_PROPAGATE;
        });
        this._unitCBtn.connect('clicked', () => handleUnitClick('C'));

        this._unitFBtn.connect('button-press-event', () => this._setSuppress(true));
        this._unitFBtn.connect('button-release-event', () => {
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._setSuppress(false); return GLib.SOURCE_REMOVE; });
            return Clutter.EVENT_PROPAGATE;
        });
        this._unitFBtn.connect('clicked', () => handleUnitClick('F'));

        unitRow.add_child(this._unitCBtn);
        unitRow.add_child(this._unitFBtn);
        unitBox.add_child(unitRow);
        this._settingsBox.add_child(unitBox);

        const colorBox = new St.BoxLayout({ vertical: true, x_expand: true, style_class: 'alcove-settings-row', x_align: Clutter.ActorAlign.FILL });
        colorBox.add_child(new St.Label({ text: 'ACCENT COLOR', style_class: 'alcove-settings-label', x_align: Clutter.ActorAlign.START }));
        const colorRow = new St.BoxLayout({ style_class: 'alcove-settings-colors' });
        const colors = ['#3584E4', '#E01B24', '#33D17A', '#F6D32D', '#FF7800', '#9141AC'];
        this._colorSwatches = [];
        colors.forEach(color => {
            let btn = new St.Button({ style_class: 'alcove-color-swatch', style: `background-color: ${color};` });
            btn.color = color;
            if (color === ConfigManager.data.accent) btn.add_style_class_name('selected');
            btn.connect('button-press-event', () => this._setSuppress(true));
            btn.connect('button-release-event', () => {
                GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._setSuppress(false); return GLib.SOURCE_REMOVE; });
                return Clutter.EVENT_PROPAGATE;
            });
            btn.connect('clicked', () => { if (this._onSetAccentCallback) this._onSetAccentCallback(color); });
            colorRow.add_child(btn);
            this._colorSwatches.push(btn);
        });
        colorBox.add_child(colorRow);
        this._settingsBox.add_child(colorBox);

        this._content.add_child(this._settingsBox);
        this.add_child(this._content);

        this._swipeAccumulator = 0;
        this._touchMode = false;
        this._touchStartX = 0;
        this._activeTouches = [];

        this.connect('captured-event', (actor, event) => {
            const type = event.type();
            if (type === Clutter.EventType.TOUCHPAD_SWIPE) {
                if (event.get_touchpad_gesture_n_fingers() !== 2) return Clutter.EVENT_PROPAGATE;
                const phase = event.get_touchpad_gesture_phase();
                const dx = event.get_dx();
                if (phase === Clutter.TouchpadGesturePhase.BEGIN) {
                    this._swipeAccumulator = 0;
                } else if (phase === Clutter.TouchpadGesturePhase.UPDATE) {
                    this._swipeAccumulator += dx;
                    this._content.translation_x = Math.max(-150, Math.min(150, this._swipeAccumulator));
                    this._content.opacity = Math.max(100, 255 - Math.abs(this._swipeAccumulator));
                } else if (phase === Clutter.TouchpadGesturePhase.END || phase === Clutter.TouchpadGesturePhase.CANCEL) {
                    this._handleSwipeEnd(this._swipeAccumulator);
                }
                return Clutter.EVENT_STOP;
            }

            if (type === Clutter.EventType.TOUCH_BEGIN) {
                const seq = event.get_event_sequence();
                if (seq) {
                    const seqId = seq.to_string();
                    if (!this._activeTouches.find(t => t.id === seqId)) {
                        this._activeTouches.push({ id: seqId, x: event.get_coords()[0] });
                    }
                }
                if (this._activeTouches.length === 2) {
                    this._touchMode = true;
                    this._touchStartX = (this._activeTouches[0].x + this._activeTouches[1].x) / 2;
                }
            } else if (type === Clutter.EventType.TOUCH_UPDATE) {
                if (this._touchMode) {
                    const currentX = event.get_coords()[0];
                    const dx = currentX - this._touchStartX;
                    this._content.translation_x = Math.max(-150, Math.min(150, dx));
                    this._content.opacity = Math.max(100, 255 - Math.abs(dx));
                }
                const seq = event.get_event_sequence();
                if (seq) {
                    const seqId = seq.to_string();
                    const touch = this._activeTouches.find(t => t.id === seqId);
                    if (touch) touch.x = event.get_coords()[0];
                }
            } else if (type === Clutter.EventType.TOUCH_END || type === Clutter.EventType.TOUCH_CANCEL) {
                const seq = event.get_event_sequence();
                if (seq) {
                    const seqId = seq.to_string();
                    this._activeTouches = this._activeTouches.filter(t => t.id !== seqId);
                }
                if (this._touchMode && this._activeTouches.length < 2) {
                    this._handleSwipeEnd(this._content.translation_x);
                    this._touchMode = false;
                }
            }

            if (type === Clutter.EventType.SCROLL) {
                const direction = event.get_scroll_direction();
                if (direction === Clutter.ScrollDirection.LEFT) {
                    this._handleSwipeEnd(-60);
                    return Clutter.EVENT_STOP;
                } else if (direction === Clutter.ScrollDirection.RIGHT) {
                    this._handleSwipeEnd(60);
                    return Clutter.EVENT_STOP;
                }
            }
            return Clutter.EVENT_PROPAGATE;
        });

        this.connect('button-release-event', () => {
            if (!this._suppressClick && this._onClick) this._onClick();
            this._suppressClick = false;
            return Clutter.EVENT_PROPAGATE;
        });

        this._hovered = false;
        this._leaveCount = 0; 
        this._hoverCheckId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 60, () => {
            if (!this.visible) return GLib.SOURCE_CONTINUE;
            try {
                const [mx, my, buttons] = global.get_pointer();
                const [sx, sy] = this.get_transformed_position();
                let sw = this.get_width();
                let sh = this.get_height();
                if (sw <= 0) sw = this.get_preferred_width(-1)[1];
                if (sh <= 0) sh = this.get_preferred_height(-1)[1];
                const inside = mx >= sx && mx <= sx + sw && my >= sy && my <= sy + sh;
                
                if (inside && !this._hovered) {
                    this._hovered = true;
                    this._leaveCount = 0;
                    if (this._state === 'compact') this._expand();
                } else if (!inside && this._hovered) {
                    this._leaveCount++;
                    if (this._leaveCount >= 3) {
                        this._hovered = false;
                        this._leaveCount = 0;
                        if (this._state === 'expanded') this._collapse();
                        else if (this._state === 'compact') this.dismiss();
                    }
                } else { this._leaveCount = 0; }
            } catch(e) { log(`[alcove] Hover poll error: ${e.message}`); }
            return GLib.SOURCE_CONTINUE;
        });
    }

    applyAccent(color) {
        ConfigManager.data.accent = color;
        if (this._progressFill) this._progressFill.set_style(`background-color: ${color};`);
        if (this._calendar) this._calendar.setAccentColor(color);
        const accentStyle = `background-color: ${color}; color: #fff;`;
        if (ConfigManager.data.tempUnit === 'C') {
            this._unitCBtn.set_style(accentStyle);
            this._unitFBtn.set_style('');
        } else {
            this._unitCBtn.set_style('');
            this._unitFBtn.set_style(accentStyle);
        }
        if (this._colorSwatches) {
            this._colorSwatches.forEach(s => {
                if (s.color === color) s.add_style_class_name('selected');
                else s.remove_style_class_name('selected');
            });
        }
    }

    _toggleCityDropdown() {
        if (this._cityDropdown) { this._closeCityDropdown(); return; }
        this._cityDropdown = new St.ScrollView({
            style_class: 'alcove-dropdown-menu', visible: true,
            hscrollbar_policy: St.PolicyType.NEVER, vscrollbar_policy: St.PolicyType.AUTOMATIC
        });
        const list = new St.BoxLayout({ vertical: true, style_class: 'alcove-dropdown-list' });
        this._cityDropdown.set_child(list);
        CITIES.forEach(city => {
            const item = new St.Button({ style_class: 'alcove-dropdown-item', label: city.name, x_expand: true, x_align: Clutter.ActorAlign.FILL });
            if (city.name === ConfigManager.data.cityName) item.add_style_class_name('selected');
            item.connect('clicked', () => {
                this._cityBtn.label = city.name;
                if (this._onSetLocationCallback) this._onSetLocationCallback(city);
                this._closeCityDropdown();
            });
            list.add_child(item);
        });
        Main.uiGroup.add_child(this._cityDropdown);
        let [px, py] = this._cityBtn.get_transformed_position();
        let [pw, ph] = this._cityBtn.get_size();
        this._cityDropdown.set_width(pw);
        this._cityDropdown.set_position(px, py + ph + 4);
        let [minHeight, naturalHeight] = this._cityDropdown.get_preferred_height(-1);
        if (naturalHeight > 200) this._cityDropdown.set_height(200);

        this._stageEventId = global.stage.connect('captured-event', (stage, event) => {
            if (event.type() === Clutter.EventType.BUTTON_PRESS) {
                const [x, y] = event.get_coords();
                let [dx, dy] = this._cityDropdown.get_transformed_position();
                let dw = this._cityDropdown.width;
                let dh = this._cityDropdown.height;
                if (!(x >= dx && x <= dx + dw && y >= dy && y <= dy + dh)) {
                    let [bx, by] = this._cityBtn.get_transformed_position();
                    let [bw, bh] = this._cityBtn.get_size();
                    if (!(x >= bx && x <= bx + bw && y >= by && y <= by + bh)) {
                        this._closeCityDropdown();
                    }
                }
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }

    _closeCityDropdown() {
        if (this._cityDropdown) { this._cityDropdown.destroy(); this._cityDropdown = null; }
        if (this._stageEventId) { global.stage.disconnect(this._stageEventId); this._stageEventId = null; }
    }

    _setSuppress(state) { this._suppressClick = state; }

    _easeBack() {
        this._content.ease({ translation_x: 0, opacity: 255, duration: 250, mode: Clutter.AnimationMode.EASE_OUT_BACK });
    }

    _handleSwipeEnd(distance) {
        const availableModes = [];
        if (this._mediaMetadata) availableModes.push('media');
        availableModes.push('weather');
        availableModes.push('calendar');
        availableModes.push('settings');

        let currentIndex = availableModes.indexOf(this._mode);
        if (currentIndex === -1) currentIndex = 0;

        if (distance < -50) {
            const nextIndex = (currentIndex + 1) % availableModes.length;
            this._switchMode(availableModes[nextIndex]);
        } else if (distance > 50) {
            const prevIndex = (currentIndex - 1 + availableModes.length) % availableModes.length;
            this._switchMode(availableModes[prevIndex]);
        } else {
            this._easeBack();
        }
    }

    showNotification(title, body, notification, iconName = null) {
        if (this._expandTimeout) { GLib.source_remove(this._expandTimeout); this._expandTimeout = null; }
        this._mode = 'notification';
        this._hasBody = !!body && body.length > 0;
        this._notification = notification;
        this._topIcon.set_icon_name(iconName);
        this._topIcon.visible = !!iconName;
        this._titleLabel.set_text(title);
        this._bodyLabel.set_text(body || '');
        this._bodyLabel.visible = false;
        this._buildActions(notification);
        this._mediaBox.visible = false;
        this._mediaArt.visible = false;
        this._mediaProgressBox.visible = false;
        this._calendarBox.visible = false;
        this._weatherBox.visible = false;
        this._settingsBox.visible = false;
        this._leftBtn.visible = false;
        this._rightBtn.visible = false;
        this._setupWidth();
        this._animateIn();
        if (this._hasBody || this._hasActions) {
            this._expandTimeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 800, () => {
                if (this._state === 'compact') this._expand();
                this._expandTimeout = null;
                return GLib.SOURCE_REMOVE;
            });
        }
    }

    showLiveActivity(icon, title, body, progress = -1) {
        if (this._expandTimeout) { GLib.source_remove(this._expandTimeout); this._expandTimeout = null; }
        this._mode = 'live-activity';
        this._hasBody = !!body && body.length > 0;
        this._notification = null;
        this._liveActivityData = { icon, title, body, progress };
        this._topIcon.set_icon_name(icon);
        this._topIcon.visible = !!icon;
        this._titleLabel.set_text(title);
        this._bodyLabel.set_text(body || '');
        this._bodyLabel.visible = false;
        this._mediaBox.visible = false;
        this._mediaArt.visible = false;
        this._mediaProgressBox.visible = false;
        this._calendarBox.visible = false;
        this._weatherBox.visible = false;
        this._settingsBox.visible = false;
        this._leftBtn.visible = false;
        this._rightBtn.visible = false;
        this._setupWidth();
        this._animateIn();
        this._updateLiveProgress(progress);
        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._updateLiveProgress(progress); return GLib.SOURCE_REMOVE; });
        if (this._hasBody) {
            this._expandTimeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 800, () => {
                if (this._state === 'compact') this._expand();
                this._expandTimeout = null;
                return GLib.SOURCE_REMOVE;
            });
        }
    }

    updateLiveActivity(icon, title, body, progress = -1) {
        this._liveActivityData = { icon, title, body, progress };
        if (this._mode !== 'live-activity') return;
        const wasExpanded = this._state === 'expanded';
        this._topIcon.set_icon_name(icon);
        this._topIcon.visible = !!icon;
        this._titleLabel.set_text(title);
        this._bodyLabel.set_text(body || '');
        this._hasBody = !!body && body.length > 0;
        if (wasExpanded) this._bodyLabel.visible = this._hasBody;
        this._setupWidth();
        this._updateLiveProgress(progress);
        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._updateLiveProgress(progress); return GLib.SOURCE_REMOVE; });
        if (wasExpanded) {
            const targetH = this._getTargetHeight();
            this.ease({ height: targetH, duration: 250, mode: Clutter.AnimationMode.EASE_OUT_QUAD });
        }
    }

    hideLiveActivity() {
        if (this._mode !== 'live-activity') return;
        this._liveActivityData = null;
        this.dismiss();
    }

    _updateLiveProgress(progress) {
        if (progress >= 0) { // Fix: Catch any positive progress
            const clampedProgress = Math.min(1, progress); // Fix: Clamp to 1
            this._progressTrack.visible = true;
            this._mediaProgressBox.visible = true;
            this._stopIndeterminateAnimation();
            const trackWidth = this._progressTrack.get_width();
            if (trackWidth > 0) this._progressFill.set_width(Math.floor(trackWidth * clampedProgress));
            else this._progressFill.set_width(Math.floor(300 * clampedProgress));
            this._timeElapsed.set_text(`${Math.round(clampedProgress * 100)}%`);
            this._timeRemaining.set_text('');
        } else if (progress === -1) {
            this._progressTrack.visible = true;
            this._mediaProgressBox.visible = true;
            this._startIndeterminateAnimation();
            this._timeElapsed.set_text('');
            this._timeRemaining.set_text('');
        } else {
            this._progressTrack.visible = false;
            this._mediaProgressBox.visible = false;
            this._stopIndeterminateAnimation();
        }
    }

    _startIndeterminateAnimation() {
        if (this._indeterminateTimeline) return;
        this._progressFill.set_width(40);
        this._progressFill.translation_x = -40;
        this._indeterminateTimeline = new Clutter.Timeline({ duration: 1200, repeat_count: -1 });
        this._indeterminateTimeline.connect('new-frame', (timeline, msecs) => {
            const progress = msecs / timeline.duration;
            const trackWidth = this._progressTrack.width;
            if (trackWidth > 0) {
                const fillWidth = 40;
                const startX = -fillWidth;
                const endX = trackWidth;
                this._progressFill.translation_x = startX + (endX - startX) * progress;
            }
        });
        this._indeterminateTimeline.start();
    }

    _stopIndeterminateAnimation() {
        if (this._indeterminateTimeline) {
            this._indeterminateTimeline.stop();
            this._indeterminateTimeline = null;
            this._progressFill.translation_x = 0;
        }
    }

    showMedia(metadata, playPauseCb, nextCb, prevCb, seekCb) {
        this._mediaMetadata = metadata;
        this._seekCallback = seekCb;
        if (this._mode === 'media' && this.visible) {
            this._updateMediaMetadata(metadata);
            return;
        }
        this._mode = 'media';
        this._notification = null;
        this._hasActions = false;
        this._topIcon.visible = false;
        this._updateMediaMetadata(metadata);
        this._prevBtn._callback = prevCb;
        this._playPauseBtn._callback = playPauseCb;
        this._nextBtn._callback = nextCb;
        this._mediaBox.visible = false;
        this._mediaBox.opacity = 0;
        this._mediaArt.visible = false;
        this._actionsBox.visible = false;
        this._calendarBox.visible = false;
        this._weatherBox.visible = false;
        this._settingsBox.visible = false;
        this._leftBtn.visible = false;
        this._rightBtn.visible = false;
        this._mediaProgressBox.visible = true;
        this._progressTrack.visible = true;
        this._progressTrack.opacity = 255;
        this.updateProgress(metadata.position || 0, metadata.length || 0);
        this._setupWidth();
        this._animateIn();
        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this.updateProgress(metadata.position || 0, metadata.length || 0); return GLib.SOURCE_REMOVE; });
    }

    showWeather(data) {
        if (this._mode === 'weather' && this.visible) { this.updateWeather(data); return; }
        this._mode = 'weather';
        this._notification = null;
        this._hasActions = false;
        this._topIcon.visible = false;
        this._bodyLabel.visible = false;
        this._hasBody = false;
        this.updateWeather(data);
        this._mediaBox.visible = false;
        this._mediaArt.visible = false;
        this._mediaProgressBox.visible = false;
        this._actionsBox.visible = false;
        this._calendarBox.visible = false;
        this._settingsBox.visible = false;
        this._leftBtn.visible = false;
        this._rightBtn.visible = false;
        this._weatherBox.visible = false;
        this._titleLabel.set_text('Weather');
        this._setupWidth();
        this._animateIn();
    }

    updateWeather(data) {
        if (!data) return;
        this._weatherIcon.set_icon_name(data.icon);
        this._weatherTempLabel.set_text(`${data.temp}°${data.unit}`);
        this._weatherDescLabel.set_text(data.desc);
        this._weatherForecastBox.destroy_all_children();
        data.forecast.forEach(day => {
            const dayBox = new St.BoxLayout({ style_class: 'alcove-weather-forecast-day', vertical: true, x_align: Clutter.ActorAlign.CENTER });
            dayBox.add_child(new St.Label({ text: day.day, style_class: 'alcove-floating-body' }));
            dayBox.add_child(new St.Icon({ icon_name: day.icon, icon_size: 18, style_class: 'alcove-icon' }));
            dayBox.add_child(new St.Label({ text: `${day.high}° ${day.low}°`, style_class: 'alcove-floating-body' }));
            this._weatherForecastBox.add_child(dayBox);
        });
    }

    showCalendar() {
        if (this._mode === 'calendar' && this.visible) return;
        this._mode = 'calendar';
        this._notification = null;
        this._hasActions = false;
        this._topIcon.visible = false;
        this._bodyLabel.visible = false;
        this._hasBody = false;
        this._leftBtn.visible = true;
        this._rightBtn.visible = true;
        this._calendar.resetToToday();
        this._calendar.updateTitle();
        this._mediaBox.visible = false;
        this._mediaArt.visible = false;
        this._mediaProgressBox.visible = false;
        this._actionsBox.visible = false;
        this._weatherBox.visible = false;
        this._settingsBox.visible = false;
        this._calendarBox.visible = false; 
        this._setupWidth();
        this._animateIn();
    }

    showSettings() {
        if (this._mode === 'settings' && this.visible) return;
        this._mode = 'settings';
        this._notification = null;
        this._hasActions = false;
        this._topIcon.visible = false;
        this._bodyLabel.visible = false;
        this._hasBody = false;
        this._titleLabel.set_text('Settings');
        this._mediaBox.visible = false;
        this._mediaArt.visible = false;
        this._mediaProgressBox.visible = false;
        this._actionsBox.visible = false;
        this._weatherBox.visible = false;
        this._calendarBox.visible = false;
        this._leftBtn.visible = false;
        this._rightBtn.visible = false;
        this._settingsBox.visible = false;
        this._setupWidth();
        this._animateIn();
    }

    _switchMode(newMode, fromSwipe = false) {
        if (this._mode === newMode) return;
        this._mode = newMode;
        
        // Hide body label unless it's notification/live-activity/media
        if (newMode !== 'notification' && newMode !== 'live-activity' && newMode !== 'media') {
            this._bodyLabel.visible = false;
            this._hasBody = false;
        }
        
        if (newMode === 'media') {
            this._mediaBox.visible = this._state === 'expanded';
            this._mediaArt.visible = this._state === 'expanded';
            this._mediaProgressBox.visible = true;
            this._progressTrack.visible = true;
            this._calendarBox.visible = false;
            this._weatherBox.visible = false;
            this._settingsBox.visible = false;
            this._leftBtn.visible = false;
            this._rightBtn.visible = false;
            this._updateMediaMetadata(this._mediaMetadata);
        } else if (newMode === 'weather') {
            this._mediaBox.visible = false;
            this._mediaArt.visible = false;
            this._mediaProgressBox.visible = false;
            this._progressTrack.visible = false;
            this._calendarBox.visible = false;
            this._weatherBox.visible = this._state === 'expanded';
            this._settingsBox.visible = false;
            this._leftBtn.visible = false;
            this._rightBtn.visible = false;
            this._titleLabel.set_text('Weather');
            if (this._weatherData) this.updateWeather(this._weatherData);
        } else if (newMode === 'calendar') {
            this._mediaBox.visible = false;
            this._mediaArt.visible = false;
            this._mediaProgressBox.visible = false;
            this._progressTrack.visible = false;
            this._calendarBox.visible = this._state === 'expanded';
            this._weatherBox.visible = false;
            this._settingsBox.visible = false;
            this._leftBtn.visible = true;
            this._rightBtn.visible = true;
            this._calendar.updateTitle();
        } else if (newMode === 'settings') {
            this._mediaBox.visible = false;
            this._mediaArt.visible = false;
            this._mediaProgressBox.visible = false;
            this._progressTrack.visible = false;
            this._calendarBox.visible = false;
            this._weatherBox.visible = false;
            this._settingsBox.visible = this._state === 'expanded';
            this._leftBtn.visible = false;
            this._rightBtn.visible = false;
            this._titleLabel.set_text('Settings');
        }
        this._setupWidth();
        if (this._state === 'expanded') {
            const targetH = this._getTargetHeight();
            this.ease({ height: targetH, duration: 300, mode: Clutter.AnimationMode.EASE_OUT_QUAD });
        }
        this._easeBack();
    }

    _updateMediaMetadata(metadata) {
        this._mediaMetadata = metadata;
        if (this._mode !== 'media') return;
        const title = metadata.title || 'Unknown Track';
        const artist = metadata.artist || '';
        this._titleLabel.set_text(title);
        this._bodyLabel.set_text(artist);
        this._hasBody = artist.length > 0;
        this._bodyLabel.visible = this._state === 'expanded' && this._hasBody;
        const isPlaying = metadata.status === 'Playing';
        this._playPauseBtn.setIcon(isPlaying ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic');
        
        // Load Art into Expanded View
        this._loadMediaArt(metadata.artUrl);
    }

    _loadMediaArt(url) {
        if (!url) {
            this._mediaArt.set_icon_name('media-optical-symbolic');
            this._mediaArt.set_gicon(null);
            return;
        }
        if (url.startsWith('/')) url = `file://${url}`;
        if (url.startsWith('file://')) {
            const file = Gio.File.new_for_uri(url);
            const icon = new Gio.FileIcon({ file });
            this._mediaArt.set_gicon(icon);
        } else if (url.startsWith('http://') || url.startsWith('https://')) {
            const msg = Soup.Message.new('GET', url);
            if (!msg) return;
            this._mediaArtSession.send_and_read_async(msg, GLib.PRIORITY_DEFAULT, null, (session, res) => {
                try {
                    const bytes = session.send_and_read_finish(res);
                    if (bytes && bytes.get_size() > 0) {
                        const tempPath = `${GLib.get_tmp_dir()}/alcove_media_art.jpg`; // Fix: Fixed filename
                        const tempFile = Gio.File.new_for_path(tempPath);
                        tempFile.replace_contents(bytes.get_data(), null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
                        const icon = new Gio.FileIcon({ file: tempFile });
                        this._mediaArt.set_gicon(icon);
                    }
                } catch (e) {}
            });
        }
    }

    _formatTime(us) {
        const totalSeconds = Math.floor(us / 1000000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }

    _updateSeekFromEvent(event) {
        let [x, y] = event.get_coords();
        let [tx, ty] = this._progressTrack.get_transformed_position();
        let relX = x - tx;
        let width = this._progressTrack.width;
        if (width <= 0) return;
        let ratio = Math.max(0, Math.min(1, relX / width));
        this._progressFill.set_width(Math.floor(width * ratio));
        if (this._mediaMetadata && this._mediaMetadata.length > 0) {
            this._timeElapsed.set_text(this._formatTime(ratio * this._mediaMetadata.length));
        }
    }

    updateProgress(position, length) {
        if (this._seeking) return;
        if (!length || length <= 0) {
            this._progressFill.set_width(0);
            this._timeElapsed.set_text('0:00');
            this._timeRemaining.set_text('0:00');
            return;
        }
        const ratio = Math.min(1.0, Math.max(0, position / length));
        const trackWidth = this._progressTrack.get_width();
        if (trackWidth > 0) this._progressFill.set_width(Math.floor(trackWidth * ratio));
        this._timeElapsed.set_text(this._formatTime(position));
        this._timeRemaining.set_text(`-${this._formatTime(length - position)}`);
    }

    hideMedia() {
        if (this._mode !== 'media') return;
        this._mediaProgressBox.visible = false;
        this._progressTrack.visible = false;
        this._mediaArt.visible = false;
        this.dismiss();
    }

    _setupWidth() {
        const monitor = Main.layoutManager.primaryMonitor;
        if (!monitor) return;
        const maxWidth = 380; 
        this.set_width(maxWidth);
        const innerWidth = maxWidth - 40; 
        this._content.set_width(innerWidth);
        this._titleLabel.set_width(innerWidth);
        this._bodyLabel.set_width(innerWidth);
        this._calendarBox.set_width(innerWidth);
        this._weatherBox.set_width(innerWidth);
        this._settingsBox.set_width(240);
        this._settingsBox.set_x_align(Clutter.ActorAlign.CENTER);
        this._titleLabel.set_x_expand(true);
        this._bodyLabel.set_x_expand(true);
        this._titleLabel.set_x_align(Clutter.ActorAlign.CENTER);
        this._bodyLabel.set_x_align(Clutter.ActorAlign.CENTER);
        const titleCt = this._titleLabel.clutter_text;
        const bodyCt = this._bodyLabel.clutter_text;
        titleCt.line_wrap = true;
        bodyCt.line_wrap = true;
        titleCt.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
        bodyCt.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
        titleCt.alignment = Pango.Alignment.CENTER;
        bodyCt.alignment = Pango.Alignment.CENTER;

        let islandX, islandY;
        if (this._anchor && this._anchor.get_stage()) {
            const [px, py] = this._anchor.get_transformed_position();
            const pw = this._anchor.get_width();
            const ph = this._anchor.get_height();
            islandX = Math.floor(px + pw / 2 - maxWidth / 2);
            islandY = py + ph + 4;
        } else {
            islandX = monitor.x + Math.floor((monitor.width - maxWidth) / 2);
            islandY = Main.panel.height + 4;
        }
        const minX = monitor.x + 10;
        const maxX = monitor.x + monitor.width - maxWidth - 10;
        islandX = Math.max(minX, Math.min(islandX, maxX));
        this.set_position(islandX, islandY);
    }

    _animateIn() {
        this.set_scale(0.3, 0.5);
        this.translation_y = -20;
        this.opacity = 0;
        this.visible = true;
        this._state = 'compact';
        this.ease({
            opacity: 255, scale_x: 1.0, scale_y: 1.0, translation_y: 0,
            duration: 350, mode: Clutter.AnimationMode.EASE_OUT_BACK,
        });
    }

    _getTargetHeight() {
        const topH = this._topRow.get_preferred_height(-1)[1];
        let contentH = topH;
        if (this._mode === 'notification' || this._mode === 'live-activity') {
            if (this._hasBody && this._bodyLabel.visible) {
                contentH += 6 + 2 + this._measureWrappedTextHeight(this._bodyLabel, this._bodyLabel.get_width());
            }
            // Fix: Include progress box height for live activities
            if (this._mode === 'live-activity' && this._mediaProgressBox.visible) {
                contentH += 6 + 6 + this._mediaProgressBox.get_preferred_height(-1)[1];
            }
            if (this._mode === 'notification' && this._hasActions && this._actionsBox.visible) {
                contentH += 6 + 6 + this._actionsBox.get_preferred_height(-1)[1];
            }
        } else if (this._mode === 'media') {
            if (this._mediaArt.visible) contentH += 6 + 6 + this._mediaArt.get_preferred_height(-1)[1];
            if (this._hasBody && this._bodyLabel.visible) contentH += 6 + 2 + this._measureWrappedTextHeight(this._bodyLabel, this._bodyLabel.get_width());
            if (this._mediaBox.visible) contentH += 6 + 6 + this._mediaBox.get_preferred_height(-1)[1];
            if (this._mediaProgressBox.visible) contentH += 6 + 6 + this._mediaProgressBox.get_preferred_height(-1)[1];
        } else if (this._mode === 'weather') {
            if (this._weatherBox.visible) contentH += 6 + 6 + this._weatherBox.get_preferred_height(-1)[1];
        } else if (this._mode === 'calendar') {
            if (this._calendarBox.visible) contentH += 6 + 6 + this._calendarBox.get_preferred_height(-1)[1];
        } else if (this._mode === 'settings') {
            if (this._settingsBox.visible) contentH += 6 + 6 + this._settingsBox.get_preferred_height(-1)[1];
        }
        return contentH + 24; 
    }

    _expand() {
        if (this._state === 'expanded') return;
        this._state = 'expanded';
        const elementsToFade = [];
        if (this._mode === 'notification' || this._mode === 'live-activity') {
            if (this._hasBody) { this._bodyLabel.visible = true; elementsToFade.push(this._bodyLabel); }
            if (this._mode === 'notification' && this._hasActions) { this._actionsBox.visible = true; elementsToFade.push(this._actionsBox); }
        } else if (this._mode === 'media') {
            this._mediaArt.visible = true;
            elementsToFade.push(this._mediaArt);
            if (this._hasBody) { this._bodyLabel.visible = true; elementsToFade.push(this._bodyLabel); }
            this._mediaBox.visible = true;
            elementsToFade.push(this._mediaBox);
        } else if (this._mode === 'weather') {
            this._weatherBox.visible = true;
            elementsToFade.push(this._weatherBox);
        } else if (this._mode === 'calendar') {
            this._calendarBox.visible = true;
            elementsToFade.push(this._calendarBox);
        } else if (this._mode === 'settings') {
            this._settingsBox.visible = true;
            elementsToFade.push(this._settingsBox);
        }
        const targetH = this._getTargetHeight();
        elementsToFade.forEach((el, i) => {
            el.opacity = 0;
            el.ease({ opacity: 255, duration: 200, delay: i * 50, mode: Clutter.AnimationMode.EASE_OUT_QUAD });
        });
        this.ease({ height: targetH, duration: 250, mode: Clutter.AnimationMode.EASE_OUT_QUAD });
    }

    _collapse() {
        if (this._state !== 'expanded') return;
        this._state = 'compact';
        if (this._hasBody) this._bodyLabel.visible = false;
        if (this._hasActions) this._actionsBox.visible = false;
        if (this._mode === 'media') {
            this._mediaBox.visible = false;
            this._mediaArt.visible = false;
        }
        if (this._mode === 'weather') this._weatherBox.visible = false;
        if (this._mode === 'calendar') this._calendarBox.visible = false;
        if (this._mode === 'settings') this._settingsBox.visible = false;
        this.queue_relayout();
        const compactH = this.get_preferred_height(this.get_width())[1]; 
        this.ease({ height: compactH, duration: 200, mode: Clutter.AnimationMode.EASE_OUT_QUAD });
    }

    _measureWrappedTextHeight(label, width) {
        try {
            const textActor = label.clutter_text;
            const layout = Pango.Layout.new(textActor.get_pango_context());
            layout.set_text(textActor.text, -1);
            const themeNode = label.get_theme_node();
            const desc = themeNode ? themeNode.get_font() : null;
            if (desc) layout.set_font_description(desc);
            layout.set_width(Pango.units_from_double(width));
            layout.set_wrap(Pango.WrapMode.WORD_CHAR);
            layout.set_ellipsize(Pango.EllipsizeMode.NONE);
            const [, height] = layout.get_pixel_size();
            return height;
        } catch (e) { return label.get_preferred_height(-1)[1]; }
    }

    _buildActions(notification) {
        this._actionsBox.destroy_all_children();
        this._actionsBox.visible = false;
        this._hasActions = false;
        if (!notification) return;
        const actions = notification.actions || notification._actions || [];
        const filtered = actions.filter(a => {
            const id = (a.id || '').toLowerCase();
            const label = (a.label || '').toLowerCase();
            return id !== 'dismiss' && id !== 'close' && label !== 'dismiss' && label !== 'close';
        });
        const toShow = filtered.slice(0, 3);
        if (toShow.length === 0) return;
        this._hasActions = true;
        toShow.forEach(action => {
            const btn = new ActionButton(action.label || action.id, () => {
                if (this._notification) this._notification.activateAction(action.id);
                this._dismissParent();
            });
            this._actionsBox.add_child(btn);
        });
    }

    _dismissParent() {
        if (this._dismissCallback) this._dismissCallback();
        this.dismiss();
    }

    setDismissCallback(cb) { this._dismissCallback = cb; }

    dismiss() {
        this._closeCityDropdown();
        this._state = 'idle';
        this._mode = 'none';
        this._notification = null;
        this._topIcon.visible = false;
        this._stopIndeterminateAnimation();
        if (this._expandTimeout) { GLib.source_remove(this._expandTimeout); this._expandTimeout = null; }
        this._isTransitioning = true;
        this.ease({
            opacity: 0, scale_x: 0.3, scale_y: 0.5, translation_y: -20,
            duration: 250, mode: Clutter.AnimationMode.EASE_IN_CUBIC,
            onComplete: () => {
                this.visible = false;
                this.set_scale(1, 1);
                this.translation_y = 0;
                this._isTransitioning = false;
            },
        });
    }

    destroy() {
        if (this._hoverCheckId) { GLib.source_remove(this._hoverCheckId); this._hoverCheckId = null; }
        this._closeCityDropdown();
        this._stopIndeterminateAnimation();
        if (this._expandTimeout) { GLib.source_remove(this._expandTimeout); this._expandTimeout = null; }
        super.destroy();
    }
});

const PanelPill = GObject.registerClass(
class PanelPill extends St.Widget {
    _init() {
        super._init({
            style_class: 'alcove-pill state-idle', x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER, x_expand: true, y_expand: true,
            reactive: true, can_focus: true, track_hover: true, layout_manager: new Clutter.BinLayout(),
        });
        this._state = 'idle';
        this._lastHoverTime = 0;
        this._artSession = new Soup.Session();
        this._currentArtUrl = null;
        this._isPlaying = null;
        this._visualizerTimeout = null;
        
        this._box = new St.BoxLayout({
            style_class: 'alcove-pill-box', orientation: Clutter.Orientation.HORIZONTAL,
            x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER, x_expand: true, y_expand: true,   
        });
        
        this._artBin = new St.Bin({ 
            style_class: 'alcove-pill-art', 
            visible: false, 
            x_align: Clutter.ActorAlign.START,
            clip_to_allocation: true 
        });
        this._label = new St.Label({
            text: 'alcove', style_class: 'alcove-pill-label',
            y_align: Clutter.ActorAlign.CENTER, x_align: Clutter.ActorAlign.CENTER, x_expand: true, y_expand: true,
        });
        this._label.clutter_text.alignment = Pango.Alignment.CENTER;
        
        this._visualizerBox = new St.BoxLayout({ style_class: 'alcove-visualizer-box', visible: false, y_align: Clutter.ActorAlign.CENTER });
        this._visualizerBars = [];
        for (let i = 0; i < 4; i++) {
            let bar = new St.Widget({ style_class: 'alcove-visualizer-bar', width: 3, height: 16 });
            bar.set_pivot_point(0.5, 1.0); // Anchor to bottom
            bar.set_scale(1.0, 0.25); // Start at 25% scale
            this._visualizerBox.add_child(bar);
            this._visualizerBars.push(bar);
        }
        
        this._badgeLabel = new St.Label({
            text: '', style_class: 'alcove-pill-badge', visible: false,
            x_align: Clutter.ActorAlign.END, y_align: Clutter.ActorAlign.CENTER, x_expand: false, y_expand: false,
        });
        
        this._box.add_child(this._artBin);
        this._box.add_child(this._label);
        this._box.add_child(this._visualizerBox);
        this._box.add_child(this._badgeLabel);
        this.add_child(this._box);

        this.connect('notify::hover', () => {
            if (this.hover && this._state === 'idle') {
                this.setState('compact');
                this._lastHoverTime = Date.now();
            } else if (!this.hover && this._state === 'compact') {
                this._lastHoverTime = Date.now();
                this.setState('idle');
            }
        });
        this.connect('button-press-event', () => {
            if (this._state === 'idle') {
                this.setState('compact');
                this._lastHoverTime = Date.now();
                if (this._onIdleClick) this._onIdleClick();
            } else {
                this.setState('idle');
                if (this._onIdleClick) this._onIdleClick();
            }
            return Clutter.EVENT_STOP;
        });
    }

    setOnIdleClick(cb) { this._onIdleClick = cb; }
    setState(newState) {
        if (this._state === newState) return;
        this.remove_style_class_name(`state-${this._state}`);
        this._state = newState;
        this.add_style_class_name(`state-${newState}`);
    }

    _fadeIn(el) {
        el.visible = true;
        el.opacity = 0;
        el.ease({
            opacity: 255,
            duration: 200,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD
        });
    }

    _fadeOut(el) {
        if (!el.visible) return;
        el.ease({
            opacity: 0,
            duration: 150,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () => {
                el.visible = false;
            }
        });
    }
    
    setLabel(text) {
        if (this._label.text === text && !this._artBin.visible && !this._visualizerBox.visible) return;
        this._label.set_text(text);
        this._fadeOut(this._artBin);
        this._fadeOut(this._visualizerBox);
        this._stopVisualizer();
        this._fadeIn(this._label);
        this._badgeLabel.visible = (this._badgeLabel.text !== '');
        this._currentArtUrl = null; 
        this._isPlaying = null;
    }
    
    setMedia(artUrl, isPlaying) {
        // Prevent redundant updates that cause flickering
        if (artUrl === this._currentArtUrl && isPlaying === this._isPlaying) return;
        this._isPlaying = isPlaying;

        this._fadeOut(this._label);
        
        if (artUrl !== this._currentArtUrl) {
            this._currentArtUrl = artUrl;
            this._loadArt(artUrl);
        }
        
        this._fadeIn(this._artBin);
        this._fadeIn(this._visualizerBox);
        
        if (isPlaying) {
            this._startVisualizer();
        } else {
            this._stopVisualizer();
        }

        // Fix: Removed `this._fadeOut(this._badgeLabel);` as it's managed by setBadge
    }

    _applyColorToVisualizer(r, g, b) {
        const colorCss = `rgb(${r}, ${g}, ${b})`;
        this._visualizerBars.forEach(bar => {
            bar.set_style(`background-color: ${colorCss};`);
        });
    }

    _extractColorFromPixbuf(pixbuf) {
        try {
            let scaled = pixbuf.scale_simple(1, 1, GdkPixbuf.InterpType.BILINEAR);
            let pixels = scaled.get_pixels();
            if (pixels && pixels.length >= 3) {
                this._applyColorToVisualizer(pixels[0], pixels[1], pixels[2]);
            }
        } catch (e) {
            log(`[alcove] Color extract failed: ${e.message}`);
        }
    }

    _loadArt(artUrl) {
        if (!artUrl) {
            this._artBin.set_child(new St.Icon({ icon_name: 'media-optical-symbolic', icon_size: 24, x_expand: true, y_expand: true }));
            return;
        }

        if (artUrl.startsWith('/')) artUrl = `file://${artUrl}`;

        if (artUrl.startsWith('file://')) {
            const file = Gio.File.new_for_uri(artUrl);
            const icon = new Gio.FileIcon({ file });
            this._artBin.set_child(new St.Icon({ gicon: icon, icon_size: 24, x_expand: true, y_expand: true }));
            try {
                let pixbuf = GdkPixbuf.Pixbuf.new_from_file(file.get_path());
                this._extractColorFromPixbuf(pixbuf);
            } catch (e) {}
        } else if (artUrl.startsWith('http://') || artUrl.startsWith('https://')) {
            const msg = Soup.Message.new('GET', artUrl);
            if (!msg) {
                this._artBin.set_child(new St.Icon({ icon_name: 'media-optical-symbolic', icon_size: 24, x_expand: true, y_expand: true }));
                return;
            }
            
            const tempPath = `${GLib.get_tmp_dir()}/alcove_pill_art.jpg`; // Fix: Fixed filename
            const tempFile = Gio.File.new_for_path(tempPath);
            
            this._artSession.send_and_read_async(msg, GLib.PRIORITY_DEFAULT, null, (session, res) => {
                try {
                    const bytes = session.send_and_read_finish(res);
                    if (bytes && bytes.get_size() > 0) {
                        const data = bytes.get_data();
                        tempFile.replace_contents(data, null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
                        const icon = new Gio.FileIcon({ file: tempFile });
                        this._artBin.set_child(new St.Icon({ gicon: icon, icon_size: 24, x_expand: true, y_expand: true }));
                        
                        let loader = GdkPixbuf.PixbufLoader.new();
                        loader.write(data);
                        loader.close();
                        let pixbuf = loader.get_pixbuf();
                        if (pixbuf) this._extractColorFromPixbuf(pixbuf);
                    } else {
                        this._artBin.set_child(new St.Icon({ icon_name: 'media-optical-symbolic', icon_size: 24, x_expand: true, y_expand: true }));
                    }
                } catch (e) {
                    this._artBin.set_child(new St.Icon({ icon_name: 'media-optical-symbolic', icon_size: 24, x_expand: true, y_expand: true }));
                }
            });
        } else {
            this._artBin.set_child(new St.Icon({ icon_name: 'media-optical-symbolic', icon_size: 24, x_expand: true, y_expand: true }));
        }
    }

    _startVisualizer() {
        if (this._visualizerTimeout) return;
        this._visualizerTimeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
            this._visualizerBars.forEach(bar => {
                let s = Math.random() * 0.7 + 0.3;
                bar.ease({
                    scale_y: s,
                    duration: 140,
                    mode: Clutter.AnimationMode.EASE_OUT_SINE
                });
            });
            return GLib.SOURCE_CONTINUE;
        });
    }

    _stopVisualizer() {
        if (this._visualizerTimeout) {
            GLib.source_remove(this._visualizerTimeout);
            this._visualizerTimeout = null;
        }
        this._visualizerBars.forEach(bar => {
            bar.ease({
                scale_y: 0.25,
                duration: 200,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD
            });
        });
    }

    pulse() {
        this.ease({
            scale_x: 1.15, scale_y: 1.15, duration: 200, mode: Clutter.AnimationMode.EASE_OUT_BACK,
            onComplete: () => {
                this.ease({ scale_x: 1.0, scale_y: 1.0, duration: 250, mode: Clutter.AnimationMode.EASE_OUT_ELASTIC });
            },
        });
    }
    
    setBadge(count) {
        if (count > 0) {
            this._badgeLabel.set_text(count > 99 ? '99+' : `${count}`);
            this._fadeIn(this._badgeLabel);
        } else { 
            this._fadeOut(this._badgeLabel);
            this._badgeLabel.set_text(''); // Fix: Clear text so setLabel doesn't unhide it
        }
    }

    destroy() {
        this._stopVisualizer();
        super.destroy();
    }
});

/* ============================================================
 * Extension Entry Point
 * ============================================================ */
export default class AlcoveExtension extends Extension {
    enable() {
        log('[alcove] Enabling...');
        ConfigManager.load();
        this._showNextTimeout = null;
        this._dismissTimeout = null;

        this._pill = new PanelPill();
        this._pill.setOnIdleClick(() => {
            if (this._notificationIslandActive || this._mediaIslandActive || this._calendarIslandActive || this._weatherIslandActive || this._settingsIslandActive || this._liveActivityActive) {
                this._dismiss();
            } else { this._showCalendarIsland(); }
        });
        Main.panel._centerBox.add_child(this._pill);

        this._island = new FloatingIsland(this._pill);
        Main.uiGroup.add_child(this._island);
        Main.uiGroup.set_child_above_sibling(this._island, Main.layoutManager.panelBox);
        
        this._pillHoverCheckId = null;
        this._mediaMetadata = null;
        this._mediaCallbacks = null;
        this._connectedSources = new Map(); 
        
        this._pillHoverCheckId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 80, () => {
            if (!this._pill || !this._island) return GLib.SOURCE_REMOVE;
            try {
                const [mx, my] = global.get_pointer();
                const [px, py] = this._pill.get_transformed_position();
                const pw = this._pill.get_width();
                const ph = this._pill.get_height();
                const insidePill = mx >= px && mx <= px + pw && my >= py && my <= py + ph;

                if (insidePill) {
                    this._pill._lastHoverTime = Date.now();
                    if (this._island._state === 'idle' && !this._notificationIslandActive) {
                        // Fix: Re-show live activity if it was hidden
                        if (this._liveActivityActive && this._island._liveActivityData) {
                            const data = this._island._liveActivityData;
                            this._island.showLiveActivity(data.icon, data.title, data.body, data.progress);
                        } else if (this._mediaMetadata) {
                            this._showMediaIsland();
                        } else {
                            this._showCalendarIsland();
                        }
                    }
                    if (this._island._state === 'compact') this._island._expand();
                } else if (!this._island._hovered && this._island.visible &&
                           (this._island._mode === 'media' || this._island._mode === 'calendar' || this._island._mode === 'weather' || this._island._mode === 'settings')) {
                    if (Date.now() - this._pill._lastHoverTime > 500) this._dismiss(); // Fix: Increased from 150 to 500
                }
            } catch (e) { log(`[alcove] Pill hover poll error: ${e.message}`); }
            return GLib.SOURCE_CONTINUE;
        });

        this._island._onClick = () => { this._dismiss(); };
        this._island._onSetLocationCallback = (city) => {
            ConfigManager.data.cityName = city.name;
            ConfigManager.save();
            this._weather.setLocation(city.lat, city.lon);
        };
        this._island._onSetTempUnitCallback = (unit) => {
            ConfigManager.data.tempUnit = unit;
            ConfigManager.save();
            this._weatherData = this._weather.getParsedData();
            this._island._weatherData = this._weatherData;
            if (this._island._mode === 'weather') this._island.updateWeather(this._weatherData);
        };
        this._island._onSetAccentCallback = (color) => {
            ConfigManager.data.accent = color;
            ConfigManager.save();
            this._island.applyAccent(color);
        };

        this._notificationIslandActive = false; 
        this._mediaIslandActive = false;  
        this._calendarIslandActive = false;   
        this._weatherIslandActive = false;
        this._settingsIslandActive = false;
        this._liveActivityActive = false;
        this._liveActivityId = null;
        this._isTransitioning = false;        
        this._notificationQueue = []; 

        this._clockInterval = null;
        this._currentTimeStr = '';
        this._updateClock();
        
        this._media = new MediaController();
        this._media.onStateChange((metadata) => { this._onMediaChanged(metadata); });

        this._weather = new WeatherController();
        this._weatherData = null;
        this._weather.onStateChange((rawData) => {
            this._weatherData = this._weather.getParsedData();
            this._island._weatherData = this._weatherData;
            if (this._island._mode === 'weather') this._island.updateWeather(this._weatherData);
        });

        this._bluetooth = new BluetoothController();
        this._bluetooth.onDeviceConnected((name, iconName) => {
            this._showNotification('Bluetooth Device Connected', `${name} is ready to use.`, null, iconName);
        });

        this._battery = new BatteryController();
        this._batteryData = null;
        this._battery.onStateChange((data) => {
            this._batteryData = data;
            this._updatePillLabel();
        });

        this._processMonitor = new ProcessMonitor();
        this._processMonitor.onActivity((action, data) => {
            if (action === 'start') this.StartActivity(data.id, data.icon, data.title, data.body, data.progress);
            else if (action === 'update') this.UpdateActivity(data.id, data.icon, data.title, data.body, data.progress);
            else if (action === 'end') this.EndActivity(data.id);
        });

        this._island.applyAccent(ConfigManager.data.accent);
        this._hideSystemClock(true);

        this._notificationListener = Main.messageTray.connect('source-added', (tray, source) => { this._onSourceAdded(tray, source); });
        const sources = Main.messageTray.getSources();
        for (const source of sources) this._onSourceAdded(Main.messageTray, source);

        this._dbusImpl = Gio.DBusExportedObject.wrapJSObject(ALCOVE_DBUS_INTERFACE, this);
        this._dbusImpl.export(Gio.DBus.session, '/org/gnome/Shell/Extensions/Alcove');
    }

    StartActivity(id, icon, title, body, progress = -1) {
        if (this._liveActivityActive && this._liveActivityId !== id) return;
        this._dismiss();
        this._liveActivityId = id;
        this._liveActivityActive = true;
        this._island.showLiveActivity(icon, title, body, progress);
        this._updatePillLabel();
    }

    UpdateActivity(id, icon, title, body, progress = -1) {
        if (this._liveActivityId !== id || !this._liveActivityActive) return;
        this._island.updateLiveActivity(icon, title, body, progress);
        this._updatePillLabel();
    }

    EndActivity(id) {
        if (this._liveActivityId !== id || !this._liveActivityActive) return;
        this._dismiss();
    }

    _onSourceAdded(tray, source) {
        if (this._connectedSources.has(source)) return;
        const id = source.connect('notification-added', (src, notification) => {
            const title = notification.title || src.title || 'Notification';
            const body = notification.body || notification.bannerBodyText || '';
            this._showNotification(title, body, notification);
        });
        this._connectedSources.set(source, id);
    }

    disable() {
        log('[alcove] Disabling...');
        if (this._dbusImpl) { this._dbusImpl.unexport(); this._dbusImpl = null; }
        if (this._notificationListener) { Main.messageTray.disconnect(this._notificationListener); this._notificationListener = null; }
        if (this._connectedSources) {
            for (const [source, id] of this._connectedSources) source.disconnect(id);
            this._connectedSources.clear();
        }
        if (this._pillHoverCheckId) { GLib.source_remove(this._pillHoverCheckId); this._pillHoverCheckId = null; }
        if (this._media) { this._media.destroy(); this._media = null; }
        this._mediaMetadata = null;
        this._mediaCallbacks = null;
        this._notificationQueue = [];
        this._mediaIslandActive = false;
        this._calendarIslandActive = false;
        this._weatherIslandActive = false;
        this._settingsIslandActive = false;
        this._liveActivityActive = false;
        this._isTransitioning = false;
        this._clearDismissTimeout();
        if (this._showNextTimeout) { GLib.source_remove(this._showNextTimeout); this._showNextTimeout = null; }
        if (this._island) { Main.uiGroup.remove_child(this._island); this._island.destroy(); this._island = null; }
        if (this._pill) { Main.panel._centerBox.remove_child(this._pill); this._pill.destroy(); this._pill = null; }
        if (this._clockInterval) { GLib.source_remove(this._clockInterval); this._clockInterval = null; }
        this._hideSystemClock(false); 
        if (this._weather) { this._weather.destroy(); this._weather = null; }
        this._weatherData = null;
        if (this._bluetooth) { this._bluetooth.destroy(); this._bluetooth = null; }
        if (this._battery) { this._battery.destroy(); this._battery = null; }
        if (this._processMonitor) { this._processMonitor.destroy(); this._processMonitor = null; }
    }

    _updateClock() {
        if (this._clockInterval) { GLib.source_remove(this._clockInterval); this._clockInterval = null; }
        const now = new Date();
        const hours = now.getHours();
        const minutes = now.getMinutes().toString().padStart(2, '0');
        this._currentTimeStr = `${hours}:${minutes}`;
        this._updatePillLabel();
        const msToNextMinute = (60 - now.getSeconds()) * 1000;
        this._clockInterval = GLib.timeout_add(GLib.PRIORITY_DEFAULT, msToNextMinute, () => {
            this._updateClock();
            return GLib.SOURCE_REMOVE;
        });
    }

    _updatePillLabel() {
        if (!this._pill) return;
        
        const formatTime = (secs) => {
            if (!secs || secs <= 0) return null;
            const h = Math.floor(secs / 3600);
            const m = Math.round((secs % 3600) / 60);
            if (h > 0) return `${h}h ${m}m`;
            return `${m}m`;
        };

        if (this._liveActivityActive && this._island._liveActivityData) {
            const data = this._island._liveActivityData;
            this._pill.setLabel(data.body || data.title || 'Live Activity');
            return;
        }
        if (this._notificationIslandActive && this._island._notification) {
            this._pill.setLabel(this._island._notification.title || 'Notification');
            return;
        }
        if (this._mediaMetadata) {
            const isPlaying = this._mediaMetadata.status === 'Playing';
            this._pill.setMedia(this._mediaMetadata.artUrl, isPlaying);
            return;
        }
        if (this._batteryData) {
            if (this._batteryData.charging && !this._batteryData.fullyCharged) {
                const timeStr = formatTime(this._batteryData.timeToFull);
                if (timeStr) {
                    this._pill.setLabel(`${timeStr} to full`);
                } else {
                    this._pill.setLabel(`Charging ${this._batteryData.percentage}%`);
                }
                return;
            } else if (this._batteryData.discharging && this._batteryData.percentage <= 25) {
                const timeStr = formatTime(this._batteryData.timeToEmpty);
                if (timeStr) {
                    this._pill.setLabel(`${timeStr} left`);
                    return;
                }
            }
        }
        if (this._currentTimeStr) this._pill.setLabel(this._currentTimeStr);
    }

    _hideSystemClock(hide) {
        const dateMenu = Main.panel?.statusArea?.dateMenu;
        if (!dateMenu || !dateMenu._clockDisplay) return;
        if (hide) {
            if (this._clockHidden) return;
            this._clockHidden = true;
            dateMenu._clockDisplay.hide();
        } else {
            if (this._clockHidden) {
                dateMenu._clockDisplay.show();
                this._clockHidden = false;
            }
        }
    }

    _showNotification(title, body, notification, iconName = null) {
        if (this._liveActivityActive) {
            this._notificationQueue.push({ title, body, notification, iconName, queuedAt: Date.now() });
            this._pill.setBadge(this._notificationQueue.length);
            return;
        }
        if (this._notificationIslandActive || this._mediaIslandActive || this._calendarIslandActive || this._weatherIslandActive || this._settingsIslandActive) {
            this._notificationQueue.push({ title, body, notification, iconName, queuedAt: Date.now() });
            this._pill.setBadge(this._notificationQueue.length);
            return;
        }
        this._calendarIslandActive = false;
        this._mediaIslandActive = false;
        this._weatherIslandActive = false;
        this._settingsIslandActive = false;
        this._pill.pulse();
        this._island.setDismissCallback(() => this._dismiss());
        this._island.showNotification(title, body, notification, iconName);
        this._notificationIslandActive = true;
        this._startDismissTimer(8000);
    }

    _showNextNotification() {
        if (this._isTransitioning || this._island._isTransitioning) {
            if (this._showNextTimeout) GLib.source_remove(this._showNextTimeout);
            this._showNextTimeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
                this._showNextTimeout = null;
                this._showNextNotification();
                return GLib.SOURCE_REMOVE;
            });
            return;
        }
        if (this._notificationQueue.length === 0) {
            this._pill.setBadge(0);
            this._pill.setState('idle');
            this._updatePillLabel();
            return;
        }
        const next = this._notificationQueue.shift();
        this._pill.setBadge(this._notificationQueue.length);
        this._pill.pulse();
        try {
            this._island.setDismissCallback(() => this._dismiss());
            this._island.showNotification(next.title, next.body, next.notification, next.iconName);
            this._notificationIslandActive = true;
            this._startDismissTimer(5000); 
        } catch (e) { log(`[alcove] Failed to show queued notification: ${e.message}`); }
    }

    _startDismissTimer(displayTime = 8000) {
        if (!this._notificationIslandActive) return;
        this._clearDismissTimeout();
        this._dismissTimeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, displayTime, () => {
            if (this._island._hovered) return GLib.SOURCE_CONTINUE;
            if (this._island._state === 'expanded') {
                this._island._collapse();
                this._clearDismissTimeout();
                this._dismissTimeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 2000, () => {
                    if (this._island._hovered) return GLib.SOURCE_CONTINUE;
                    if (this._notificationIslandActive) this._dismiss();
                    return GLib.SOURCE_REMOVE;
                });
                return GLib.SOURCE_REMOVE;
            }
            if (this._notificationIslandActive) this._dismiss();
            return GLib.SOURCE_REMOVE;
        });
    }

    _onMediaChanged(metadata) {
        if (!metadata) {
            this._mediaMetadata = null;
            this._mediaCallbacks = null;
            this._mediaIslandActive = false;
            this._dismiss();
            if (this._notificationQueue.length > 0) {
                this._clearDismissTimeout();
                this._showNextNotification();
            }
            return;
        }
        this._mediaMetadata = metadata;
        this._mediaCallbacks = {
            playPause: () => this._media.playPause(),
            next: () => this._media.next(),
            previous: () => this._media.previous(),
            seek: (trackId, pos) => this._media.setPosition(trackId, pos)
        };
        if (this._mediaIslandActive && (this._island._mode === 'media')) {
            this._island._updateMediaMetadata(metadata);
            this._island.updateProgress(metadata.position || 0, metadata.length || 0);
        }
        this._updatePillLabel();
    }

    _showMediaIsland() {
        if (!this._mediaMetadata || !this._mediaCallbacks) return;
        this._isTransitioning = true;
        this._mediaIslandActive = true;
        this._calendarIslandActive = false;
        this._notificationIslandActive = false;
        this._weatherIslandActive = false;
        this._settingsIslandActive = false;
        this._clearDismissTimeout();
        this._island.showMedia(
            this._mediaMetadata,
            this._mediaCallbacks.playPause,
            this._mediaCallbacks.next,
            this._mediaCallbacks.previous,
            this._mediaCallbacks.seek
        );
        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._isTransitioning = false; return GLib.SOURCE_REMOVE; });
    }

    _showCalendarIsland() {
        this._isTransitioning = true;
        this._calendarIslandActive = true;
        this._mediaIslandActive = false;
        this._notificationIslandActive = false;
        this._weatherIslandActive = false;
        this._settingsIslandActive = false;
        this._clearDismissTimeout();
        this._island.showCalendar();
        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this._isTransitioning = false; return GLib.SOURCE_REMOVE; });
    }

    _dismiss() {
        this._notificationIslandActive = false;
        this._mediaIslandActive = false;
        this._calendarIslandActive = false;
        this._weatherIslandActive = false;
        this._settingsIslandActive = false;
        this._liveActivityActive = false;
        this._liveActivityId = null;
        this._clearDismissTimeout();

        if (this._showNextTimeout) { GLib.source_remove(this._showNextTimeout); this._showNextTimeout = null; }
        this._island.dismiss();

        if (this._notificationQueue.length > 0) {
            this._showNextTimeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
                this._showNextTimeout = null;
                this._showNextNotification();
                return GLib.SOURCE_REMOVE;
            });
        } else {
            this._pill.setState('idle');
            this._updatePillLabel();
            this._pill.setBadge(0);
        }
    }

    _clearDismissTimeout() {
        if (this._dismissTimeout) GLib.source_remove(this._dismissTimeout);
        this._dismissTimeout = null;
    }
}
