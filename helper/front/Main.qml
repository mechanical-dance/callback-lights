// Lights: the front screen in retro dots. The phone's home screen (lipstick) shows the page named in
// dconf /desktop/lipstick-jolla-home/aux_display_view; the helper puts this one there when the front
// screen is turned on in the app, and what was chosen for it under /apps/lights-cover.
// A call always wins, then an alarm. Else: missed calls and messages, charging, low battery,
// the clock, the next alarm, the weather. Volume up shows the next page, down the one before; the cover stays lit.
// On a message or a missed call volume down asks CLEAR?, and once more takes it away for good.
// While music plays its page comes first, and there a short press changes the song, a long one the page.
import QtQuick 2.6
import Nemo.Time 1.0
import org.nemomobile.systemsettings 1.0
import com.jolla.lipstick 0.1
import org.nemomobile.lipstick 0.1
import Nemo.DBus 2.0
import Nemo.FileManager 1.0
import Amber.Mpris 1.0
import Nemo.Configuration 1.0
import Nemo.KeepAlive 1.2
import Sailfish.Silica 1.0
import "Draw.js" as D

Rectangle {
    id: root

    // Set by lipstick.
    property bool lit
    property bool ringing
    property string callerNumber
    property string callerName

    readonly property int mostNews: 4
    readonly property int level: battery.chargePercentage < 0 ? -1 : Math.min(battery.chargePercentage, 100)       // -1: not known yet, as the phone starts
    property bool charging: false
    property bool chargerKnown: false
    readonly property bool low: level >= 0 && level <= 15 && !charging
    property date time: wallClock.time

    property var news: []
    readonly property var pages: {
        var p = news.slice(0, mostNews)
        if (music) p.unshift({ source: "DotsMusic.qml" })
        if (charging) p.push({ source: "DotsCharge.qml" })
        if (low) p.push({ source: "DotsBattery.qml" })
        p.push({ source: "Dots.qml" })
        if (nextAlarm) p.push(nextAlarm)
        for (var i = 0; i < weather.length; i++) p.push({ source: "DotsWeather.qml", id: "weather " + weather[i].place, weather: weather[i] })
        return p
    }
    property int index: 0
    // The page seen stays when another one before it comes or goes; if it goes itself, the next takes its place
    property string current: ""
    function pageId(i) { var p = pages[Math.min(i, pages.length - 1)]; return p.id || p.source }
    onPagesChanged: {
        for (var i = 0; i < pages.length; i++) if (pageId(i) === current) { index = i; return }
        current = pageId(index)
    }
    readonly property bool busy: ringing || !!appCall
    readonly property var page: ringing ? { source: "DotsCall.qml", who: nameless ? "Incoming call" : callerName, number: nameless ? "" : callerNumber }
                                        : appCall ? { source: "DotsCall.qml", who: nameless ? "Incoming call" : appCall.who, app: appCall.app }
                                        : alarmState > 0 ? alarmPage
                                        : pages[Math.min(index, pages.length - 1)]
    property double darkSince: 0
    property double litSince: 0
    property double since: 0
    property real t: 0

    width: 128
    height: 160
    color: "#000000"

    function begin() { since = Date.now(); t = 0 }
    onRingingChanged: { begin(); if (ringing) relight(); else if (!appCall) letTen() }       // what we asked for as the phone was opened must not outlast the call
    onIndexChanged: { current = pageId(index); begin() }
    onLitChanged: {
        if (!lit) {
            darkSince = Date.now()
            drop()
            if (appCall) { holdCall(); return }
            if (darkSince - arrived < 3000) { stay(); return }          // it went off because of the news: no
            if (!keys.exists) dark()
            return
        }
        litSince = Date.now()
        over = false
        if (litSince - arrived > 4000) touched = litSince
        begin()
        tries = 0
        ask()
        if (appCall) shimmer.call("KeepLit", [true]); else if (keys.exists && !ringing) stay()
        if (greeting || alarmState > 0) { see(); return }
        var last = Math.min(index, pages.length - 1)
        index = Date.now() - darkSince >= 4000 ? start() : keys.exists ? last : (last + 1) % pages.length
        toWeather()
        see()
    }
    // Where to begin: at the music, unless something came that was not on the cover yet
    property double seen: 0
    function start() { return music && news.length > 0 && news[0].when > seen ? 1 : 0 }
    function see() { if (lit && news.length > 0 && page.when === news[0].when) seen = news[0].when }
    onPageChanged: see()

    // ---------- as chosen in the app ----------

    ConfigurationValue { id: apps; key: "/apps/lights-cover/apps"; defaultValue: "all"; onValueChanged: refresh.restart() }       // all, or those that may show: packages, @sms, @missed
    ConfigurationValue { id: people; key: "/apps/lights-cover/names"; defaultValue: "shown"; onValueChanged: refresh.restart() }  // shown, hidden
    ConfigurationValue { id: coming; key: "/apps/lights-cover/message"; defaultValue: "lights" }                                  // a new one lights the cover, or it stays dark
    readonly property bool all: apps.value === "all"
    readonly property bool nameless: people.value === "hidden"
    // Every coloured element on the board follows this: classic, ambience (shades of the phone's current
    // ambience colour) or a fixed, bold look. Unverified on a phone: Theme.highlightColor is Silica's usual
    // way at an ambience's accent colour, but this cover page has not been seen running on-device.
    ConfigurationValue { id: themeChoice; key: "/apps/lights-cover/theme"; defaultValue: "classic"; onValueChanged: applyTheme() }
    property color ambienceColor: Theme.highlightColor
    onAmbienceColorChanged: if (themeChoice.value === "ambience") applyTheme()
    property int themeGen: 0   // bumped whenever the palette changes, so that every page's Canvas repaints
    function applyTheme() { D.setTheme(themeChoice.value, themeChoice.value === "ambience" ? ambienceColor.toString() : undefined); themeGen++ }
    Component.onCompleted: applyTheme()
    ConfigurationValue { id: quiet; key: "/apps/lights-cover/quiet"; defaultValue: "" }                                          // the app's quiet hours: 23-7, or none
    // And in the phone's settings: do not disturb, 24 or 12 hours
    ConfigurationValue { id: disturb; key: "/lipstick/do_not_disturb"; defaultValue: false }
    ConfigurationValue { id: clock; key: "/sailfish/i18n/lc_timeformat24h"; defaultValue: "24"; onValueChanged: D.setTwelve(value === "12") }

    // No light for a new message then. Calls and alarms are not asked
    function hush() {
        var q = quiet.value.split("-"), h = new Date().getHours(), from = Number(q[0]), to = Number(q[1])
        return !!disturb.value || (q.length === 2 && (from < to ? h >= from && h < to : h >= from || h < to))
    }
    // The helper takes this away and waits for it to come back: so it knows that the page is really there
    ConfigurationValue { id: alive; key: "/apps/lights-cover/alive"; onValueChanged: root.here() }
    function here() { if (started && alive.value !== "yes") alive.value = "yes" }

    // ---------- a call in an app ----------

    // The phone knows only its own calls. One in WhatsApp and the like is a notice, there while it
    // rings: the call page, lit all that time as for a real call, at most 90 s. The keys do nothing.
    property var appCall: null
    property string callDone: ""        // the notice that rang too long: a message again
    onAppCallChanged: {
        begin()
        if (appCall) { tooLong.restart(); if (shut) holdCall() }
        else { tooLong.stop(); index = music && news.length > 0 ? 1 : 0; if (!ringing) stay() }
    }
    function holdCall() { if (ringing) return; shimmer.call("KeepLit", [false]); shimmer.call("KeepLit", [true]); relight() }
    Timer { id: tooLong; interval: 90000; onTriggered: { root.callDone = root.appCall ? root.appCall.id : ""; root.collect() } }

    // ---------- the volume keys ----------

    // The phone's cover service keeps them to itself, and a press while the cover is lit turns it
    // off. Only not while KeepLit holds it, and for 10 s after: that is the light the page asks for.
    // It hears of the keys from a small helper (keys.c): one file for each key, there while
    // it is held. Without the helper a press shows only as the cover going dark.
    property bool started: false
    FileWatcher { id: keys; fileName: "/run/callback-lights-key" }
    FileWatcher { fileName: "/run/callback-lights-key-up"; onExistsChanged: if (exists) root.key(1); else root.release() }
    FileWatcher { fileName: "/run/callback-lights-key-down"; onExistsChanged: if (exists) root.key(-1); else root.release() }
    // Something new came. The cover service knows nothing of it. On a dark cover of a shut phone a
    // message or a missed call lights it, as a key does; on a lit one the news gets the whole 10 s
    // to be read. That up to a minute after the last key, so that a notice that changes all the
    // time cannot keep the cover lit. Not for the old ones found when the page is loaded.
    property double arrived: 0
    property double touched: 0
    property double born: Date.now()
    function greet() {
        var now = Date.now()
        if (busy || alarmState > 0 || now - born < 10000) return
        if (lit || now - darkSince < 1500) { if (now - touched > 60000) return }
        else if ((news[0].person || !all) && shut && coming.value !== "dark" && !hush()) touched = now
        else return
        arrived = now
        begin()
        stay()
    }
    function stay() { enough = false; if (lit) awake.restart(); shimmer.call("KeepLit", [true]); letTen() }
    function key(way) {
        if (!started || !keys.exists || !lit || busy || Date.now() - litSince < 100) return     // the press that lit it
        var asleep = over
        stay()
        touched = Date.now()
        first = 0
        if (asleep) return                                          // it looked dark already: only light it
        if (alarmState === 1) snooze()
        else if (alarmState === 2) { if (Date.now() - snoozedAt > 2000) alarmState = 0 }           // not a double press
        else if (asking) answer(way)
        else if (page.source === "DotsMusic.qml") { songWay = way; hold.restart() }
        else if (way > 0 || !offer()) turn(way)
    }
    function turn(way) { index = (Math.min(index, pages.length - 1) + way + pages.length) % pages.length }
    property int songWay: 0             // the key held on the music page, until it is known if long
    Timer { id: hold; interval: 500; onTriggered: { var w = root.songWay; root.songWay = 0; root.turn(w) } }
    function release() {
        if (!songWay) return
        var way = songWay
        songWay = 0
        hold.stop()
        if (!music || busy || alarmState > 0) return
        if (way > 0 ? !player.canGoNext : !player.canGoPrevious) return
        if (way > 0) player.next(); else player.previous()
        skip = way
        skipped.restart()
    }

    // ---------- clearing ----------

    // The page slides away and CLEAR? comes in. Volume down again takes the notice away, as a swipe
    // on the open phone does; volume up or five seconds mean no. Only what was on the page goes: if
    // something new comes meanwhile, or anything about the notice changes, nothing is taken away.
    property var clearing: null         // the news asked about, there as long as it can be seen
    property bool asking: false         // the keys answer
    property bool removing: false       // yes was said, the phone has not taken it away yet
    property bool cleared: false        // it has
    property double askedAt: 0
    property real rest: 1               // of the time to answer
    property real slide: 0              // px: 0 = the page, 128 = the question, 256 = the page after it
    readonly property bool calm: lit && shut && !busy && alarmState === 0
    onCalmChanged: if (!calm) drop()
    function offer() {
        var p = page
        if (!calm || !p.all) return false
        for (var i = 0; i < p.all.length; i++) if (!p.all[i].n || !p.all[i].n.userRemovable) return false      // the app wants it to stay
        if (slide > 128) { slider.stop(); slide = 0 }
        clearing = p
        removing = cleared = false
        asking = true
        askedAt = Date.now()
        rest = 1
        slideTo(128)
        return true
    }
    function answer(way) {
        if (cleared) { onward(); return }                           // seen: go on
        if (removing) return
        if (way > 0) { back(); return }
        if (Date.now() - askedAt < 300) return                      // nobody has read it yet
        var all = clearing.all
        for (var i = 0; i < all.length; i++) if (!all[i].n || words(all[i].n) !== all[i].words || stamp(all[i].n) !== all[i].when) { drop(); return }
        removing = true
        stuck.restart()
        for (i = 0; i < all.length; i++) all[i].n.removeRequested()
    }
    function words(n) { return n.body || n.previewBody || "" }
    function stamp(n) { return n.timestamp ? new Date(n.timestamp).getTime() : 0 }
    function check(at) {                // the news were read again
        if (!clearing || cleared || !asking) return
        var now = at[clearing.id], was = clearing.all
        if (removing) { if (!now) { removing = false; cleared = true; stuck.stop(); sign.restart() } return }
        var same = !!now && now.length === was.length
        for (var i = 0; same && i < now.length; i++) same = now[i].when === was[i].when && now[i].words === was[i].words
        if (!same) drop()
    }
    function back() { asking = removing = false; slideTo(0) }       // no
    function onward() { asking = false; sign.stop(); slideTo(256) }
    function drop() {                   // at once
        slider.stop(); sign.stop(); stuck.stop()
        slide = 0
        asking = removing = cleared = false
        clearing = null
    }
    function slideTo(x) { slider.stop(); slider.to = x; slider.start() }
    NumberAnimation {
        id: slider
        target: root; property: "slide"
        duration: 240; easing.type: Easing.InOutQuad
        onStopped: if (!root.asking && (root.slide === 0 || root.slide === 256)) root.drop()
    }
    Timer {
        interval: 167; repeat: true
        running: root.asking && !root.removing && !root.cleared
        onTriggered: { root.rest = Math.max(0, 1 - (Date.now() - root.askedAt) / 5000); if (!root.rest) root.back() }
    }
    Timer { id: sign; interval: 1000; onTriggered: root.onward() }
    Timer { id: stuck; interval: 1500; onTriggered: root.back() }   // it stays: show it again

    // ---------- music ----------

    // The phone's own player and Android's come the same way. The page stays 3 s after the music
    // stops: between two songs some players report a stop.
    property bool music: false
    property int skip: 0
    readonly property bool playing: player.playbackStatus === Mpris.Playing
    onPlayingChanged: if (playing) { silence.stop(); if (!music) { var first = index === 0; music = true; if (first) index = 0 } } else silence.restart()
    Timer { id: silence; interval: 3000; onTriggered: root.music = false }
    Timer { id: skipped; interval: 900; onTriggered: root.skip = 0 }
    MprisController { id: player }
    function text(v) { return v === undefined || v === null ? "" : typeof v === "object" && v.length !== undefined ? Array.prototype.join.call(v, ", ") : String(v) }
    readonly property string song: text(player.metaData ? player.metaData.title : "") || player.identity || "MUSIC"
    readonly property string artist: text(player.metaData ? player.metaData.contributingArtist : "") || text(player.metaData ? player.metaData.albumArtist : "")
    onSongChanged: if (page.source === "DotsMusic.qml") begin()

    // The cable is known at once (cable.sh), "charging" about 1.5 s later (mce). The cable alone
    // counts for 4 s: if no charging follows, it was not a working charger.
    property bool mceOn: false
    property bool cableOnly: false
    FileWatcher {
        id: cable
        fileName: "/run/callback-lights-cable"
        onExistsChanged: {
            root.cableOnly = exists
            if (exists) trust.restart()
            else { trust.stop(); root.mceOn = false; askAgain.restart() }
            root.charger()
        }
    }
    Timer { id: trust; interval: 4000; onTriggered: { root.cableOnly = false; root.charger() } }
    Timer { id: askAgain; interval: 1000; onTriggered: mce.ask() }
    function charger() {
        var on = mceOn || cableOnly, plugged = chargerKnown && on && !charging && !busy
        if (plugged) {          // light first: the panel needs half a second
            greeting = true
            shimmer.call("KeepLit", [true])
            relight()
            letGo.restart()
        }
        charging = on
        if (plugged)
            for (var i = 0; i < pages.length; i++) if (pages[i].source === "DotsCharge.qml") index = i
    }

    // ---------- alarm ----------

    // The next clock alarm that is on, snoozed ones too. The phone sends the list of what waits
    // ({ cookie: seconds }) at every change; timers and calendar are left out by their type.
    property var nextAlarm: null
    property var waiting: ({})
    property var types: ({})
    function wait(map) {
        waiting = map
        for (var c in map) if (types[c] === undefined) askType(c)
        pick()
    }
    function askType(c) {
        time_.typedCall("get_attributes_by_cookie", [{ "type": "u", "value": Number(c) }],
                        function(a) { types[c] = a.type || ""; root.pick() })
    }
    function pick() {
        var best = 0
        for (var c in waiting) if (types[c] === "clock" && (!best || waiting[c] < best)) best = waiting[c]
        var d = new Date(best * 1000)
        nextAlarm = best ? alarmAt(d, day(d), false) : null
    }
    function day(d) { return ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][d.getDay()] + " " + d.getDate() }

    // One that rings: 1 = ringing, 2 = snoozed. A volume key snoozes it (a kitchen timer: stops):
    // the alarm's window is closed as by the phone's own gesture, its program does the rest. The
    // phone's power key request is no good, it is ignored while the phone is shut.
    property int alarmState: 0
    property int snoozeTime: 300
    property string rang: ""            // the one that went off last, and its kind
    property string rangKind: ""
    property bool asked: false          // the volume key was pressed for this one
    property var alarmPage: null
    property Item alarmWindow: null     // the one to close, never another that came over it
    property double fired: 0            // when the phone last changed its list of waiting alarms
    // The phone says open, closed, or undef: that one when its main screen came on inside the closed
    // phone (the home screen started anew, say), and it stays so until the lid moves. Still closed.
    property bool shut: false
    readonly property var alarmLayer: Lipstick.compositor ? Lipstick.compositor.alarmLayer : null
    readonly property bool alarmOpen: !!alarmLayer && !!alarmLayer.window && !alarmLayer.callWindow
    onAlarmOpenChanged: {
        if (alarmOpen && Date.now() - fired < 10000) ring()     // not for other windows, such as SOS
        else if (!alarmOpen && alarmState === 1) { if (asked) gone.restart(); else alarmState = 0 }
    }
    function alarmAt(d, below, rings) { return { source: "DotsAlarm.qml", hour: d.getHours(), minute: d.getMinutes(), below: below, rings: rings } }
    function ring() {
        var now = Date.now()
        asked = false
        alarmWindow = alarmLayer.window
        time_.call("get_app_snooze", ["nemoalarms"], function(s) { if (s > 0) root.snoozeTime = s })
        alarmPage = alarmAt(new Date(now), "ALARM", true)
        alarmState = 1
        light()
    }
    function light() {
        if (ringing) return                 // a call: the phone keeps the light then
        litAt = Date.now()
        if (stays.running) stays.restart()
        if (keys.exists) stay()
        else { shimmer.call("Freeze", [true]); shimmer.call("Freeze", [false]); relight() }     // the 10 s a key gives, and it turns that off
    }
    property double litAt: 0
    Timer { id: stays; interval: 7000; repeat: true; running: root.alarmState === 1 && !root.ringing; onTriggered: root.light() }
    function snooze() {
        if (alarmState !== 1 || ringing || asked || !alarmOpen || alarmLayer.window !== alarmWindow) return
        var w = alarmWindow.window
        if (!w || !w.surface) return
        asked = true
        // The sign at once; the phone's answer takes about 0.7 s, and it counts from then
        alarmPage = rangKind === "countdown" ? alarmAt(new Date(), "OK", false)
                                             : alarmAt(new Date(Date.now() + 700 + snoozeTime * 1000), "SNOOZE", false)
        w.surface.destroySurface()
        refused.restart()
    }
    Timer {                             // still ringing: say so, and take the next press
        id: refused; interval: 2500
        onTriggered: if (root.alarmState === 1 && root.alarmOpen) { root.asked = false; root.alarmPage = root.alarmAt(new Date(), "ALARM", true) }
    }
    Timer { id: gone; interval: 1500; onTriggered: if (root.alarmState === 1) root.alarmState = 0 }
    function snoozed(at) {              // the phone's new time for the one that rang
        if (alarmState !== 1 || !asked || !(at * 1000 > Date.now() + 20000)) return
        alarmPage = alarmAt(new Date(at * 1000), "SNOOZE", false)
        alarmState = 2
        snoozedAt = Date.now()
        if (!lit) light()
        done.restart()
    }
    // Without the helper: the cover went dark by a press, or by a gap in our own light
    function dark() {
        if (alarmState === 2 && shut && Date.now() - snoozedAt < 2000) light()
        if (alarmState !== 1 || !shut) return
        var gap = Date.now() - litAt < 120
        light()
        if (!gap) pressed.restart()
    }
    Timer { id: pressed; interval: 120; onTriggered: if (root.shut) root.snooze() }                // not the lid
    property double snoozedAt: 0
    Timer { id: done; interval: 6000; onTriggered: if (root.alarmState === 2) root.alarmState = 0 }
    DBusInterface {
        id: time_
        bus: DBus.SystemBus
        service: "com.nokia.time"
        path: "/com/nokia/time"
        iface: "com.nokia.time"
        signalsEnabled: true
        function alarm_triggers_changed(map) {
            root.fired = Date.now()
            for (var c in root.waiting) if (map[c] === undefined) { root.rang = c; root.rangKind = root.types[c] || "" }
            root.snoozed(map[root.rang])
            root.wait(map)
        }
        Component.onCompleted: call("get_alarm_triggers", [], function(map) { root.wait(map) })
    }

    property bool greeting: false       // lit by the charger, not by a key: stay on the bolt
    Timer { id: letGo; interval: 1000; onTriggered: { root.greeting = false; if (!root.busy) root.letTen() } }
    DBusInterface {
        id: shimmer
        bus: DBus.SystemBus
        service: "org.sailfishos.shimmer"
        path: "/org/sailfishos/shimmer"
        iface: "org.sailfishos.shimmer"
    }
    DBusInterface {
        bus: DBus.SystemBus
        service: "com.nokia.mce"
        path: "/com/nokia/mce/signal"
        iface: "com.nokia.mce.signal"
        signalsEnabled: true
        function lid_sensor_filtered_state_ind(state) { root.shut = state !== "open" }
        function charger_state_ind(state) { root.mceOn = state === "on"; root.charger() }
    }
    DBusInterface {
        id: mce
        bus: DBus.SystemBus
        service: "com.nokia.mce"
        path: "/com/nokia/mce/request"
        iface: "com.nokia.mce.request"
        function ask() { call("get_charger_state", [], function(state) { root.mceOn = state === "on"; root.charger(); root.chargerKnown = true }) }
        Component.onCompleted: { ask(); call("get_lid_sensor_filtered_state", [], function(state) { root.shut = state !== "open" }) }
    }

    WallClock { id: wallClock; enabled: root.lit; updateFrequency: WallClock.Minute }
    BatteryStatus { id: battery }

    // ---------- what waits, newest first, one entry per app and person ----------

    JollaNotificationListModel {
        id: notificationModel
        filters: [ { "property": "category", "comparator": "!match", "value": "^x-nemo.system-update" } ]
    }
    Instantiator {
        id: notes
        model: notificationModel
        delegate: QtObject {
            readonly property QtObject n: modelData
            readonly property string app: n ? (n.appName || "") : ""
            readonly property string kind: n ? (n.category || "") : ""
            readonly property bool alarm: !!n && n.owner === "jolla-alarm-ui"       // "snoozed", "missed": the alarm has its own page
            readonly property string who: n ? (n.summary || n.previewSummary || "") : ""
            readonly property string body: n ? (n.body || n.previewBody || "") : ""
            readonly property var stamp: n ? n.timestamp : undefined
            readonly property var hints: n && n.hints ? n.hints : ({})
            readonly property string origin: String(hints["x-nemo-origin-package"] || "")       // the Android app
            readonly property string feel: String(hints["x-nemo-feedback"] || "")               // how the phone marks its own SMS and missed calls
            readonly property int rank: n ? n.priority : 100                                   // Android: 25 times the importance
            readonly property bool fixed: !!n && n.userRemovable === false
            readonly property int items: n && n.itemCount ? n.itemCount : 0
            readonly property var acts: n ? n.remoteActions : undefined
            onItemsChanged: refresh.restart()
            onBodyChanged: refresh.restart()
            onActsChanged: refresh.restart()
            onAppChanged: refresh.restart()
            onKindChanged: refresh.restart()
            onWhoChanged: refresh.restart()
            onStampChanged: refresh.restart()
            onRankChanged: refresh.restart()
            onFixedChanged: refresh.restart()
        }
        onObjectAdded: refresh.restart()
        onObjectRemoved: refresh.restart()
    }
    Timer { id: refresh; interval: 50; onTriggered: root.collect() }
    Component.onCompleted: { D.setTwelve(clock.value === "12"); shownFor = show.value; started = true; here(); refresh.restart() }

    // An app that calls, by the form of its notice: 1 = it rings, 2 = being talked, 3 = missed (the phone's own too)
    function calling(o) {
        if (o.kind.indexOf("x-nemo.call.missed") === 0 || o.kind === "missed_call" || (o.origin === "" && /^call/.test(o.feel))) return 3
        if (sms(o)) return 0
        var b = o.body, is = /call/i.test(o.kind)
        if (!is && !known(o)) return 0
        if (!is && wrote(o)) return /^(\d+ )?(missed( [a-z]+)? calls?|propu[s\u0161]ten[^ ]*( [a-z]+)? poziv[a-z]*)$/i.test(b) ? 3 : 0     // what somebody wrote is no call
        if (b.length < 60 && /^(\d+ )?(missed|propu[s\u0161]ten)[^ ]* .*(call|poziv)/i.test(b)) return 3
        if (b.length < 60 && /^(ongoing|connecting|calling|ringing\u2026|poziv u t|poziva|povez)/i.test(b)) return 2
        if ((b.length < 60 && /^(incoming|dolazn|dolaze)[^ ]* .*(call|poziv)$/i.test(b)) || /\b(answer|decline|prihvati|odbij)\b/i.test(buttons(o).join("/"))) return 1
        return !is ? 0 : buttons(o).length === 1 ? 2 : 1            // in any language: only one that is being talked has a single button
    }
    function buttons(o) {
        var a = []
        for (var i = 0; o.acts && i < o.acts.length; i++)
            if (!/^(default|app|dismiss)$/.test(o.acts[i].name || "")) a.push(o.acts[i].displayName || o.acts[i].name || "?")
        return a
    }
    // From a person, not news: by the app's name or by what the app says itself
    function known(o) { return tint(o) !== "#a8a8a8" && !/mail/i.test(o.app) }
    function wrote(o) { return /^(chat|im\.|x-nemo\.messaging)/.test(o.kind) || sms(o) }
    function person(o) { return known(o) || wrote(o) }
    function sms(o) { return o.origin === "" && (/^sms/.test(o.feel) || /^x-nemo\.messaging(?!\.error)/.test(o.kind)) }
    // No news, as for the lights: what Android keeps silent (a muted chat, "Checking for new
    // messages") or shows for as long as an app does something (a VPN, a download)
    function aside(o) { return o.origin !== "" && (o.fixed || o.rank < 75 || /^(service|progress)$/.test(o.kind)) }
    function wanted(o, missed) {
        if (all) return true
        return (" " + apps.value + " ").indexOf(" " + (o.origin || (missed ? "@missed" : sms(o) ? "@sms" : "-")) + " ") >= 0
    }
    // How many came from one person: the apps keep one notice for a chat and only change it, so each
    // change of its words counts as one more, until the notice goes away (read).
    // WhatsApp says a number itself, but of all it has unread: a notice wiped away is not read there,
    // so it would go on from 3 to 4. Counted from the last number said before the notice went; a
    // lower one means that they were read. Kept by a fingerprint of the name, over restarts too.
    // The phone itself starts anew with each notice (missed calls): its number is right as it is.
    ConfigurationValue { id: wiped; key: "/apps/lights-cover/counted"; defaultValue: "" }
    property var last: null
    function sinceWiped(id, said, t) {
        if (!last) { try { last = JSON.parse(wiped.value) } catch (e) { last = {} } for (var i in last) if (!last[i].length) last[i] = [last[i], 0] }
        var k = Qt.md5(id), was = last[k], before = was ? was[0] : 0        // [number said, counted from]
        if (t.base === undefined) t.base = !was || said < before ? 0 : said > before ? before : was[1]
        if (said <= t.base) t.base = 0
        if (!was || before !== said || was[1] !== t.base) {
            delete last[k]
            last[k] = [said, t.base]
            var all = Object.keys(last)
            if (all.length > 60) delete last[all[0]]
            wiped.value = JSON.stringify(last)
        }
        return said - t.base
    }
    property var tally: ({})
    function count(list) {                  // the notices of one person in one app
        var id = list[0].id, t = tally[id], fresh = 0, said = 0, last = 0, words = "\u0001"
        for (var i = 0; i < list.length; i++) {
            said = Math.max(said, list[i].said)
            if (t && list[i].when >= t.when && t.words.indexOf("\u0001" + list[i].words + "\u0001") < 0) fresh++
            last = Math.max(last, list[i].when)
            words += list[i].words + "\u0001"
        }
        if (!t) t = tally[id] = { count: list.length }
        else t.count = Math.max(1, t.count + fresh - Math.max(0, t.notices + (list.length > t.notices ? fresh : 0) - list.length))
        t.count = said > 0 && list.length === 1 ? (list[0].own ? said : sinceWiped(id, said, t)) : Math.max(t.count, said, list.length)
        t.when = last; t.words = words; t.notices = list.length; t.gone = 0
        return t.count
    }
    function forget(here) {
        var now = Date.now(), more = false
        for (var k in tally) {
            if (here[k]) continue
            if (!tally[k].gone) tally[k].gone = now
            if (tally[k].base !== undefined || now - tally[k].gone > 3000) delete tally[k]; else more = true       // some apps take the notice away and bring it back
        }
        if (more) sweep.restart()
    }
    Timer { id: sweep; interval: 3500; onTriggered: root.collect() }

    function collect() {
        var groups = [], at = {}, rings = null
        for (var i = 0; i < notes.count; i++) {
            var o = notes.objectAt(i)
            if (!o || o.alarm || o.kind === "x-jolla.voicecall.callrecordings" || (o.who === "" && o.body === "")) continue     // not "Call recorded": that is no news
            var call = calling(o), missed = call === 3
            var many = missed ? null : o.who.match(/\s*\((\d+) [^)]*\)/)      // "Group (3 messages): person"
            var who = (many ? o.who.replace(many[0], "") : o.who) || o.app
            var id = [missed ? "missed" : call ? "call" : "", o.app, who].join("\u0001")
            if (call === 1 && callDone !== id) rings = { who: who, app: o.app, id: id }
            if (call === 1 || call === 2 || (!missed && aside(o)) || !wanted(o, missed)) continue       // no news, or from an app that is not to show
            var one = { id: id, source: missed ? "DotsMissed.qml" : "DotsMessage.qml", who: who, app: o.app, sms: sms(o),
                        person: missed || person(o), tint: tint(o), own: o.origin === "",
                        when: o.stamp ? new Date(o.stamp).getTime() : 0, words: o.body, said: many ? Number(many[1]) : o.items, n: o.n }
            if (at[id]) at[id].push(one); else at[id] = [one]
        }
        for (var g in at) {
            at[g].sort(function(a, b) { return b.when - a.when })
            at[g][0].count = count(at[g])
            at[g][0].all = at[g]
            groups.push(at[g][0])
        }
        if (nameless) { groups = byApp(groups); for (g = 0; g < groups.length; g++) at[groups[g].id] = groups[g].all }
        groups.sort(function(a, b) { return b.when - a.when })
        var newer = groups.length > 0 && (news.length === 0 || groups[0].when > news[0].when)
        news = groups
        forget(at)
        if (newer) drop(); else check(at)
        if (!rings) callDone = ""
        if (JSON.stringify(rings) !== JSON.stringify(appCall)) appCall = rings
        if (newer) { first = 0; index = music ? 1 : 0; greet() }       // something new came: show it first
    }
    // Without names: one entry for all that came in an app, and how many
    function byApp(list) {
        var by = {}, out = []
        for (var i = 0; i < list.length; i++) {
            var p = list[i], k = ["app", p.source, p.app].join("\u0001"), a = by[k]
            if (!a) {
                a = by[k] = { id: k, source: p.source, app: p.app, sms: p.sms, person: p.person, tint: p.tint, when: 0, count: 0, all: [] }
                out.push(a)
            }
            a.when = Math.max(a.when, p.when)
            a.count += p.count
            a.all = a.all.concat(p.all)
        }
        for (i = 0; i < out.length; i++) {
            a = out[i]
            a.all.sort(function(x, y) { return y.when - x.when })
            a.who = a.source === "DotsMissed.qml" ? "Missed call" : D.sign(a.app) || a.sms ? "New message" : ""
            a.who = a.who ? a.who + (a.count > 1 ? "s" : "") : a.app          // no sign for the app: its name
        }
        return out
    }
    function tint(o) {
        var a = o.app.toLowerCase()
        if (sms(o)) return "#3b82f6"
        if (a.indexOf("whatsapp") >= 0) return "#22c55e"
        if (a.indexOf("signal") >= 0) return "#3a76f0"
        if (a.indexOf("viber") >= 0) return "#7c3aed"
        if (a.indexOf("telegram") >= 0) return "#0ea5e9"
        if (a.indexOf("message") >= 0 || a.indexOf("sms") >= 0 || a.indexOf("poruk") >= 0) return "#3b82f6"
        if (a.indexOf("mail") >= 0) return "#eab308"
        return "#a8a8a8"
    }

    // ---------- signal ----------

    // Without a piece of the phone that it needs there are no signs, and the clock stands alone.
    Loader { id: network; active: signs.value !== "hidden"; source: "Network.qml" }
    ConfigurationValue { id: signs; key: "/apps/lights-cover/signal"; defaultValue: "" }        // shown, unless hidden in the app
    Binding { target: network.item; property: "lit"; value: root.lit && root.page.source === "Dots.qml" }

    // ---------- weather ----------

    // From open-meteo.com, free and without an account; it is told the place below and nothing else.
    // Without a place nothing is asked.
    // Asked only when the cover is lit and the last answer is an hour old, so it never wakes the phone,
    // and as the cities are chosen in the app, so that it is there when the phone is closed.
    // One question for all of them. An answer covers three days: without a network the page still shows the right hour.
    ConfigurationValue { id: place; key: "/apps/lights-cover/place"; defaultValue: "" }  // Name|latitude|longitude: the first one, or empty: no weather
    ConfigurationValue { id: others; key: "/apps/lights-cover/places"; defaultValue: "" }  // all of them, with ; between
    ConfigurationValue { id: forecast; key: "/apps/lights-cover/forecast"; defaultValue: ""; onValueChanged: root.look() }
    readonly property var places: {
        var l = place.value ? [place.value] : [], all = String(others.value || "").split(";")
        for (var i = 0; l.length && i < all.length; i++) if (all[i] !== "" && l.indexOf(all[i]) < 0) l.push(all[i])
        return l
    }
    onPlacesChanged: chosen()
    // Degrees as set for the phone's own weather, else as usual in the country of the city added first (the app adds |F there)
    ConfigurationValue { id: degrees; key: "/sailfish/weather/temperature_unit"; defaultValue: "" }
    readonly property string unit: degrees.value === "fahrenheit" || (degrees.value !== "celsius" && /\|F$/.test(String(others.value || "").split(";")[0] || place.value)) ? "fahrenheit" : "celsius"
    onUnitChanged: chosen()
    property var weather: []
    property var request: null
    property int tries: 0
    onTimeChanged: look()
    function told() { try { var f = JSON.parse(forecast.value); if (f.at && f.unit === unit) return f } catch (e) { } return null }   // null: nothing asked yet
    function look() {
        var f = told(), l = []
        for (var i = 0; f && i < places.length; i++) {
            var c = f.at[places[i]]
            if (!c) continue
            var now = Date.now() / 1000, h = Math.floor((now - c.start) / 3600), d = 0
            while (d + 1 < c.days.length && c.days[d + 1] <= now) d++
            if (h >= 0 && h < c.temp.length)
                l.push({ place: places[i], city: places[i].split("|")[0], now: Math.round(c.temp[h]), code: c.code[h], day: c.light[h] === 1,
                         high: Math.round(c.high[d]), low: Math.round(c.low[d]) })
        }
        if (JSON.stringify(l) !== JSON.stringify(weather)) weather = l
        toWeather()
    }
    function chosen() { look(); if (started && (lit || !shut)) { tries = 0; asking_.restart() } }
    Timer { id: asking_; interval: 50; onTriggered: root.ask() }        // both values have come by then
    function ask() {
        if (!places.length || request || tries > 2) return
        var f = told(), age = f ? Date.now() / 1000 - f.asked : Infinity
        for (var i = 0; i < places.length; i++) if (!f || !f.at[places[i]]) age = Infinity
        if (age >= 0 && age < 3600) return
        tries++
        var x = new XMLHttpRequest(), from = places, inUnit = unit
        request = x
        late.restart()
        x.onreadystatechange = function() {
            if (x.readyState !== XMLHttpRequest.DONE || root.request !== x) return
            root.request = null
            late.stop()
            try {
                var all = JSON.parse(x.responseText), at = {}
                if (all.length === undefined) all = [all]                   // one city: no list
                for (var i = 0; i < from.length; i++) {
                    var a = all[i]
                    at[from[i]] = { start: a.hourly.time[0], temp: a.hourly.temperature_2m, code: a.hourly.weather_code, light: a.hourly.is_day,
                                    days: a.daily.time, high: a.daily.temperature_2m_max, low: a.daily.temperature_2m_min }
                }
                forecast.value = JSON.stringify({ unit: inUnit, asked: Math.floor(Date.now() / 1000), at: at })
            } catch (e) { again.restart(); return }     // Wi-Fi may need a moment after sleep
            if (from !== root.places) root.ask()        // another city was added meanwhile
        }
        function each(n) { return from.map(function(p) { return p.split("|")[n] }).join(",") }
        x.open("GET", "https://api.open-meteo.com/v1/forecast?latitude=" + each(1) + "&longitude=" + each(2)
               + "&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timeformat=unixtime&timezone=auto&forecast_days=3&temperature_unit=" + inUnit)
        x.send()
    }
    Timer { id: late; interval: 8000; onTriggered: { var x = root.request; root.request = null; if (x) x.abort(); again.restart() } }
    Timer { id: again; interval: 3000; onTriggered: if (root.lit || !root.shut) root.ask() }

    // While the weather is being chosen in the app there is a number here, a new one each time. Closing the
    // phone then shows the city chosen, once; after that the cover starts with the clock again.
    ConfigurationValue { id: show; key: "/apps/lights-cover/show"; defaultValue: ""; onValueChanged: { if (Date.now() - shutAt < 4000) root.closed(); root.chosen() } }
    property string shownFor: "-"       // the number it was done for; "-": the page was not there yet
    property double shutAt: 0
    property double first: 0            // since when it waits: for the light, or for the first answer
    function closed() {
        if (show.value === "" || show.value === shownFor) return
        shownFor = show.value
        first = Date.now()
        toWeather()
    }
    function toWeather() {
        if (!first || !shut || !lit || greeting) return
        if (Date.now() - first > 12000) { first = 0; return }
        for (var i = 0; i < pages.length; i++) if (pages[i].id === "weather " + place.value) index = i
    }

    // ---------- the page ----------

    // The cover service keeps the last picture it got and shows it at the next lighting, until the
    // page's own comes: about half a second, longer when the phone has just been shut. So as the
    // phone opens the page asks to go on for a moment and leaves a black picture there.
    property bool sure: false           // lit for two seconds: show the page, whatever the lid says
    onShutChanged: {
        shutAt = shut ? Date.now() : 0
        if (shut) closed(); else first = 0
        if (shut) { if (wipe.running) { wipe.stop(); shimmer.call("KeepLit", [false]) } if (over && lit) letTen(); return }
        sure = false
        shimmer.call("KeepLit", [true])
        wipe.restart()
    }
    Timer { id: wipe; interval: 1500; onTriggered: if (!root.busy) shimmer.call("KeepLit", [false]) }
    Timer { interval: 2000; running: root.lit && !root.shut; onTriggered: root.sure = true }
    // And as the ten seconds end. The service turns the light off up to a second later, and black
    // with the light still behind it looks grey: so the page turns the light off itself, and the
    // black picture follows in the dark. If the cover is wanted after that (a key, a call, something
    // new, or something else keeps it lit), light and page come back.
    property bool over: false
    property double tenSince: 0
    function letTen() { shimmer.call("KeepLit", [false]); relight(); tenSince = Date.now(); ending.restart() }
    function relight() { over = false; if (lit && shut && Date.now() - litSince > 1000) shimmer.call("SetPower", [true]) }     // does nothing to a light that is on
    Timer {
        id: ending; interval: 10000
        onTriggered: {
            if (!root.lit || root.busy || root.greeting || root.alarmState > 0) return
            if (root.shut && Date.now() - root.tenSince < 10500) shimmer.call("SetPower", [false])     // too late: that may be the next light already
            root.over = true
        }
    }
    Timer { interval: 3000; running: root.over && root.lit; onTriggered: root.relight() }
    Rectangle { z: 2; anchors.fill: parent; color: "#000000"; visible: (!root.shut && !root.sure) || (root.over && !root.busy && root.alarmState === 0) }

    // Shut and off the charger the phone falls asleep within a second, lit cover or not: the picture
    // stands still, a question counts down no more, and nobody turns the cover off. So it is kept
    // awake while the cover is lit, for two minutes at most after the last press or news.
    property bool enough: false
    KeepAlive { enabled: root.lit && root.shut && !root.enough }
    Timer { id: awake; interval: 120000; running: root.lit; onRunningChanged: root.enough = false; onTriggered: root.enough = true }

    property Item shown: null
    Timer {                     // the panel's own pace, for the pages that move
        interval: 67; repeat: true
        running: root.lit && !!root.shown && !!root.shown.moving
        onTriggered: root.t = (Date.now() - root.since) / 1000
    }
    // The phone's cover service turns the cover off after a second without a new picture,
    // so a still page keeps sending one: this dot changes by less than the panel can show.
    Rectangle {
        id: beat
        z: 1; width: 1; height: 1
        color: "#000000"
        Timer {
            interval: 250; repeat: true
            running: root.lit
            onTriggered: beat.color = Qt.colorEqual(beat.color, "#000000") ? "#010101" : "#000000"
        }
    }
    // Every kind of page is always there, so that one takes another's place within one picture.
    // While the question slides the steps are those of the board, so that its dots stay in line.
    readonly property int shift: Math.round(slide / 4) * 4
    Item {
        id: stage
        width: 128; height: 160
        x: root.shift <= 128 ? -root.shift : 256 - root.shift
        Repeater {
            model: ["Dots", "DotsCharge", "DotsMusic", "DotsWeather", "DotsMessage", "DotsMissed", "DotsBattery", "DotsCall", "DotsAlarm"]
            Loader {
                id: view
                readonly property bool on: root.page.source === source_
                readonly property string source_: modelData + ".qml"
                anchors.fill: parent
                visible: on
                source: source_
                function fill() {
                    var p = root.page
                    if (!item || p.source !== source_) return
                    root.shown = item
                    if (item.below !== undefined) {
                        item.hour = p.hour; item.minute = p.minute; item.below = p.below; item.ringing = !!p.rings
                    } else if (item.weather !== undefined) {
                        item.weather = p.weather
                    } else if (item.count !== undefined) {
                        item.who = p.who || ""
                        item.number = p.number || ""
                        item.tint = p.tint || "#ffffff"
                        item.app = p.sms ? "" : p.app || ""             // its bubble says it
                        item.count = p.count || 1
                    }
                }
                onLoaded: fill()
                Connections { target: root; onPageChanged: view.fill() }
                Binding { target: view.item; property: "time"; value: root.time }
                Binding { target: view.item; property: "level"; value: root.level }
                Binding { target: view.item; property: "lit"; value: root.lit && view.on }
                Binding { target: view.item; property: "signs"; value: network.item ? network.item.signs : null; when: modelData === "Dots" }
                Binding { target: view.item; property: "song"; value: root.song; when: modelData === "DotsMusic" }
                Binding { target: view.item; property: "artist"; value: root.artist; when: modelData === "DotsMusic" }
                Binding { target: view.item; property: "skip"; value: root.skip; when: modelData === "DotsMusic" }
                Binding { target: view.item; property: "t"; value: view.on ? root.t : 0 }
                Binding { target: view.item; property: "theme"; value: root.themeGen }
            }
        }
    }
    Loader {
        id: question
        width: 128; height: 160
        x: 128 - root.shift
        visible: root.shift > 0
        source: "DotsClear.qml"
        Binding { target: question.item; property: "theme"; value: root.themeGen }
        Binding { target: question.item; property: "kind"; value: root.clearing && root.clearing.source === "DotsMissed.qml" ? "missed" : "message"; when: !!root.clearing }
        Binding { target: question.item; property: "who"; value: root.clearing ? root.clearing.who : ""; when: !!root.clearing }
        Binding { target: question.item; property: "app"; value: root.clearing && !root.clearing.sms ? root.clearing.app : ""; when: !!root.clearing }
        Binding { target: question.item; property: "done"; value: root.cleared }
        Binding { target: question.item; property: "rest"; value: root.rest }
    }
}
