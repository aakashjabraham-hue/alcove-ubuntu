/**
 * Alcove — Dynamic Island for GNOME
 *
 * Small pill in panel, expands DOWNWARD as a floating island.
 * States: idle → compact → expanded
 * Modes: notification, media, weather, calendar, settings
 */

import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import Soup from 'gi://Soup';

import { Extension, gettext as _ } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const SETTINGS_FILE = `${GLib.get_user_config_dir()}/alcove-settings.json`;

/* ============================================================
 * Config Manager — Saves/Loads settings from a JSON file
 * ============================================================ */

const ConfigManager = {
    data: {
        lat: 51.5074,
        lon: -0.1278,
        cityName: 'London',
        accent: '#3584E4'
    },
    load() {
        try {
            const [ok, contents] = GLib.file_get_contents(SETTINGS_FILE);
            if (ok) {
                const loaded = JSON.parse(new TextDecoder().decode(contents));
                this.data = { ...this.data, ...loaded };
            }
        } catch (e) {
            log(`[alcove] Failed to load settings: ${e.message}`);
        }
    },
    save() {
        try {
            GLib.file_set_contents(SETTINGS_FILE, JSON.stringify(this.data));
        } catch (e) {
            log(`[alcove] Failed to save settings: ${e.message}`);
        }
    }
};

/* Predefined list of major cities sorted alphabetically */
const CITIES = [
    { name: 'Amsterdam', lat: 52.37, lon: 4.89 },
    { name: 'Athens', lat: 37.98, lon: 23.72 },
    { name: 'Atlanta', lat: 33.75, lon: -84.39 },
    { name: 'Auckland', lat: -36.85, lon: 174.76 },
    { name: 'Austin', lat: 30.27, lon: -97.74 },
    { name: 'Bangkok', lat: 13.76, lon: 100.50 },
    { name: 'Barcelona', lat: 41.39, lon: 2.16 },
    { name: 'Beijing', lat: 39.90, lon: 116.40 },
    { name: 'Berlin', lat: 52.52, lon: 13.40 },
    { name: 'Bogota', lat: 4.71, lon: -74.07 },
    { name: 'Boston', lat: 42.36, lon: -71.06 },
    { name: 'Brussels', lat: 50.85, lon: 4.35 },
    { name: 'Bucharest', lat: 44.43, lon: 26.10 },
    { name: 'Budapest', lat: 47.50, lon: 19.04 },
    { name: 'Buenos Aires', lat: -34.60, lon: -58.38 },
    { name: 'Cairo', lat: 30.04, lon: 31.24 },
    { name: 'Calgary', lat: 51.05, lon: -114.07 },
    { name: 'Cape Town', lat: -33.92, lon: 18.42 },
    { name: 'Caracas', lat: 10.49, lon: -66.87 },
    { name: 'Chicago', lat: 41.88, lon: -87.63 },
    { name: 'Copenhagen', lat: 55.68, lon: 12.57 },
    { name: 'Dallas', lat: 32.78, lon: -96.80 },
    { name: 'Delhi', lat: 28.61, lon: 77.21 },
    { name: 'Denver', lat: 39.74, lon: -104.99 },
    { name: 'Doha', lat: 25.29, lon: 51.53 },
    { name: 'Dubai', lat: 25.20, lon: 55.27 },
    { name: 'Dublin', lat: 53.35, lon: -6.26 },
    { name: 'Frankfurt', lat: 50.11, lon: 8.68 },
    { name: 'Geneva', lat: 46.20, lon: 6.14 },
    { name: 'Helsinki', lat: 60.17, lon: 24.94 },
    { name: 'Hong Kong', lat: 22.32, lon: 114.17 },
    { name: 'Honolulu', lat: 21.31, lon: -157.86 },
    { name: 'Houston', lat: 29.76, lon: -95.37 },
    { name: 'Istanbul', lat: 41.01, lon: 28.98 },
    { name: 'Jakarta', lat: -6.21, lon: 106.85 },
    { name: 'Johannesburg', lat: -26.20, lon: 28.05 },
    { name: 'Kansas City', lat: 39.10, lon: -94.58 },
    { name: 'Kiev', lat: 50.45, lon: 30.52 },
    { name: 'Kuala Lumpur', lat: 3.14, lon: 101.69 },
    { name: 'Las Vegas', lat: 36.17, lon: -115.14 },
    { name: 'Lisbon', lat: 38.72, lon: -9.14 },
    { name: 'London', lat: 51.51, lon: -0.13 },
    { name: 'Los Angeles', lat: 34.05, lon: -118.24 },
    { name: 'Madrid', lat: 40.42, lon: -3.70 },
    { name: 'Manila', lat: 14.60, lon: 120.98 },
    { name: 'Melbourne', lat: -37.81, lon: 144.96 },
    { name: 'Mexico City', lat: 19.43, lon: -99.13 },
    { name: 'Miami', lat: 25.76, lon: -80.19 },
    { name: 'Milan', lat: 45.46, lon: 9.19 },
    { name: 'Montreal', lat: 45.50, lon: -73.57 },
    { name: 'Moscow', lat: 55.76, lon: 37.62 },
    { name: 'Mumbai', lat: 19.08, lon: 72.88 },
    { name: 'Nairobi', lat: -1.29, lon: 36.82 },
    { name: 'New York', lat: 40.71, lon: -74.01 },
    { name: 'Oslo', lat: 59.91, lon: 10.75 },
    { name: 'Paris', lat: 48.86, lon: 2.35 },
    { name: 'Perth', lat: -31.95, lon: 115.86 },
    { name: 'Philadelphia', lat: 39.95, lon: -75.17 },
    { name: 'Phoenix', lat: 33.45, lon: -112.07 },
    { name: 'Prague', lat: 50.08, lon: 14.44 },
    { name: 'Reykjavik', lat: 64.15, lon: -21.94 },
    { name: 'Rio de Janeiro', lat: -22.91, lon: -43.17 },
    { name: 'Rome', lat: 41.90, lon: 12.50 },
    { name: 'San Diego', lat: 32.72, lon: -117.16 },
    { name: 'San Francisco', lat: 37.77, lon: -122.42 },
    { name: 'Santiago', lat: -33.45, lon: -70.67 },
    { name: 'Sao Paulo', lat: -23.55, lon: -46.63 },
    { name: 'Seattle', lat: 47.61, lon: -122.33 },
    { name: 'Seoul', lat: 37.57, lon: 126.98 },
    { name: 'Shanghai', lat: 31.23, lon: 121.47 },
    { name: 'Singapore', lat: 1.35, lon: 103.82 },
    { name: 'Stockholm', lat: 59.33, lon: 18.07 },
    { name: 'Sydney', lat: -33.87, lon: 151.21 },
    { name: 'Taipei', lat: 25.03, lon: 121.57 },
    { name: 'Tokyo', lat: 35.68, lon: 139.69 },
    { name: 'Toronto', lat: 43.65, lon: -79.38 },
    { name: 'Vancouver', lat: 49.28, lon: -123.12 },
    { name: 'Vienna', lat: 48.21, lon: 16.37 },
    { name: 'Warsaw', lat: 52.23, lon: 21.01 },
    { name: 'Washington DC', lat: 38.91, lon: -77.04 },
    { name: 'Zurich', lat: 47.37, lon: 8.54 }
];

