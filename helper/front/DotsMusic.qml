import QtQuick 2.6
import "Draw.js" as D

// What plays: time, the three signs of a player, the song, who plays it. The arrow of the key just
// pressed lights up. A name too long for the page moves up a line every two seconds.
Item {
    id: s
    property date time
    property int level
    property bool lit
    property real t
    property string song
    property string artist
    property int skip: 0            // 1 next, -1 previous: shown for a moment after the key
    readonly property var lines: D.musicLines(song, artist)
    readonly property int more: Math.max(0, lines.song.length - lines.room)
    readonly property bool moving: more > 0
    readonly property int from: more ? Math.floor(t / 2) % (more + 1) : 0

    property int theme: 0
    onThemeChanged: board.requestPaint()
    onTimeChanged: board.requestPaint()
    onSkipChanged: board.requestPaint()
    onLinesChanged: board.requestPaint()
    onFromChanged: board.requestPaint()

    Canvas {
        id: board
        anchors.fill: parent
        onPaint: D.music(getContext("2d"), s.time, s.lines, s.from, s.skip)
    }
}
