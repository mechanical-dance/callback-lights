import QtQuick 2.6
import "Draw.js" as D

// Charging: a lightning bolt of dots fills from the bottom, light runs up through it.
Item {
    id: s
    property date time
    property int level
    property bool lit
    property real t
    readonly property bool full: level >= 100
    readonly property bool moving: !full
    property int theme: 0
    onThemeChanged: { board.requestPaint(); bolt.requestPaint() }
    onTimeChanged: board.requestPaint()
    onLevelChanged: { board.requestPaint(); bolt.requestPaint() }
    onTChanged: bolt.requestPaint()

    Canvas {
        id: board
        anchors.fill: parent
        onPaint: {
            var ctx = getContext("2d")
            D.board(ctx)
            if (s.full) D.dots(ctx, D.BIG, "loo", 17, 8, D.WHITE)
            else if (s.level >= 0) D.dotsMid(ctx, D.BIG, String(s.level), 8, D.WHITE, 23.5)
            if (s.level >= 0) D.dotsMid(ctx, D.SMALL, "%", 22, D.WHITE, 23.5)
            D.dotsMid(ctx, D.SMALL, D.clock(s.time), 32, D.WHITE)
        }
    }
    Canvas {
        id: bolt
        anchors.fill: parent
        onPaint: {
            var ctx = getContext("2d"), rows = D.BOLT.length, on = Math.round(s.level / 100 * rows)
            var head = (s.t % 1.8) / 1.8 * (on + 8) - 4
            ctx.clearRect(0, 0, 128, 160)
            for (var r = 0; r < rows; r++) {
                var up = rows - 1 - r
                ctx.fillStyle = up < on ? (s.full ? D.YELLOW : D.glow(D.hexToRgb(D.YELLOW), 0.85 * Math.exp(-(up - head) * (up - head) / 5)))
                              : up === on && s.t % 1.2 < 0.6 ? D.YELLOW : "#3a3a3a"
                for (var c = 0; c < D.BOLT[r].length; c++)
                    if (D.BOLT[r].charAt(c) === "#") D.dot(ctx, c + 1, r + 2)
            }
        }
    }
}