/* ============================================================
 * Media Controller — monitors MPRIS players via D-Bus
 * ============================================================ */

const MediaController = GObject.registerClass(
class MediaController extends GObject.Object {
    _init() {
        super._init();
        this._players = {};
        this._activePlayer = null;
        this._ownerId = null;
        this._positionPollId = null;
        this._dbusSignalId = null;
        this._pollErrors = 0;

        this._connectBus();
    }

    _connectBus() {
        this._dbusSignalId = Gio.DBus.session.signal_subscribe(
            'org.freedesktop.DBus',
            'org.freedesktop.DBus',
            'NameOwnerChanged',
            '/org/freedesktop/DBus',
            null,
            Gio.DBusSignalFlags.NONE,
            (conn, sender, path, iface, signal, params) => {
                const [name, oldOwner, newOwner] = params.deep_unpack();
                if (!name.startsWith('org.mpris.MediaPlayer2.')) return;
                if (newOwner && !oldOwner) {
                    this._onPlayerAppeared(conn, name);
                } else if (oldOwner && !newOwner) {
                    this._onPlayerVanished(conn, name);
                }
            }
        );

        try {
            const result = Gio.DBus.session.call_sync(
                'org.freedesktop.DBus',
                '/org/freedesktop/DBus',
                'org.freedesktop.DBus',
                'ListNames',
                null,
                new GLib.VariantType('(as)'),
                Gio.DBusCallFlags.NONE,
                -1,
                null
            );
            const [names] = result.deep_unpack();
            for (const name of names) {
                if (name.startsWith('org.mpris.MediaPlayer2.')) {
                    this._onPlayerAppeared(Gio.DBus.session, name);
                }
            }
        } catch (e) {
            log(`[alcove] Failed to list MPRIS players: ${e.message}`);
        }
    }

    _onPlayerAppeared(conn, busName) {
        if (this._players[busName]) return;
        this._players[busName] = { pending: true };

        Gio.DBusProxy.new(
            conn,
            Gio.DBusProxyFlags.NONE,
            null,
            busName,
            '/org/mpris/MediaPlayer2',
            'org.mpris.MediaPlayer2.Player',
            null,
            (source, res) => {
                try {
                    const proxy = Gio.DBusProxy.new_finish(res);
                    if (!this._players[busName] || !this._players[busName].pending) return;

                    this._players[busName] = {
                        proxy,
                        metadata: {},
                        status: 'Stopped',
                    };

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

                if (oldUrl && player.metadata.url === oldUrl) {
                    player.metadata.position = oldPosition;
                } else {
                    player.metadata.position = 0;
                }
            }

            const status = player.proxy.get_cached_property('PlaybackStatus');
            if (status) {
                player.status = status.deep_unpack();
            }

            this._pollErrors = 0; // Reset errors on successful state update
        } catch (e) {
            log(`[alcove] Error reading ${busName} state: ${e.message}`);
        }

        this._updateActivePlayer();
        this._startPositionPollIfNeeded();
        if (this._callback) this._callback(this.getActiveMetadata());
    }

    _parseMetadata(data) {
        const meta = {};
        if (!data) return meta;

        const unpacked = {};
        for (const [key, val] of Object.entries(data)) {
            if (val && typeof val.deep_unpack === 'function') {
                unpacked[key] = val.deep_unpack();
            } else {
                unpacked[key] = val;
            }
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

            if (oldUrl && player.metadata.url === oldUrl) {
                player.metadata.position = oldPosition;
            } else {
                player.metadata.position = 0;
            }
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

            if (priority > bestPriority) {
                bestPriority = priority;
                best = busName;
            }
        }

        this._activePlayer = best;
    }

    _startPositionPollIfNeeded() {
        const anyPlaying = Object.values(this._players).some(p => !p.pending && p.status === 'Playing');
        if (anyPlaying) {
            this._startPositionPoll();
        } else {
            this._stopPositionPoll();
        }
    }

    getActiveMetadata() {
        if (!this._activePlayer) return null;

        const player = this._players[this._activePlayer];
        if (!player || player.pending) return null;

        return {
            ...player.metadata,
            position: player.metadata.position || 0,
            status: player.status,
            busName: this._activePlayer,
        };
    }

    playPause() {
        if (!this._activePlayer) return;
        const player = this._players[this._activePlayer];
        if (!player || player.pending) return;
        try {
            player.proxy.call('PlayPause', null, Gio.DBusCallFlags.NONE, -1, null, null);
        } catch (e) { log(`[alcove] PlayPause error: ${e.message}`); }
    }

    next() {
        if (!this._activePlayer) return;
        const player = this._players[this._activePlayer];
        if (!player || player.pending) return;
        try {
            player.proxy.call('Next', null, Gio.DBusCallFlags.NONE, -1, null, null);
        } catch (e) { log(`[alcove] Next error: ${e.message}`); }
    }

    previous() {
        if (!this._activePlayer) return;
        const player = this._players[this._activePlayer];
        if (!player || player.pending) return;
        try {
            player.proxy.call('Previous', null, Gio.DBusCallFlags.NONE, -1, null, null);
        } catch (e) { log(`[alcove] Previous error: ${e.message}`); }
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

        Gio.DBus.session.call(
            busName,
            '/org/mpris/MediaPlayer2',
            'org.freedesktop.DBus.Properties',
            'Get',
            new GLib.Variant('(ss)', ['org.mpris.MediaPlayer2.Player', 'Position']),
            new GLib.VariantType('(v)'),
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (conn, res) => {
                try {
                    const result = conn.call_finish(res);
                    const [value] = result.deep_unpack();
                    const position = Number(value.deep_unpack());

                    if (isNaN(position) || !isFinite(position)) {
                        this._pollErrors++;
                        // Removed permanent stop to prevent transient errors from breaking tracking
                        return;
                    }
                    this._pollErrors = 0;

                    if (this._players[busName]) {
                        this._players[busName].metadata.position = position;
                        if (this._callback) this._callback(this.getActiveMetadata());
                    }
                } catch (e) {
                    this._pollErrors++;
                }
            }
        );
    }

    onStateChange(callback) {
        this._callback = callback;
    }

    destroy() {
        if (this._dbusSignalId) {
            Gio.DBus.session.signal_unsubscribe(this._dbusSignalId);
            this._dbusSignalId = null;
        }
        this._stopPositionPoll();
        this._players = {};
        this._activePlayer = null;
        this._callback = null;
    }
});


/* ============================================================
 * Weather Controller — fetches data from Open-Meteo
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
        this._lat = lat;
        this._lon = lon;
        ConfigManager.data.lat = lat;
        ConfigManager.data.lon = lon;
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
            } catch (e) {
                log(`[alcove] Weather fetch error: ${e.message}`);
            }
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

        for (let i = 1; i <= 3; i++) {
            if (i >= daily.time.length) break;
            const dayMapped = this._mapWeatherCode(daily.weathercode[i], true);
            forecast.push({
                day: new Date(daily.time[i]).toLocaleDateString('en-US', { weekday: 'short' }),
                icon: dayMapped.icon,
                high: Math.round(daily.temperature_2m_max[i]),
                low: Math.round(daily.temperature_2m_min[i])
            });
        }

        return {
            temp: Math.round(current.temperature),
            icon: mapped.icon,
            desc: mapped.desc,
            forecast: forecast
        };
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
 * Action Button
 * ============================================================ */

const ActionButton = GObject.registerClass(
class ActionButton extends St.Button {
    _init(label, callback) {
        super._init({
            style_class: 'alcove-action-button',
            label: label,
            reactive: true,
            can_focus: true,
            track_hover: true,
        });
        this._callback = callback;
        this.connect('clicked', () => { if (this._callback) this._callback(); });

        this.connect('button-press-event', () => {
            this._setParentSuppress(true);
            return Clutter.EVENT_PROPAGATE;
        });

        this.connect('button-release-event', () => {
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
                this._setParentSuppress(false);
                return GLib.SOURCE_REMOVE;
            });
            return Clutter.EVENT_PROPAGATE;
        });
    }

    _setParentSuppress(state) {
        let parent = this.get_parent();
        while (parent) {
            if (parent instanceof FloatingIsland) {
                parent._suppressClick = state;
                break;
            }
            parent = parent.get_parent();
        }
    }
});


