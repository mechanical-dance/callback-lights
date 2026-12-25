import QtQuick 2.6
import "Draw.js" as D

// A board of light dots: signal, date, time, battery.
Item {
    id: s
    property date time
    property int level
    property bool lit
    property real t
    property var signs: null        // from Network.qml
    property bool colon: true
    property int theme: 0           // bumped whenever the front screen's theme changes, to repaint with it
    onThemeChanged: board.requestPaint()
    onSignsChanged: board.requestPaint()
    onTimeChanged: board.requestPaint()
    onLevelChanged: board.requestPaint()
    onColonChanged: board.requestPaint()

    Timer {
        interval: 1000; repeat: true
        running: s.lit
        onTriggered: s.colon = !s.colon
        onRunningChanged: s.colon = true
    }
    Canvas {
        id: board
        anchors.fill: parent
        onPaint: D.face(getContext("2d"), s.time, s.level, s.colon, s.signs)
    }
}
