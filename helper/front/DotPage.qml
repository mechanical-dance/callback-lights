import QtQuick 2.6
import "Draw.js" as D

// The clock's board with news on it: time on top, a picture (and how many), who below.
// Names are in small letters over several lines; one too long even so moves up a line every two
// seconds. Only a caller whose name fits gets the big letters.
Item {
    id: s
    property string kind            // message, missed, call, battery
    property date time
    property bool lit
    property int level
    property real t
    property string who
    property string app
    property string tint: D.WHITE
    property string number
    property int count: 1

    readonly property string line: kind === "battery" ? level + "%" : D.readable(who) || D.plain(number) || (kind === "message" ? "NEW" : app || "HIDDEN")
    readonly property var letters: D.word(D.latin(line))
    readonly property bool small: kind === "message" || kind === "missed" || (kind === "call" && (letters.width > 30 || app !== ""))
    readonly property var lines: D.newsLines(kind, line, app)
    readonly property int more: small ? Math.max(0, lines.who.length - lines.room) : 0
    readonly property bool moving: more > 0
    readonly property int from: moving ? Math.floor(t / 2) % (more + 1) : 0
    property bool blink: true
    property int theme: 0

    onThemeChanged: board.requestPaint()
    onTimeChanged: board.requestPaint()
    onLevelChanged: board.requestPaint()
    onCountChanged: board.requestPaint()
    onTintChanged: board.requestPaint()
    onAppChanged: board.requestPaint()
    onBlinkChanged: board.requestPaint()
    onLinesChanged: board.requestPaint()
    onFromChanged: board.requestPaint()

    Timer {
        interval: 1000; repeat: true
        running: s.lit && s.kind === "call"
        onTriggered: s.blink = !s.blink
        onRunningChanged: s.blink = true
    }
    Canvas {
        id: board
        anchors.fill: parent
        onPaint: {
            var ctx = getContext("2d"), many = s.count > 1 && s.kind !== "call" && s.kind !== "battery" ? String(Math.min(99, s.count)) : ""
            if (s.small) { D.news(ctx, s.kind, s.time, s.lines, s.from, many, s.tint, s.blink, s.app); return }
            D.board(ctx)
            D.dotsMid(ctx, D.SMALL, D.clock(s.time), 5, D.WHITE)
            if (s.kind === "battery") {
                D.picture(ctx, D.CELL, 5, 15, D.LOW)
                ctx.fillStyle = D.LOW
                for (var c = 0; c < Math.max(1, Math.round(s.level / 100 * 12)); c++)
                    for (var r = 0; r < 4; r++) D.dot(ctx, 8 + c, 18 + r)
            } else {
                D.picture(ctx, D.HANDSET, 9, 14, D.GREEN)
                if (s.blink) D.picture(ctx, D.WAVES, 9, 14, D.WHITE)
            }
            ctx.fillStyle = s.kind === "battery" ? D.LOW : D.WHITE
            var l = s.letters, left = Math.floor((30 - l.width) / 2)
            for (var i = 0; i < l.cells.length; i++) D.dot(ctx, l.cells[i][0] + left, 31 + l.cells[i][1])
        }
    }
}