/* ============================================================
 * Icon Button (for play/pause/skip/calendar nav)
 * ============================================================ */

const IconButton = GObject.registerClass(
class IconButton extends St.Button {
    _init(iconName, size, callback) {
        super._init({
            style_class: 'alcove-icon-button',
            reactive: true,
            can_focus: true,
            track_hover: true,
        });

        this._callback = callback;
        this._icon = new St.Icon({
            icon_name: iconName,
            icon_size: size,
            style_class: 'alcove-icon',
        });
        this.set_child(this._icon);

        this.connect('clicked', () => { if (this._callback) this._callback(); });
        this.set_pivot_point(0.5, 0.5);

        this.connect('button-press-event', () => {
            this._setParentSuppress(true);
            this.ease({
                scale_x: 0.82, scale_y: 0.82, duration: 100,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            });
            return Clutter.EVENT_PROPAGATE;
        });

        this.connect('button-release-event', () => {
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
                this._setParentSuppress(false);
                return GLib.SOURCE_REMOVE;
            });
            this.ease({
                scale_x: this.hover ? 1.08 : 1.0, scale_y: this.hover ? 1.08 : 1.0,
                duration: 250, mode: Clutter.AnimationMode.EASE_OUT_BACK,
            });
            return Clutter.EVENT_PROPAGATE;
        });

        this.connect('notify::hover', () => {
            const pressed = (global.get_pointer()[2] & Clutter.ModifierType.BUTTON1_MASK) !== 0;
            if (!pressed) {
                this.ease({
                    scale_x: this.hover ? 1.08 : 1.0, scale_y: this.hover ? 1.08 : 1.0,
                    duration: 150, mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                });
            }
        });
    }

    _setParentSuppress(state) {
        let parent = this.get_parent();
        while (parent) {
            if (parent instanceof FloatingIsland) {
                parent._suppressClick = state;
                break;
            }
            parent = parent.get_parent();
        }
    }

    setIcon(iconName) { this._icon.set_icon_name(iconName); }
});


/* ============================================================
 * Calendar View
 * ============================================================ */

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

    setAccentColor(color) {
        this._accentColor = color;
        this._updateCalendar();
    }

    _buildUI() {
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        for (let i = 0; i < 7; i++) {
            let label = new St.Label({
                text: days[i],
                style_class: 'alcove-calendar-dow',
                x_align: Clutter.ActorAlign.CENTER,
                x_expand: true
            });
            this._layout.attach(label, i, 0, 1, 1);
        }

        for (let r = 1; r <= 6; r++) {
            for (let c = 0; c < 7; c++) {
                let btn = new St.Button({
                    style_class: 'alcove-calendar-day',
                    label: '',
                    x_expand: true,
                    x_align: Clutter.ActorAlign.CENTER,
                    reactive: true
                });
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

                if (btn._hoverId) {
                    btn.disconnect(btn._hoverId);
                    btn._hoverId = null;
                }

                if (isCurrentMonth && dayNum === today.getDate()) {
                    btn.add_style_class_name('is-today');
                    btn.set_style(`background-color: ${this._accentColor};`);

                    // Manually handle hover effect since inline styles override CSS :hover
                    btn._hoverId = btn.connect('notify::hover', () => {
                        btn.opacity = btn.hover ? 0.8 : 1.0;
                    });
                }
            } else {
                btn.visible = false;
            }
        }

        this.updateTitle();
    }

    updateTitle() {
        const monthNames = ["January", "February", "March", "April", "May", "June",
                             "July", "August", "September", "October", "November", "December"];
        if (this._onMonthChange) {
            this._onMonthChange(`${monthNames[this._currentDate.getMonth()]} ${this._currentDate.getFullYear()}`);
        }
    }

    prevMonth() {
        this._currentDate.setMonth(this._currentDate.getMonth() - 1);
        this._updateCalendar();
    }

    nextMonth() {
        this._currentDate.setMonth(this._currentDate.getMonth() + 1);
        this._updateCalendar();
    }

    setOnMonthChange(cb) {
        this._onMonthChange = cb;
    }

    resetToToday() {
        this._currentDate = new Date();
        this._updateCalendar();
    }
});


/* ============================================================
 * Floating Island
 * ============================================================ */

