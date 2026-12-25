import QtQuick 2.6
import "Draw.js" as D

// The next alarm, or the one that rings: then white arcs go on and off a second each.
Item {
    id: s
    property date time
    property bool lit
    property int level
    property real t
    property int hour
    property int minute
    property string below
    property bool ringing
    property bool blink: true
    property int theme: 0
    onThemeChanged: board.requestPaint()
    onHourChanged: board.requestPaint()
    onMinuteChanged: board.requestPaint()
    onBelowChanged: board.requestPaint()
    onRingingChanged: board.requestPaint()
    onBlinkChanged: board.requestPaint()
    Timer {
        interval: 1000; repeat: true
        running: s.lit && s.ringing
        onTriggered: s.blink = !s.blink
        onRunningChanged: s.blink = true
    }
    Canvas {
        id: board
        anchors.fill: parent
        onPaint: D.alarm(getContext("2d"), s.hour, s.minute, s.below, s.ringing && s.blink)
    }
}