const FloatingIsland = GObject.registerClass(
class FloatingIsland extends St.Widget {
    _init(anchor) {
        super._init({
            style_class: 'alcove-floating',
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.START,
            reactive: true,
            track_hover: true,
            visible: false,
            opacity: 0,
        });

        this.set_pivot_point(0.5, 0.5); // Fix scaling to be centered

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

        this._content = new St.BoxLayout({
            style_class: 'alcove-floating-content',
            vertical: true,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
            y_expand: true,
            reactive: false,
            clip_to_allocation: true,
        });

        this._topRow = new St.BoxLayout({
            style_class: 'alcove-floating-top',
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
            reactive: false,
        });

        this._leftBtn = new IconButton('go-previous-symbolic', 14, () => this._calendar.prevMonth());
        this._leftBtn.add_style_class_name('alcove-nav-button');
        this._leftBtn.visible = false;

        this._titleLabel = new St.Label({
            text: '',
            style_class: 'alcove-floating-title',
            y_align: Clutter.ActorAlign.CENTER,
            x_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
        });

        this._rightBtn = new IconButton('go-next-symbolic', 14, () => this._calendar.nextMonth());
        this._rightBtn.add_style_class_name('alcove-nav-button');
        this._rightBtn.visible = false;

        this._topRow.add_child(this._leftBtn);
        this._topRow.add_child(this._titleLabel);
        this._topRow.add_child(this._rightBtn);
        this._content.add_child(this._topRow);

        this._bodyLabel = new St.Label({
            text: '',
            style_class: 'alcove-floating-body',
            y_align: Clutter.ActorAlign.CENTER,
            x_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
        });
        this._bodyLabel.clutter_text.line_wrap = true;
        this._bodyLabel.visible = false;
        this._content.add_child(this._bodyLabel);

        this._actionsBox = new St.BoxLayout({
            style_class: 'alcove-actions-row',
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
        });
        this._actionsBox.visible = false;
        this._content.add_child(this._actionsBox);

        this._mediaBox = new St.BoxLayout({
            style_class: 'alcove-media-row',
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
        });
        this._mediaBox.visible = false;

        this._prevBtn = new IconButton('media-skip-backward-symbolic', 16, null);
        this._playPauseBtn = new IconButton('media-playback-start-symbolic', 20, null);
        this._nextBtn = new IconButton('media-skip-forward-symbolic', 16, null);

        this._mediaBox.add_child(this._prevBtn);
        this._mediaBox.add_child(this._playPauseBtn);
        this._mediaBox.add_child(this._nextBtn);
        this._content.add_child(this._mediaBox);

        this._progressTrack = new St.Widget({
            style_class: 'alcove-progress-track',
            x_expand: true,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            reactive: false,
            visible: false,
            opacity: 0,
            layout_manager: new Clutter.BinLayout(),
        });
        this._progressFill = new St.Widget({
            style_class: 'alcove-progress-fill',
            x_align: Clutter.ActorAlign.START,
            y_align: Clutter.ActorAlign.CENTER,
            reactive: false,
            style: `background-color: ${ConfigManager.data.accent};`
        });
        this._progressFill.set_height(3);
        this._progressTrack.add_child(this._progressFill);
        this._content.add_child(this._progressTrack);

        // === Weather Box ===
        this._weatherBox = new St.BoxLayout({
            style_class: 'alcove-weather-container',
            vertical: true,
            x_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
            visible: false
        });

        this._weatherCurrentBox = new St.BoxLayout({
            style_class: 'alcove-weather-current',
            x_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
        });

        this._weatherIcon = new St.Icon({
            icon_name: 'weather-clear-symbolic',
            icon_size: 32,
            style_class: 'alcove-icon'
        });

        const weatherInfo = new St.BoxLayout({ vertical: true, style_class: 'alcove-weather-info' });
        this._weatherTempLabel = new St.Label({ text: '--°', style_class: 'alcove-weather-temp' });
        this._weatherDescLabel = new St.Label({ text: 'Loading...', style_class: 'alcove-floating-body' });
        weatherInfo.add_child(this._weatherTempLabel);
        weatherInfo.add_child(this._weatherDescLabel);

        this._weatherCurrentBox.add_child(this._weatherIcon);
        this._weatherCurrentBox.add_child(weatherInfo);
        this._weatherBox.add_child(this._weatherCurrentBox);

        this._weatherForecastBox = new St.BoxLayout({
            style_class: 'alcove-weather-forecast',
            x_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
        });
        this._weatherBox.add_child(this._weatherForecastBox);
        this._content.add_child(this._weatherBox);

        this._calendarBox = new St.BoxLayout({
            style_class: 'alcove-calendar-container',
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
            visible: false
        });
        this._calendar = new CalendarView();
        this._calendar.setOnMonthChange((title) => {
            if (this._mode === 'calendar') {
                this._titleLabel.set_text(title);
            }
        });
        this._calendarBox.add_child(this._calendar);
        this._content.add_child(this._calendarBox);

        // === Settings Box ===
        this._settingsBox = new St.BoxLayout({
            style_class: 'alcove-settings-container',
            vertical: true,
            x_align: Clutter.ActorAlign.CENTER,
            visible: false
        });

        // Location Dropdown
        const locBox = new St.BoxLayout({ vertical: true, x_expand: true });
        locBox.add_child(new St.Label({ text: 'CITY', style_class: 'alcove-settings-label', x_align: Clutter.ActorAlign.START }));

        this._cityBtn = new St.Button({
            style_class: 'alcove-dropdown-btn',
            label: ConfigManager.data.cityName || 'Select City',
            x_expand: true,
            x_align: Clutter.ActorAlign.FILL
        });
        this._cityBtn.connect('button-press-event', () => this._setSuppress(true));
        this._cityBtn.connect('button-release-event', () => {
            GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
                this._setSuppress(false);
                return GLib.SOURCE_REMOVE;
            });
            return Clutter.EVENT_PROPAGATE;
        });
        this._cityBtn.connect('clicked', () => this._toggleCityDropdown());
        locBox.add_child(this._cityBtn);
        this._settingsBox.add_child(locBox);

        // Colors
        const colorBox = new St.BoxLayout({ vertical: true, x_expand: true, style_class: 'alcove-settings-row' });
        colorBox.add_child(new St.Label({ text: 'ACCENT COLOR', style_class: 'alcove-settings-label', x_align: Clutter.ActorAlign.START }));

        const colorRow = new St.BoxLayout({ style_class: 'alcove-settings-colors' });
        const colors = ['#3584E4', '#E01B24', '#33D17A', '#F6D32D', '#FF7800', '#9141AC'];
        colors.forEach(color => {
            let btn = new St.Button({
                style_class: 'alcove-color-swatch',
                style: `background-color: ${color};`
            });
            btn.connect('button-press-event', () => this._setSuppress(true));
            btn.connect('button-release-event', () => {
                GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
                    this._setSuppress(false);
                    return GLib.SOURCE_REMOVE;
                });
                return Clutter.EVENT_PROPAGATE;
            });
            btn.connect('clicked', () => {
                if (this._onSetAccentCallback) this._onSetAccentCallback(color);
            });
            colorRow.add_child(btn);
        });
        colorBox.add_child(colorRow);
        this._settingsBox.add_child(colorBox);

        this._content.add_child(this._settingsBox);

        this.add_child(this._content);

        // --- Touchpad/Touch Swipe Gestures ---
        this._swipeAccumulator = 0;
        this._touchMode = false;
        this._touchStartX = 0;
        this._activeTouches = [];

        this.connect('captured-event', (actor, event) => {
            const type = event.type();

            // 1. Touchpad 2-finger Swipe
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

            // 2. Touchscreen 2-finger Swipe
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

            // 3. Fallback: Horizontal Mouse Scroll
            if (type === Clutter.EventType.SCROLL) {
                const direction = event.get_scroll_direction();
                if (direction === Clutter.ScrollDirection.LEFT) {
                    this._handleSwipeEnd(-60); // simulate swipe left
                    return Clutter.EVENT_STOP;
                } else if (direction === Clutter.ScrollDirection.RIGHT) {
                    this._handleSwipeEnd(60); // simulate swipe right
                    return Clutter.EVENT_STOP;
                }
            }

            return Clutter.EVENT_PROPAGATE;
        });

        // --- Click Detection ---
        this.connect('button-release-event', () => {
            if (!this._suppressClick && this._onClick) {
                this._onClick();
            }
            this._suppressClick = false;
            return Clutter.EVENT_PROPAGATE;
        });

        // --- Hover Polling ---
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
                    if (this._state === 'compact') {
                        this._expand();
                    }
                } else if (!inside && this._hovered) {
                    this._leaveCount++;
                    if (this._leaveCount >= 3) {
                        this._hovered = false;
                        this._leaveCount = 0;
                        if (this._state === 'expanded') {
                            this._collapse();
                        } else if (this._state === 'compact') {
                            this.dismiss();
                        }
                    }
                } else {
                    this._leaveCount = 0;
                }
            } catch(e) {
                log(`[alcove] Hover poll error: ${e.message}`);
            }
            return GLib.SOURCE_CONTINUE;
        });
    }

    _toggleCityDropdown() {
        if (this._cityDropdown) {
            this._closeCityDropdown();
            return;
        }

        this._cityDropdown = new St.ScrollView({
            style_class: 'alcove-dropdown-menu',
            visible: true,
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC
        });

        const list = new St.BoxLayout({ vertical: true, style_class: 'alcove-dropdown-list' });
        this._cityDropdown.set_child(list);

        CITIES.forEach(city => {
            const item = new St.Button({
                style_class: 'alcove-dropdown-item',
                label: city.name,
                x_expand: true,
                x_align: Clutter.ActorAlign.FILL
            });

            if (city.name === ConfigManager.data.cityName) {
                item.add_style_class_name('selected');
            }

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

        // Limit height to enable scrolling
        let [minHeight, naturalHeight] = this._cityDropdown.get_preferred_height(-1);
        if (naturalHeight > 200) {
            this._cityDropdown.set_height(200);
        }

        // Catch outside clicks
        this._stageEventId = global.stage.connect('captured-event', (stage, event) => {
            if (event.type() === Clutter.EventType.BUTTON_PRESS) {
                const [x, y] = event.get_coords();
                let [dx, dy] = this._cityDropdown.get_transformed_position();
                let dw = this._cityDropdown.width;
                let dh = this._cityDropdown.height;

                if (!(x >= dx && x <= dx + dw && y >= dy && y <= dy + dh)) {
                    this._closeCityDropdown();
                }
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }

    _closeCityDropdown() {
        if (this._cityDropdown) {
            this._cityDropdown.destroy();
            this._cityDropdown = null;
        }
        if (this._stageEventId) {
            global.stage.disconnect(this._stageEventId);
            this._stageEventId = null;
        }
    }

    _setSuppress(state) {
        this._suppressClick = state;
    }

    _easeBack() {
        this._content.ease({
            translation_x: 0, opacity: 255,
            duration: 250, mode: Clutter.AnimationMode.EASE_OUT_BACK
        });
    }

    _handleSwipeEnd(distance) {
        // Cycle: Media <-> Weather <-> Calendar <-> Settings
        const nextMap = {
            'media': 'weather',
            'weather': 'calendar',
            'calendar': 'settings',
            'settings': null
        };
        const prevMap = {
            'media': null,
            'weather': 'media',
            'calendar': 'weather',
            'settings': 'calendar'
        };

        if (distance < -50) { // Swipe Left (Next)
            let target = nextMap[this._mode];
            if (target === 'media' && !this._mediaMetadata) target = null;
            if (target) this._switchMode(target);
            else this._easeBack();
        } else if (distance > 50) { // Swipe Right (Previous)
            let target = prevMap[this._mode];
            if (target === 'media' && !this._mediaMetadata) target = null;
            if (target) this._switchMode(target);
            else this._easeBack();
        } else {
            this._easeBack();
        }
    }

    showNotification(title, body, notification) {
        if (this._expandTimeout) {
            GLib.source_remove(this._expandTimeout);
            this._expandTimeout = null;
        }

        this._mode = 'notification';
        this._hasBody = !!body && body.length > 0;
        this._notification = notification;

        this._titleLabel.set_text(title);
        this._bodyLabel.set_text(body || '');
        this._bodyLabel.visible = false;

        this._buildActions(notification);

        this._mediaBox.visible = false;
        this._progressTrack.visible = false;
        this._calendarBox.visible = false;
        this._weatherBox.visible = false;
        this._settingsBox.visible = false;
        this._leftBtn.visible = false;
        this._rightBtn.visible = false;

        this._setupWidth();
        this._animateIn();

        if (this._hasBody || this._hasActions) {
            this._expandTimeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 800, () => {
                if (this._state === 'compact') {
                    this._expand();
                }
                this._expandTimeout = null;
                return GLib.SOURCE_REMOVE;
            });
        }
    }

    showMedia(metadata, playPauseCb, nextCb, prevCb) {
        this._mediaMetadata = metadata;
        if (this._mode === 'media' && this.visible) {
            this._updateMediaMetadata(metadata);
            return;
        }

        this._mode = 'media';
        this._notification = null;
        this._hasActions = false;

        this._updateMediaMetadata(metadata);

        this._prevBtn._callback = prevCb;
        this._playPauseBtn._callback = playPauseCb;
        this._nextBtn._callback = nextCb;

        this._mediaBox.visible = false;
        this._mediaBox.opacity = 0;
        this._actionsBox.visible = false;
        this._calendarBox.visible = false;
        this._weatherBox.visible = false;
        this._settingsBox.visible = false;
        this._leftBtn.visible = false;
        this._rightBtn.visible = false;

        this._progressTrack.visible = true;
        this._progressTrack.opacity = 255;
        this.updateProgress(metadata.position || 0, metadata.length || 0);

        this._setupWidth();
        this._animateIn();

        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            this.updateProgress(metadata.position || 0, metadata.length || 0);
            return GLib.SOURCE_REMOVE;
        });
    }

    showWeather(data) {
        if (this._mode === 'weather' && this.visible) {
            this.updateWeather(data);
            return;
        }

        this._mode = 'weather';
        this._notification = null;
        this._hasActions = false;

        this.updateWeather(data);

        this._mediaBox.visible = false;
        this._progressTrack.visible = false;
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
        this._weatherTempLabel.set_text(`${data.temp}°C`);
        this._weatherDescLabel.set_text(data.desc);

        this._weatherForecastBox.destroy_all_children();

        data.forecast.forEach(day => {
            const dayBox = new St.BoxLayout({
                style_class: 'alcove-weather-forecast-day',
                vertical: true,
                x_align: Clutter.ActorAlign.CENTER
            });
            dayBox.add_child(new St.Label({ text: day.day, style_class: 'alcove-floating-body' }));
            dayBox.add_child(new St.Icon({ icon_name: day.icon, icon_size: 18, style_class: 'alcove-icon' }));
            dayBox.add_child(new St.Label({ text: `${day.high}° ${day.low}°`, style_class: 'alcove-floating-body' }));
            this._weatherForecastBox.add_child(dayBox);
        });
    }

    showCalendar() {
        if (this._mode === 'calendar' && this.visible) {
            return;
        }

        this._mode = 'calendar';
        this._notification = null;
        this._hasActions = false;

        this._leftBtn.visible = true;
        this._rightBtn.visible = true;
        this._calendar.resetToToday(); // Reset to current month when opened
        this._calendar.updateTitle();

        this._mediaBox.visible = false;
        this._progressTrack.visible = false;
        this._actionsBox.visible = false;
        this._weatherBox.visible = false;
        this._settingsBox.visible = false;
        this._calendarBox.visible = false;

        this._setupWidth();
        this._animateIn();
    }

    showSettings() {
        if (this._mode === 'settings' && this.visible) {
            return;
        }

        this._mode = 'settings';
        this._notification = null;
        this._hasActions = false;
        this._titleLabel.set_text('Settings');

        this._mediaBox.visible = false;
        this._progressTrack.visible = false;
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

        if (newMode === 'media') {
            this._mediaBox.visible = this._state === 'expanded';
            this._progressTrack.visible = true;
            this._calendarBox.visible = false;
            this._weatherBox.visible = false;
            this._settingsBox.visible = false;
            this._leftBtn.visible = false;
            this._rightBtn.visible = false;
            this._updateMediaMetadata(this._mediaMetadata);
        } else if (newMode === 'weather') {
            this._mediaBox.visible = false;
            this._progressTrack.visible = false;
            this._calendarBox.visible = false;
            this._weatherBox.visible = this._state === 'expanded';
            this._settingsBox.visible = false;
            this._leftBtn.visible = false;
            this._rightBtn.visible = false;
            this._titleLabel.set_text('Weather');
            // FIX: Push weather data to UI when switched to
            if (this._weatherData) this.updateWeather(this._weatherData);
        } else if (newMode === 'calendar') {
            this._mediaBox.visible = false;
            this._progressTrack.visible = false;
            this._calendarBox.visible = this._state === 'expanded';
            this._weatherBox.visible = false;
            this._settingsBox.visible = false;
            this._leftBtn.visible = true;
            this._rightBtn.visible = true;
            this._calendar.updateTitle();
        } else if (newMode === 'settings') {
            this._mediaBox.visible = false;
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
            this.ease({
                height: targetH,
                duration: 300,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            });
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
        this._playPauseBtn.setIcon(
            isPlaying ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic'
        );
    }

    updateProgress(position, length) {
        if (!length || length <= 0) {
            this._progressFill.set_width(0);
            return;
        }
        const ratio = Math.min(1.0, Math.max(0, position / length));
        const trackWidth = this._progressTrack.get_width();
        if (trackWidth > 0) {
            this._progressFill.set_width(Math.floor(trackWidth * ratio));
        }
    }

    hideMedia() {
        if (this._mode !== 'media') return;
        this._progressTrack.visible = false;
        this.dismiss();
    }

    _setupWidth() {
        const monitor = Main.layoutManager.primaryMonitor;
        if (!monitor) return;

        const maxWidth = 380;
        this.set_width(maxWidth);

        const innerWidth = maxWidth - 40;
        this._titleLabel.set_width(innerWidth);
        this._bodyLabel.set_width(innerWidth);
        this._calendarBox.set_width(innerWidth);
        this._weatherBox.set_width(innerWidth);
        this._settingsBox.set_width(innerWidth);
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
        this._progressTrack.set_width(innerWidth);
    }

    _animateIn() {
        this.set_scale(0.3, 0.5);
        this.translation_y = -20;
        this.opacity = 0;
        this.visible = true;
        this._state = 'compact';

        this.ease({
            opacity: 255,
            scale_x: 1.0,
            scale_y: 1.0,
            translation_y: 0,
            duration: 350,
            mode: Clutter.AnimationMode.EASE_OUT_BACK,
        });
    }

    _getTargetHeight() {
        const topH = this._topRow.get_preferred_height(-1)[1];
        let contentH = topH;

        if (this._mode === 'notification') {
            if (this._hasBody && this._bodyLabel.visible) {
                contentH += 6 + 2 + this._measureWrappedTextHeight(this._bodyLabel, this._bodyLabel.get_width());
            }
            if (this._hasActions && this._actionsBox.visible) {
                contentH += 6 + 6 + this._actionsBox.get_preferred_height(-1)[1];
            }
        } else if (this._mode === 'media') {
            if (this._mediaBox.visible) {
                contentH += 6 + 6 + this._mediaBox.get_preferred_height(-1)[1];
            }
            if (this._progressTrack.visible) {
                contentH += 6 + 6 + this._progressTrack.get_preferred_height(-1)[1];
            }
        } else if (this._mode === 'weather') {
            if (this._weatherBox.visible) {
                contentH += 6 + 6 + this._weatherBox.get_preferred_height(-1)[1];
            }
        } else if (this._mode === 'calendar') {
            if (this._calendarBox.visible) {
                contentH += 6 + 6 + this._calendarBox.get_preferred_height(-1)[1];
            }
        } else if (this._mode === 'settings') {
            if (this._settingsBox.visible) {
                contentH += 6 + 6 + this._settingsBox.get_preferred_height(-1)[1];
            }
        }

        return contentH + 24;
    }

    _expand() {
        if (this._state === 'expanded') return;
        this._state = 'expanded';

        const elementsToFade = [];

        if (this._mode === 'notification') {
            if (this._hasBody) {
                this._bodyLabel.visible = true;
                elementsToFade.push(this._bodyLabel);
            }
            if (this._hasActions) {
                this._actionsBox.visible = true;
                elementsToFade.push(this._actionsBox);
            }
        } else if (this._mode === 'media') {
            this._mediaBox.visible = true;
            elementsToFade.push(this._mediaBox);
            if (this._hasBody) {
                this._bodyLabel.visible = true;
                elementsToFade.push(this._bodyLabel);
            }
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
            el.ease({
                opacity: 255,
                duration: 200,
                delay: i * 50,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            });
        });

        this.ease({
            height: targetH,
            duration: 250,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    }

    _collapse() {
        if (this._state !== 'expanded') return;
        this._state = 'compact';

        if (this._hasBody) this._bodyLabel.visible = false;
        if (this._hasActions) this._actionsBox.visible = false;
        if (this._mode === 'media') this._mediaBox.visible = false;
        if (this._mode === 'weather') this._weatherBox.visible = false;
        if (this._mode === 'calendar') this._calendarBox.visible = false;
        if (this._mode === 'settings') this._settingsBox.visible = false;

        this.queue_relayout();
        const compactH = this.get_preferred_height(this.get_width())[1];
        this.ease({
            height: compactH,
            duration: 200,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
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
        } catch (e) {
            return label.get_preferred_height(-1)[1];
        }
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
                if (this._notification) {
                    this._notification.activateAction(action.id);
                }
                this._dismissParent();
            });
            this._actionsBox.add_child(btn);
        });
    }

    _dismissParent() {
        if (this._dismissCallback) this._dismissCallback();
        this.dismiss(); // Ensure it always self-dismisses to avoid getting stuck
    }

    setDismissCallback(cb) {
        this._dismissCallback = cb;
    }

    dismiss() {
        this._closeCityDropdown();
        this._state = 'idle';
        this._mode = 'none';
        this._notification = null;
        if (this._expandTimeout) {
            GLib.source_remove(this._expandTimeout);
            this._expandTimeout = null;
        }
        this._isTransitioning = true;
        this.ease({
            opacity: 0,
            scale_x: 0.3,
            scale_y: 0.5,
            translation_y: -20,
            duration: 250,
            mode: Clutter.AnimationMode.EASE_IN_CUBIC,
            onComplete: () => {
                this.visible = false;
                this.set_scale(1, 1);
                this.translation_y = 0;
                this._isTransitioning = false;
            },
        });
    }

    destroy() {
        if (this._hoverCheckId) {
            GLib.source_remove(this._hoverCheckId);
            this._hoverCheckId = null;
        }
        this._closeCityDropdown();
        if (this._expandTimeout) {
            GLib.source_remove(this._expandTimeout);
            this._expandTimeout = null;
        }
        super.destroy();
    }
});


/* ============================================================
 * Panel Pill
 * ============================================================ */

const PanelPill = GObject.registerClass(
class PanelPill extends St.Widget {
    _init() {
        super._init({
            style_class: 'alcove-pill state-idle',
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
            y_expand: true,
            reactive: true,
            can_focus: true,
            track_hover: true,
            layout_manager: new Clutter.BinLayout(),
        });

        this._state = 'idle';
        this._lastHoverTime = 0;

        this._box = new St.BoxLayout({
            style_class: 'alcove-pill-box',
            orientation: Clutter.Orientation.HORIZONTAL,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
            y_expand: true,
        });

        this._label = new St.Label({
            text: 'alcove',
            style_class: 'alcove-pill-label',
            y_align: Clutter.ActorAlign.CENTER,
            x_align: Clutter.ActorAlign.CENTER,
            x_expand: true,
            y_expand: true,
        });
        this._label.clutter_text.alignment = Pango.Alignment.CENTER;
        this._box.add_child(this._label);

        this._badgeLabel = new St.Label({
            text: '',
            style_class: 'alcove-pill-badge',
            visible: false,
            x_align: Clutter.ActorAlign.END,
            y_align: Clutter.ActorAlign.CENTER,
            x_expand: false,
            y_expand: false,
        });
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
                if (this._onIdleClick) this._onIdleClick(); // Clicking again dismisses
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

    setLabel(text) { this._label.set_text(text); }

    pulse() {
        this.ease({
            scale_x: 1.15, scale_y: 1.15, duration: 200,
            mode: Clutter.AnimationMode.EASE_OUT_BACK,
            onComplete: () => {
                this.ease({
                    scale_x: 1.0, scale_y: 1.0, duration: 250,
                    mode: Clutter.AnimationMode.EASE_OUT_ELASTIC,
                });
            },
        });
    }

    setBadge(count) {
        if (count > 0) {
            this._badgeLabel.set_text(count > 99 ? '99+' : `${count}`);
            this._badgeLabel.visible = true;
        } else {
            this._badgeLabel.visible = false;
        }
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
            if (this._notificationIslandActive || this._mediaIslandActive || this._calendarIslandActive || this._weatherIslandActive || this._settingsIslandActive) {
                this._dismiss();
            } else {
                this._showCalendarIsland();
            }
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
                        if (this._mediaMetadata) {
                            this._showMediaIsland();
                        } else {
                            this._showCalendarIsland();
                        }
                    }
                    if (this._island._state === 'compact') {
                        this._island._expand();
                    }
                } else if (!this._island._hovered && this._island.visible &&
                           (this._island._mode === 'media' || this._island._mode === 'calendar' || this._island._mode === 'weather' || this._island._mode === 'settings')) {
                    if (Date.now() - this._pill._lastHoverTime > 150) {
                        this._dismiss();
                    }
                }
            } catch (e) {
                log(`[alcove] Pill hover poll error: ${e.message}`);
            }
            return GLib.SOURCE_CONTINUE;
        });

        this._island._onClick = () => {
            this._dismiss();
        };

        this._island._onSetLocationCallback = (city) => {
            ConfigManager.data.cityName = city.name;
            ConfigManager.save();
            this._weather.setLocation(city.lat, city.lon);
        };

        this._island._onSetAccentCallback = (color) => {
            ConfigManager.data.accent = color;
            ConfigManager.save();
            this._applyAccent(color);
        };

        this._notificationIslandActive = false;
        this._mediaIslandActive = false;
        this._calendarIslandActive = false;
        this._weatherIslandActive = false;
        this._settingsIslandActive = false;
        this._isTransitioning = false;
        this._notificationQueue = [];

        this._clockInterval = null;
        this._updateClock();

        this._media = new MediaController();
        this._media.onStateChange((metadata) => {
            this._onMediaChanged(metadata);
        });

        this._weather = new WeatherController();
        this._weatherData = null;
        this._weather.onStateChange((rawData) => {
            this._weatherData = this._weather.getParsedData();
            this._island._weatherData = this._weatherData; // Keep island data synced
            if (this._island._mode === 'weather') {
                this._island.updateWeather(this._weatherData);
            }
        });

        this._applyAccent(ConfigManager.data.accent);

        this._notificationListener = Main.messageTray.connect('source-added', (tray, source) => {
            this._onSourceAdded(tray, source);
        });

        const sources = Main.messageTray.getSources();
        for (const source of sources) {
            this._onSourceAdded(Main.messageTray, source);
        }
    }

    _applyAccent(color) {
        if (this._island && this._island._progressFill) {
            this._island._progressFill.set_style(`background-color: ${color};`);
        }
        if (this._island && this._island._calendar) {
            this._island._calendar.setAccentColor(color);
        }
    }

    _onSourceAdded(tray, source) {
        if (this._connectedSources.has(source)) return;
        const id = source.connect('notification-added', (src, notification) => {
            const title = notification.title || src.title || 'Notification';
            const body = notification.body || '';
            this._showNotification(title, body, notification);
        });
        this._connectedSources.set(source, id);
    }

    disable() {
        log('[alcove] Disabling...');

        if (this._notificationListener) {
            Main.messageTray.disconnect(this._notificationListener);
            this._notificationListener = null;
        }

        if (this._connectedSources) {
            for (const [source, id] of this._connectedSources) {
                source.disconnect(id);
            }
            this._connectedSources.clear();
        }

        if (this._pillHoverCheckId) {
            GLib.source_remove(this._pillHoverCheckId);
            this._pillHoverCheckId = null;
        }

        if (this._media) {
            this._media.destroy();
            this._media = null;
        }
        this._mediaMetadata = null;
        this._mediaCallbacks = null;
        this._notificationQueue = [];
        this._mediaIslandActive = false;
        this._calendarIslandActive = false;
        this._weatherIslandActive = false;
        this._settingsIslandActive = false;
        this._isTransitioning = false;
        this._clearDismissTimeout();

        if (this._showNextTimeout) {
            GLib.source_remove(this._showNextTimeout);
            this._showNextTimeout = null;
        }

        if (this._island) {
            Main.uiGroup.remove_child(this._island);
            this._island.destroy();
            this._island = null;
        }

        if (this._pill) {
            Main.panel._centerBox.remove_child(this._pill);
            this._pill.destroy();
            this._pill = null;
        }

        if (this._clockInterval) {
            GLib.source_remove(this._clockInterval);
            this._clockInterval = null;
        }
        this._hideSystemClock(false);

        if (this._weather) {
            this._weather.destroy();
            this._weather = null;
        }
        this._weatherData = null;
    }

    _updateClock() {
        const now = new Date();
        const hours = now.getHours();
        const minutes = now.getMinutes().toString().padStart(2, '0');
        const timeStr = `${hours}:${minutes}`;
        if (this._pill && this._pill._state === 'idle') {
            this._pill.setLabel(timeStr);
        }

        // Align to next minute boundary to save power
        const msToNextMinute = (60 - now.getSeconds()) * 1000;
        this._clockInterval = GLib.timeout_add(GLib.PRIORITY_DEFAULT, msToNextMinute, () => {
            this._updateClock();
            return GLib.SOURCE_REMOVE;
        });
    }

    _hideSystemClock(hide) {
        try {
            const dateMenu = Main.panel?.statusArea?.dateMenu;

            if (hide) {
                if (this._originalClockStates) return;
                this._originalClockStates = [];
                if (dateMenu) {
                    this._originalClockStates.push({ actor: dateMenu, visible: dateMenu.visible, width: dateMenu.width });
                    dateMenu.visible = false;
                    dateMenu.hide();
                    dateMenu.set_width(0);
                }
                if (Main.panel._centerBox) {
                    for (const child of Main.panel._centerBox.get_children()) {
                        if (child !== this._pill && child.style_class?.includes('clock')) {
                            this._originalClockStates.push({ actor: child, visible: child.visible, width: child.width });
                            child.visible = false;
                            child.set_width(0);
                        }
                    }
                }
            } else {
                if (this._originalClockStates) {
                    for (const state of this._originalClockStates) {
                        state.actor.visible = state.visible;
                        state.actor.set_width(state.width);
                        if (state.visible) state.actor.show();
                    }
                    this._originalClockStates = null;
                }
            }
        } catch (e) {
            log(`[alcove] Error hiding system clock: ${e.message}`);
        }
    }

    _showNotification(title, body, notification) {
        if (this._notificationIslandActive || this._mediaIslandActive || this._calendarIslandActive || this._weatherIslandActive || this._settingsIslandActive) {
            this._notificationQueue.push({ title, body, notification, queuedAt: Date.now() });
            this._pill.setBadge(this._notificationQueue.length);
            return;
        }

        this._calendarIslandActive = false;
        this._mediaIslandActive = false;
        this._weatherIslandActive = false;
        this._settingsIslandActive = false;
        this._pill.pulse();
        this._island.setDismissCallback(() => this._dismiss());
        this._island.showNotification(title, body, notification);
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
            this._updateClock();
            return;
        }

        const next = this._notificationQueue.shift();
        this._pill.setBadge(this._notificationQueue.length);
        this._pill.pulse();

        try {
            this._island.setDismissCallback(() => this._dismiss());
            this._island.showNotification(next.title, next.body, next.notification);
            this._notificationIslandActive = true;
            this._startDismissTimer(5000);
        } catch (e) {
            log(`[alcove] Failed to show queued notification: ${e.message}`);
        }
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
            this._island.hideMedia();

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
        };

        if (this._mediaIslandActive && (this._island._mode === 'media')) {
            this._island._updateMediaMetadata(metadata);
            this._island.updateProgress(metadata.position || 0, metadata.length || 0);
        }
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
            this._mediaCallbacks.previous
        );

        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            this._isTransitioning = false;
            return GLib.SOURCE_REMOVE;
        });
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

        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            this._isTransitioning = false;
            return GLib.SOURCE_REMOVE;
        });
    }

    _dismiss() {
        this._notificationIslandActive = false;
        this._mediaIslandActive = false;
        this._calendarIslandActive = false;
        this._weatherIslandActive = false;
        this._settingsIslandActive = false;
        this._clearDismissTimeout();

        if (this._showNextTimeout) {
            GLib.source_remove(this._showNextTimeout);
            this._showNextTimeout = null;
        }

        this._island.dismiss();

        if (this._notificationQueue.length > 0) {
            this._showNextTimeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
                this._showNextTimeout = null;
                this._showNextNotification();
                return GLib.SOURCE_REMOVE;
            });
        } else {
            this._pill.setState('idle');
            this._updateClock();
            this._pill.setBadge(0);
        }
    }

    _clearDismissTimeout() {
        if (this._dismissTimeout) {
            GLib.source_remove(this._dismissTimeout);
        }
        this._dismissTimeout = null;
    }
}