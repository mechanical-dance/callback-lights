.pragma library

// Shared drawing for the front screen. Everything sits on whole pixels of the 128 x 160 panel.

// ---------- theme: every coloured element on the board follows one of these ----------
// Classic is today's fixed colours; Ambience takes shades of the phone's own ambience colour
// (monochrome: the same hue throughout, only how light each role is differs); the rest are bold,
// fixed Y2K-ish looks. "white" is the colour of the text: in the themes it is a light, strongly
// saturated shade of the theme's own, as the panel washes pale colours out. Classic and Nu-Metal keep theirs.
var THEMES = {
    classic:    { white: "#ffffff", grey: "#a8a8a8", low: "#ff5040", warm: "#ffd8a0", blue: "#5ab9ff", coral: "#ff7a5c", yellow: "#f5c000", green: "#18c418", amber: "#ff9a3c" },
    icecream:   { white: "#fff8f0", grey: "#d8c6e0", low: "#ff6f91", warm: "#ffe0b2", blue: "#a7d8ff", coral: "#ffb7a0", yellow: "#ffe68a", green: "#9be8c4", amber: "#ffcc80", date: "#ffb7a0", pct: "#9be8c4", head: "#ffe68a", name: "#ffcc80" },
    strawberry: { white: "#fff0f4", grey: "#e3b8c8", low: "#ff2d6e", warm: "#ffd9e3", blue: "#ffaec9", coral: "#ff85a2", yellow: "#fff2b8", green: "#8fd4a0", amber: "#f4a261", date: "#ff85a2", pct: "#f4a261", head: "#e3b8c8", name: "#fff2b8" },
    // no red in the sea: low (warnings) is a 50/50 mix of Classic's low and this theme's own blue
    aquamarine: { white: "#eafffa", grey: "#8fd9cf", low: "#919282", warm: "#c8fff0", blue: "#22d3c4", coral: "#4dd0c7", yellow: "#b2fff0", green: "#1fcf9e", amber: "#5fe0c0", date: "#b2fff0", pct: "#1fcf9e", head: "#8fd9cf", name: "#4dd0c7" },
    bubblegum:  { white: "#fff0ff", grey: "#d9a8e0", low: "#ff2e9b", warm: "#ffd6f5", blue: "#c084fc", coral: "#ff6ec7", yellow: "#ffe066", green: "#a1f0c4", amber: "#ff8fd0", date: "#ff6ec7", pct: "#ffe066", head: "#d9a8e0", name: "#a1f0c4" },
    tangerine:  { white: "#fff6e8", grey: "#ffcc99", low: "#ff3b1f", warm: "#ffe0b3", blue: "#ff914d", coral: "#ff7a3d", yellow: "#ffcf3f", green: "#d9f23d", amber: "#ff8c3d", date: "#ffcf3f", pct: "#d9f23d", head: "#ffcc99", name: "#ffe0b3" },
    // Edgier, bolder looks: a skate deck and a nu-metal poster.
    skater:     { white: "#f2ede1", grey: "#8a8a82", low: "#d7263d", warm: "#c2b280", blue: "#e4572e", coral: "#ff6b35", yellow: "#ffb400", green: "#6b8f71", amber: "#c08552", date: "#c2b280", pct: "#ffb400", head: "#6b8f71", name: "#c2b280" },
    numetal:    { white: "#e6e6e6", grey: "#9a9a9a", low: "#b00020", warm: "#8a8f98", blue: "#c81e3a", coral: "#ff4500", yellow: "#ffcc00", green: "#5a5f52", amber: "#a64b2a" }
}
// Hex (#rrggbb, or longer: only the last 6 digits count, so a Qt colour's toString() works too)
function hexToRgb(hex) { var h = hex.replace("#", ""); if (h.length > 6) h = h.slice(-6); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255] }
function rgbToHex(rgb) { return "#" + rgb.map(function(v) { var s = Math.max(0, Math.min(255, Math.round(v))).toString(16); return s.length < 2 ? "0" + s : s }).join("") }
function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255
    var max = Math.max(r, g, b), min = Math.min(r, g, b), h = 0, s = 0, l = (max + min) / 2
    if (max !== min) {
        var d = max - min
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
        if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
        else if (max === g) h = (b - r) / d + 2
        else h = (r - g) / d + 4
        h /= 6
    }
    return [h, s, l]
}
function hue2rgb(p, q, t) {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
}
function hslToRgb(h, s, l) {
    if (s === 0) return [l * 255, l * 255, l * 255]
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q
    return [hue2rgb(p, q, h + 1 / 3) * 255, hue2rgb(p, q, h) * 255, hue2rgb(p, q, h - 1 / 3) * 255]
}
function shade(h, s, l) { return rgbToHex(hslToRgb(h, s, l)) }
// A straight 50/50 mix of two colours' own RGB channels
function mix(a, b) {
    var ra = hexToRgb(a), rb = hexToRgb(b)
    return rgbToHex([(ra[0] + rb[0]) / 2, (ra[1] + rb[1]) / 2, (ra[2] + rb[2]) / 2])
}
// Every role the same hue as the phone's ambience colour, each at a lightness of its own, so that
// it reads against the board's black whatever the ambience's own lightness is
function monochrome(hex) {
    var hsl = rgbToHsl.apply(null, hexToRgb(hex)), h = hsl[0], s = Math.max(0.15, Math.min(hsl[1], 0.85))
    return {
        white: shade(h, Math.max(s, 0.9), 0.8), warm: shade(h, Math.max(s, 0.8), 0.75), yellow: shade(h, s * 0.7, 0.8),
        blue: shade(h, Math.max(s, 0.85), 0.64), green: shade(h, s, 0.6), amber: shade(h, Math.max(s, 0.5), 0.58),
        coral: shade(h, s, 0.55), date: shade(h, s, 0.68), pct: shade(h, s * 0.7, 0.8), head: shade(h, s * 0.35, 0.7), name: shade(h, s * 0.6, 0.85), grey: shade(h, Math.max(s, 0.7), 0.68), low: shade(h, Math.max(s, 0.6), 0.5)
    }
}
var DATE, PCT, HEAD, NAME, WHITE, GREY, LOW, WARM, BLUE, CORAL, YELLOW, GREEN, AMBER, INK
function applyPalette(p) {
    DATE = p.date || p.white; PCT = p.pct || p.white; HEAD = p.head || p.white; NAME = p.name || p.white
    WHITE = p.white; GREY = p.grey; LOW = p.low; WARM = p.warm; BLUE = p.blue; CORAL = p.coral; YELLOW = p.yellow; GREEN = p.green; AMBER = p.amber
    INK = { "Y": YELLOW, "W": WHITE, "G": GREY, "B": BLUE, "M": WARM, "A": AMBER }
}
var THEME = "classic"
applyPalette(THEMES.classic)
// name: one of THEMES, or "ambience"; accent: the phone's own ambience colour, only used then
function vivid(p) {
    var o = {}
    for (var k in p) { var c = rgbToHsl.apply(null, hexToRgb(p[k])); o[k] = c[1] < 0.15 || k === "low" ? p[k] : shade(c[0], 1, p === THEMES.tangerine ? Math.min(0.8, Math.max(c[2] + 0.08, 0.66)) : Math.min(c[2], 0.74)) }
    return o
}
// mostly the theme's main colour, kept saturated so that opposite colours don't turn muddy
function blend(hex) {
    var c = rgbToHsl.apply(null, hexToRgb(mix(mix(hex, BLUE), BLUE)))   // a quarter its own, three quarters the theme's
    return shade(c[0], THEME === "skater" ? c[1] : Math.max(c[1], 0.75), c[2])
}
function setTheme(name, accent) {
    THEME = name
    var p = name === "ambience" ? monochrome(accent || THEMES.classic.blue) : THEMES[name] || THEMES.classic
    applyPalette(name === "classic" || name === "numetal" || name === "skater" || !THEMES[name] && name !== "ambience" ? p : vivid(p))
    // the bolt, the alarm, the sun and the lit music key: their own yellow or orange blended with the theme's
    // main colour, as the icons are, so they lean to the theme without repeating it
    if (name === "skater" || (name !== "classic" && name !== "numetal" && (THEMES[name] || name === "ambience"))) if (name !== "ambience") { YELLOW = INK.Y = blend(THEMES.classic.yellow); AMBER = INK.A = blend(THEMES.classic.amber) }
}
// The current palette, read fresh (unlike destructuring the exports once, which only sees classic)
function colors() { return { DATE: DATE, PCT: PCT, HEAD: HEAD, NAME: NAME, WHITE: WHITE, GREY: GREY, LOW: LOW, WARM: WARM, BLUE: BLUE, CORAL: CORAL, YELLOW: YELLOW, GREEN: GREEN, AMBER: AMBER } }
// A message's own app, WhatsApp green and the rest: in Classic exactly as it always was, so an app is
// known at a glance. Elsewhere it is a straight 50/50 mix of the app's own colour and the theme's
// main colour (BLUE). Nu-Metal keeps the app's hue; Ambience is one colour.
function brand(hex) {
    if (THEME === "classic" || !hex) return hex
    if (THEME === "numetal") {
        var hsl = rgbToHsl.apply(null, hexToRgb(hex)), g = rgbToHsl.apply(null, hexToRgb(GREEN))
        return shade(hsl[0], g[1], g[2])
    }
    if (THEME === "ambience") return BLUE
    return mix(hex, BLUE)
}
// A call's handset: green or red as far as the theme allows, and the cross says it was missed
function handset(kind) {
    if (THEME === "classic" || THEME === "numetal") return kind === "call" ? GREEN : LOW
    return brand(kind === "call" ? THEMES.classic.green : THEMES.classic.low)
}
var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

function two(n) { return (n < 10 ? "0" : "") + n }
function plain(number) { return number.replace(/[\s()\/-]/g, "") }
// A number in place of a name: on two lines, the last seven digits below
function twoLines(number) { var n = plain(number); return n.length > 9 ? n.slice(0, -7) + " " + n.slice(-7) : n }
// The phone's own setting: 24 hours, or 12, then without AM and PM, there is no room for them
var twelve = false
function setTwelve(on) { twelve = on }
function hour(h) { return twelve ? String(h % 12 || 12) : two(h) }
function clock(d) { return hour(d.getHours()) + ":" + two(d.getMinutes()) }

// ---------- dot board: 30 x 40 cells, a 3 px dot every 4 px ----------
var BIG = {
    "0": [".####.","######","##..##","##..##","##..##","##..##","##..##","##..##","##..##","##..##","######",".####."],
    "1": ["..##..",".###..","####..","..##..","..##..","..##..","..##..","..##..","..##..","..##..","######","######"],
    "2": [".####.","######","##..##","....##","....##","...###","..###.",".###..","###...","##....","######","######"],
    "3": [".####.","######","##..##","....##","....##","..###.","..###.","....##","....##","##..##","######",".####."],
    "4": ["....##","...###","..####",".##.##","##..##","##..##","######","######","....##","....##","....##","....##"],
    "5": ["######","######","##....","##....","#####.","######","....##","....##","....##","##..##","######",".####."],
    "6": [".####.","######","##..##","##....","##....","#####.","######","##..##","##..##","##..##","######",".####."],
    "7": ["######","######","....##","....##","...##.","...##.","..##..","..##..","..##..",".##...",".##...",".##..."],
    "8": [".####.","######","##..##","##..##","##..##",".####.",".####.","##..##","##..##","##..##","######",".####."],
    "9": [".####.","######","##..##","##..##","##..##","######",".#####","....##","....##","##..##","######",".####."],
    "l": ["##","##","##","##","##","##","##","##","##","##","##","##"],
    "o": [".##.","####","#..#","#..#","#..#","#..#","#..#","#..#","#..#","#..#","####",".##."]
}
var SMALL = {
    "0": [".##.","#..#","#..#","#..#",".##."],
    "1": [".#.","##.",".#.",".#.","###"],
    "2": ["###.","...#",".##.","#...","####"],
    "3": ["###.","...#",".##.","...#","###."],
    "4": ["#..#","#..#","####","...#","...#"],
    "5": ["####","#...","###.","...#","###."],
    "6": [".##.","#...","###.","#..#",".##."],
    "7": ["####","...#","..#.",".#..",".#.."],
    "8": [".##.","#..#",".##.","#..#",".##."],
    "9": [".##.","#..#",".###","...#",".##."],
    "A": [".##.","#..#","####","#..#","#..#"],
    "D": ["###.","#..#","#..#","#..#","###."],
    "E": ["####","#...","###.","#...","####"],
    "F": ["####","#...","###.","#...","#..."],
    "H": ["#..#","#..#","####","#..#","#..#"],
    "I": ["###",".#.",".#.",".#.","###"],
    "L": ["#...","#...","#...","#...","####"],
    "M": ["#...#","##.##","#.#.#","#...#","#...#"],
    "N": ["#..#","##.#","#.##","#..#","#..#"],
    "O": [".##.","#..#","#..#","#..#",".##."],
    "R": ["###.","#..#","###.","#.#.","#..#"],
    "S": [".###","#...",".##.","...#","###."],
    "T": ["#####","..#..","..#..","..#..","..#.."],
    "U": ["#..#","#..#","#..#","#..#",".##."],
    "W": ["#...#","#...#","#.#.#","##.##","#...#"],
    ":": [".","#",".","#","."],
    "%": ["##..#","##.#.","..#..",".#.##","#..##"],
    " ": [".."]
}
// Lightning bolt, 14 x 26 dots
var BOLT = [
    ".....########.",
    ".....#######..",
    "....########..",
    "....########..",
    "....#######...",
    "...########...",
    "...#######....",
    "...#######....",
    "..########....",
    "..#######.....",
    "..############",
    ".############.",
    ".###########..",
    "############..",
    "###########...",
    "......####....",
    "......####....",
    ".....####.....",
    ".....###......",
    ".....###......",
    ".....##.......",
    "....##........",
    "....##........",
    "....#.........",
    "..............",
    ".............."
]

function dot(ctx, c, r) { ctx.fillRect(4 + c * 4, 1 + r * 4, 3, 3) }

function board(ctx) {
    ctx.fillStyle = "#000000"
    ctx.fillRect(0, 0, 128, 160)
    ctx.fillStyle = "#1b1b1b"
    for (var r = 1; r < 39; r++)
        for (var c = 0; c < 30; c++)
            dot(ctx, c, r)
}

function wide(set, s) {
    var w = -1
    for (var i = 0; i < s.length; i++)
        w += set[s.charAt(i)][0].length + 1
    return w
}

function dots(ctx, set, s, c, r, color) {
    ctx.fillStyle = color
    for (var i = 0; i < s.length; i++) {
        var g = set[s.charAt(i)]
        for (var j = 0; j < g.length; j++)
            for (var k = 0; k < g[j].length; k++)
                if (g[j].charAt(k) === "#")
                    dot(ctx, c + k, r + j)
        c += g[0].length + 1
    }
}

function dotsMid(ctx, set, s, r, color, mid) { dots(ctx, set, s, Math.round((mid || 15) - wide(set, s) / 2), r, color) }

// The time across the board; one digit for the hour stands in the middle too. down: rows lower than usual
function bigClock(ctx, h, m, colon, color, down) {
    var v = hour(h) + two(m), at = [0, 7, 17, 24], rows = [3, 4, 7, 8], x = v.length < 4 ? -3 : 0, top = 14 + (down || 0)
    if (x) v = " " + v
    for (var i = x ? 1 : 0; i < 4; i++) dots(ctx, BIG, v.charAt(i), at[i] + x, top, color)
    if (!colon) return
    ctx.fillStyle = color
    for (var r = 0; r < 4; r++) { dot(ctx, 14 + x, top + rows[r]); dot(ctx, 15 + x, top + rows[r]) }
}

// White mixed into a colour, k from 0 to 1
function glow(rgb, k) {
    return Qt.rgba((rgb[0] + (255 - rgb[0]) * k) / 255, (rgb[1] + (255 - rgb[1]) * k) / 255, (rgb[2] + (255 - rgb[2]) * k) / 255, 1)
}

// ---------- words and pictures of dots ----------
var MORE = {
    "B": ["###.","#..#","###.","#..#","###."],
    "C": [".###","#...","#...","#...",".###"],
    "G": [".###","#...","#.##","#..#",".###"],
    "J": ["..##","...#","...#","#..#",".##."],
    "K": ["#..#","#.#.","##..","#.#.","#..#"],
    "P": ["###.","#..#","###.","#...","#..."],
    "Q": [".##.","#..#","#..#","#.#.",".#.#"],
    "V": ["#...#","#...#","#...#",".#.#.","..#.."],
    "X": ["#...#",".#.#.","..#..",".#.#.","#...#"],
    "Y": ["#...#",".#.#.","..#..","..#..","..#.."],
    "Z": ["#####","...#.","..#..",".#...","#####"],
    "\u0110": [".###.",".#..#","###.#",".#..#",".###."],
    "+": ["...",".#.","###",".#.","..."],
    "-": ["...","...","###","...","..."],
    ".": [".",".",".",".","#"],
    "'": ["#","#",".",".","."],
    "?": ["###.","...#",".##.","....",".#.."],
    "!": ["#","#","#",".","#"],
    "\u2665": [".#.#.","#####","#####",".###.","..#.."],
    "&": [".#..","#.#.",".#..","#.##",".###"],
    "/": ["..#","..#",".#.","#..","#.."],
    "(": [".#","#.","#.","#.",".#"],
    ")": ["#.",".#",".#",".#","#."],
    ",": [".",".",".","#","#"],
    "\u00b0": [".#.","#.#",".#.","...","..."],
    "\u2191": ["..#..",".###.","#####",".....","....."],
    "\u2193": [".....",".....","#####",".###.","..#.."]
}
for (var m in MORE) SMALL[m] = MORE[m]
// In names: the clock's narrow N reads as an H there
var WIDE_N = ["#...#","##..#","#.#.#","#..##","#...#"]
// Letters with a mark, two rows of dots above
var MARKS = { "\u010c": "Cv", "\u0106": "C'", "\u0160": "Sv", "\u017d": "Zv" }

// The lit cells of a word, [column, row], row 0 = top of the letters
function word(text) {
    var up = text.toUpperCase(), cells = [], c = 0
    for (var i = 0; i < up.length; i++) {
        var ch = up.charAt(i), mark = MARKS[ch], g = ch === "N" ? WIDE_N : SMALL[mark ? mark.charAt(0) : ch]
        if (!g) continue
        for (var j = 0; j < g.length; j++)
            for (var k = 0; k < g[j].length; k++)
                if (g[j].charAt(k) === "#") cells.push([c + k, j, ch === "\u2665"])
        if (mark) {
            var over = mark.charAt(1) === "v" ? [[0, -3], [3, -3], [1, -2], [2, -2]] : [[2, -3], [1, -2]]
            for (var o = 0; o < over.length; o++) cells.push([c + over[o][0], over[o][1]])
        }
        c += g[0].length + 1
    }
    return { cells: cells, width: Math.max(0, c - 1) }
}

function picture(ctx, rows, c, r, color) {
    ctx.fillStyle = color
    for (var j = 0; j < rows.length; j++)
        for (var k = 0; k < rows[j].length; k++)
            if (rows[j].charAt(k) === "#") dot(ctx, c + k, r + j)
}
var HANDSET = ["..##........",".####.......","#####.......","#####.......",".###........",".###........",
               "..###.......","...###..##..","....#######.",".....#######","......#####.",".......###.."]
var CROSS = [".......#...#","........#.#.",".........#..","........#.#.",".......#...#"]
var WAVES = ["......###...",".........#..","..........#.","......##...#","........#..#","........#..#"]
var BUBBLE = [".############.","##############","##############","##..##..##..##","##..##..##..##","##############","##############",".############.","...####.......","...###........","...##.........","...#.........."]
var CELL = ["##################..","##################..","##..............##..","##..............####","##..............####",
            "##..............####","##..............####","##..............##..","##################..","##################.."]

// ---------- alarm ----------
var ALARM = [".##.......##.","###..###..###","##.##...##.##","..#...#...#..",".#....#....#.",".#....#....#.",".#....###..#.",".#.........#.","..#.......#..","...##...##...","..#..###..#.."]
var RINGS = ["..#...............#..",".#.................#.","#...................#","#...................#","#...................#",".#.................#.","..#...............#.."]
// Clock on top, when it goes off in the middle, the day (or ALARM while it rings) below
function alarm(ctx, h, m, below, rings) {
    board(ctx)
    if (rings) picture(ctx, RINGS, 4, 3, HEAD)
    picture(ctx, ALARM, 8, 1, AMBER)
    bigClock(ctx, h, m, true, AMBER)
    if (below === "SNOOZE") picture(ctx, SNOOZE, 0, 30, WHITE)
    else dotsMid(ctx, SMALL, below, 30, NAME)
}
// The whole width: a wide N, a narrow Z
var SNOOZE = [".###.#...#..##...##..####.####","#....##..#.#..#.#..#...#..#...",".##..#.#.#.#..#.#..#..#...###.","...#.#..##.#..#.#..#.#....#...","###..#...#..##...##..####.####"]

// ---------- music ----------
// Song names are long: here the letters are made of 2 px dots, half the size, about 12 to a line.
var PLAY = ["##...","####.","#####","####.","##..."]
var NEXT = ["#..#..","##.##.","######","##.##.","#..#.."]
// Letters the dots do not have become the nearest that they have; what is left out has none
var NEAR = {
    "A": "ÀÁÂÃÄÅĀĂĄǍǞǠǺȀȂȦḀẠẢẤẦẨẪẬẮẰẲẴẶ",
    "B": "ḂḄḆ",
    "C": "ÇĈĊḈ",
    "D": "ĎḊḌḎḐḒ",
    "E": "ÈÉÊËĒĔĖĘĚȄȆȨḔḖḘḚḜẸẺẼẾỀỂỄỆ",
    "F": "Ḟ",
    "G": "ĜĞĠĢǦǴḠ",
    "H": "ĤȞḢḤḦḨḪĦ",
    "I": "ÌÍÎÏĨĪĬĮİǏȈȊḬḮỈỊ",
    "J": "Ĵ",
    "K": "ĶǨḰḲḴ",
    "L": "ĹĻĽḶḸḺḼŁ",
    "M": "ḾṀṂ",
    "N": "ÑŃŅŇǸṄṆṈṊ",
    "O": "ÒÓÔÕÖŌŎŐƠǑǪǬȌȎȪȬȮȰṌṎṐṒỌỎỐỒỔỖỘỚỜỞỠỢØ",
    "P": "ṔṖ",
    "R": "ŔŖŘȐȒṘṚṜṞ",
    "S": "ŚŜŞȘṠṢṤṦṨ",
    "T": "ŢŤȚṪṬṮṰŦ",
    "U": "ÙÚÛÜŨŪŬŮŰŲƯǓǕǗǙǛȔȖṲṴṶṸṺỤỦỨỪỬỮỰ",
    "V": "ṼṾ",
    "W": "ŴẀẂẄẆẈ",
    "X": "ẊẌ",
    "Y": "ÝŶŸȲẎỲỴỶỸ",
    "Z": "ŹŻẐẒẔ"
}
var LETTERS = {
    "А": "A", "Б": "B", "В": "V", "Г": "G", "Д": "D", "Ђ": "Đ", "Е": "E", "Ж": "Ž", "З": "Z", "И": "I", "Ј": "J", "К": "K", "Л": "L", "Љ": "LJ", "М": "M", "Н": "N", "Њ": "NJ",
    "О": "O", "П": "P", "Р": "R", "С": "S", "Т": "T", "Ћ": "Ć", "У": "U", "Ф": "F", "Х": "H", "Ц": "C", "Ч": "Č", "Џ": "DŽ", "Ш": "Š",
    "Ё": "E", "Й": "J", "Щ": "ŠČ", "Ы": "Y", "Э": "E", "Ю": "JU", "Я": "JA", "І": "I", "Ї": "JI", "Є": "JE", "Ґ": "G", "Ў": "U", "Ѓ": "Đ", "Ќ": "Ć", "Ѕ": "DZ",
    "Α": "A", "Ά": "A", "Β": "V", "Γ": "G", "Δ": "D", "Ε": "E", "Έ": "E", "Ζ": "Z", "Η": "I", "Ή": "I", "Θ": "TH", "Ι": "I", "Ί": "I", "Ϊ": "I", "Κ": "K", "Λ": "L", "Μ": "M", "Ν": "N", "Ξ": "X",
    "Ο": "O", "Ό": "O", "Π": "P", "Ρ": "R", "Σ": "S", "Τ": "T", "Υ": "Y", "Ύ": "Y", "Ϋ": "Y", "Φ": "F", "Χ": "CH", "Ψ": "PS", "Ω": "O", "Ώ": "O",
    "Æ": "AE", "Œ": "OE", "Þ": "TH", "Ð": "Đ", "ẞ": "SS", "Ə": "E", "Ŋ": "N",
    "[": "(", "]": ")", "’": "'", "‘": "'", "`": "'", "´": "'", "–": "-", "—": "-", "_": " ", "\u00a0": " "
}
for (var n in NEAR) for (var q = 0; q < NEAR[n].length; q++) LETTERS[NEAR[n].charAt(q)] = n
// Hearts, typed or as an emoji, become a heart of dots. Other emojis and typed faces are left out
// whole, so that no lone 3, D or bracket stays behind.
function faces(text) {
    return text.replace(/<\/3+|[0-9#*]\uFE0F?\u20E3/g, " ")
        .replace(/<3+|[\u2661\u2665\u2763\u2764]|\uD83D[\uDC93\uDC95-\uDC9F\uDDA4]|\uD83E[\uDD0D\uDD0E\uDDE1\uDE75-\uDE77]/g, "\u2665")
        .replace(/[:;=]['\u2019]?-?[()]+/g, " ")
        .replace(/(^|\s)[:;=]['\u2019]?-?[DPO3SX*|\/\\]+(?=\s|$)/gi, " ")
}
function latin(text) {
    var up = faces(text).toUpperCase(), o = ""
    for (var i = 0; i < up.length; i++) o += LETTERS[up.charAt(i)] || up.charAt(i)
    return o
}
// The same text, or nothing when none of it can be shown
function readable(text) { return word(latin(text)).width ? text : "" }
// What video sites add around the names is left out, and the band when the song's name repeats it
function bandName(artist) { return latin(artist).replace(/ - TOPIC$/, "").replace(/VEVO$/, "").trim() }
function songName(song, band) {
    var s = latin(song), t = s.replace(/\([^)]*(OFFICIAL|LYRIC|VIDEO|AUDIO|VISUALI|\bHD\b|\bHQ\b|\b4K\b)[^)]*\)/g, "").replace(/\s+/g, " ").trim()
    if (band && t.indexOf(band + " - ") === 0) t = t.slice(band.length + 3)
    return t || s
}
function wrap(text, max) {
    var out = [], line = "", words = text.split(/\s+/)
    for (var i = 0; i < words.length; i++) {
        var w = words[i]
        if (!word(w).width) continue
        if (line && word(line + " " + w).width <= max) { line += " " + w; continue }
        if (line) out.push(line)
        while (word(w).width > max) {
            var n = w.length - 1
            while (n > 1 && word(w.slice(0, n)).width > max) n--
            out.push(w.slice(0, n))
            w = w.slice(n)
        }
        line = w
    }
    if (line) out.push(line)
    return out
}
// Five lines in all: the band gets one, or two when the song leaves room
function musicLines(song, artist) {
    var band = bandName(artist), a = wrap(songName(song, band), 62), b = wrap(band, 62)
    var low = Math.min(b.length, a.length > 3 ? 1 : 2)
    return { song: a, band: b.slice(0, low), room: 5 - low }
}
function fine(ctx, w, left, y) {
    var color = ctx.fillStyle
    for (var c = 0; c < w.cells.length; c++) {
        if (w.cells[c][2]) ctx.fillStyle = LOW      // a heart is red
        ctx.fillRect((left + w.cells[c][0]) * 2, y + w.cells[c][1] * 2, 2, 2)
        if (w.cells[c][2]) ctx.fillStyle = color
    }
}
// The same on the dotted board: EDGE px of black around each letter, so that the board's dots do
// not touch it
var EDGE = 1
function fineOn(ctx, w, left, y, color) {
    ctx.fillStyle = "#000000"
    if (EDGE) for (var c = 0; c < w.cells.length; c++) ctx.fillRect((left + w.cells[c][0]) * 2 - EDGE, y + w.cells[c][1] * 2 - EDGE, 2 + 2 * EDGE, 2 + 2 * EDGE)
    ctx.fillStyle = color
    fine(ctx, w, left, y)
}

// ---------- the clock ----------
// In a line on top, 14 px high: the mobile network on the left, Wi-Fi on the right. The number of
// a cell says from how much signal on it is lit, the rest stays dark. Cells are 2 px, as in the small
// letters; only Wi-Fi is in single pixels, its arcs run together in bigger ones.
var UNLIT = "#3a3a3a"
var KINDS = { "LTE": ["1...111.111","1....1..1..","1....1..11.","1....1..1..","111..1..111"], "5G": ["111.111","1...1..","111.1.1","..1.1.1","111.111"],
              "3G": ["111.111","..1.1..",".11.1.1","..1.1.1","111.111"], "2G": ["111.111","..1.1..","111.1.1","1...1.1","111.111"] }
var FAN = ["......33333333......","...33333333333333...",".333333333333333333.","33333..........33333","333..............333",
           ".......222222.......",".....2222222222.....","....222222222222....","....222......222....","....................",
           ".........11.........","........1111........","........1111........",".........11........."]
var PLANE = ["....1....","....1....","..11111..","111111111","....1....","....1....","...111..."]
function cells(ctx, rows, left, y, size, much) {
    for (var edge = 1; edge >= 0; edge--)               // the black around all of it first
        for (var j = 0; j < rows.length; j++)
            for (var k = 0, n; k < rows[j].length; k += n) {
                var from = rows[j].charAt(k)
                n = 1
                while (rows[j].charAt(k + n) === from) n++          // the same beside it: in one piece
                if (from === ".") continue
                ctx.fillStyle = edge ? "#000000" : Number(from) <= much ? HEAD : UNLIT
                ctx.fillRect(left + k * size - edge, y + j * size - edge, n * size + 2 * edge, size + 2 * edge)
            }
}
// Five, 3 px wide, each 3 px higher than the one before
function bars(ctx, left, bottom, much) {
    for (var edge = 1; edge >= 0; edge--)
        for (var i = 0; i < 5; i++) {
            ctx.fillStyle = edge ? "#000000" : i < much ? HEAD : UNLIT
            ctx.fillRect(left + i * 5 - edge, bottom - 2 - i * 3 - edge, 3 + 2 * edge, 2 + i * 3 + 2 * edge)
        }
}
// n as Network.qml tells it: mobile = bars, none (no SIM), plane, or empty: not known yet
function signal(ctx, n) {
    if (n.mobile === "plane") cells(ctx, PLANE, 4, 5, 2, 1)
    if (n.mobile === "none") fineOn(ctx, word("NO SIM"), 2, 9, WHITE)
    if (n.mobile === "bars") {
        bars(ctx, 4, 19, n.bars)
        if (KINDS[n.kind]) cells(ctx, KINDS[n.kind], 32, 9, 2, 1)
    }
    if (n.wifi > 0) cells(ctx, FAN, 104, 5, 1, n.wifi)
}
// Without n: no signs, and the rest in the middle
function face(ctx, time, level, colon, n) {
    board(ctx)
    if (n) signal(ctx, n)
    dotsMid(ctx, SMALL, DAYS[time.getDay()].toUpperCase() + " " + time.getDate(), n ? 9 : 5, DATE)
    bigClock(ctx, time.getHours(), time.getMinutes(), colon, BLUE, n ? 3 : 0)
    if (level >= 0) dotsMid(ctx, SMALL, level + "%", n ? 32 : 30, level <= 15 ? LOW : PCT)
}

// ---------- the music page ----------
// from: the first line shown of a song too long even so
function music(ctx, time, lines, from, skip) {
    board(ctx)
    dotsMid(ctx, SMALL, clock(time), 1, HEAD)
    var back = []
    for (var r = 0; r < 5; r++) back.push(NEXT[r].split("").reverse().join(""))
    picture(ctx, back, 3, 8, skip < 0 ? YELLOW : GREY)
    picture(ctx, PLAY, 13, 8, GREEN)
    picture(ctx, NEXT, 21, 8, skip > 0 ? YELLOW : GREY)
    ctx.fillStyle = "#000000"
    ctx.fillRect(0, 56, 128, 104)
    var show = lines.song.slice(from, from + lines.room), n = show.length + lines.band.length
    var y = 66 + Math.floor((90 - (n * 18 + (lines.band.length ? 4 : 0) - 8)) / 2)
    for (var i = 0; i < n; i++) {
        var isBand = i >= show.length, w = word(isBand ? lines.band[i - show.length] : show[i])
        if (i === show.length) y += 4
        ctx.fillStyle = isBand ? BLUE : NAME
        fine(ctx, w, Math.floor((64 - w.width) / 2), y)
        y += 18
    }
}

// ---------- weather ----------
function ink(ctx, rows, c, r) {
    for (var j = 0; j < rows.length; j++)
        for (var k = 0; k < rows[j].length; k++) {
            var i = rows[j].charAt(k)
            if (i === ".") continue
            ctx.fillStyle = INK[i]
            dot(ctx, c + k, r + j)
        }
}
var SUN = ["....YYYYY....","..YYYYYYYYY..","..YYYYYYYYY..",".YYYYYYYYYYY.",".YYYYYYYYYYY.",".YYYYYYYYYYY.","..YYYYYYYYY..","..YYYYYYYYY..","....YYYYY...."]
var RAYS = [[[14, 1], [14, 15], [6, 8], [22, 8], [8, 2], [20, 2], [8, 14], [20, 14]],
            [[14, 0], [14, 16], [5, 8], [23, 8], [7, 1], [21, 1], [7, 15], [21, 15]]]
var MOON = ["....MMMM...","..MMMM.....",".MMMM......",".MMM.......","MMMM.......","MMMM.......","MMMM.......","MMMMM.....M",".MMMMM..MMM",".MMMMMMMMM.","..MMMMMMM..","....MMMM..."]
var CLOUD = ["......WWWWW.......",".....WWWWWWW......","....WWWWWWWWWWW...","..WWWWWWWWWWWWWW..",".WWWWWWWWWWWWWWWW.","WWWWWWWWWWWWWWWWWW","WWWWWWWWWWWWWWWWWW",".WWWWWWWWWWWWWWWW."]
var GREYCLOUD = CLOUD.map(function(r) { return r.replace(/W/g, "G") })
var HALFSUN = ["....Y.....","Y...Y...Y.",".Y.....Y..","...YYY....","..YYYYY...",".YYYYYYY..",".YYYYYYY.."]
var HALFMOON = ["...MMM..",".MMM....",".MM.....","MMM.....","MMM.....","MMMM..M.",".MMMMM.."]
var FLASH = ["...YYY","..YYY.",".YYYYY","...YY.","..YY..",".YY..."]
// What the sky does, from the forecast's own number (WMO)
function sky(code) {
    if (code >= 95) return "storm"
    if (code >= 85 || (code >= 71 && code <= 77)) return "snow"
    if (code >= 51) return "rain"
    if (code >= 45) return "fog"
    return code >= 3 ? "cloud" : code === 2 ? "partly" : "clear"
}
// The picture has rows 1 to 16; step goes up four times a second
function skyPicture(ctx, code, day, step) {
    var k = sky(code), i, j
    if (k === "clear") {
        if (!day) { ink(ctx, MOON, 9, 3); return }
        ink(ctx, SUN, 8, 4)
        ctx.fillStyle = YELLOW
        var rays = RAYS[Math.floor(step / 3) % 2]
        for (i = 0; i < rays.length; i++) if (rays[i][1] > 0) dot(ctx, rays[i][0], rays[i][1])
        return
    }
    if (k === "partly") {
        if (day) ink(ctx, HALFSUN, 14, 2); else ink(ctx, HALFMOON, 16, 1)
        ink(ctx, CLOUD, 5, 7)
        return
    }
    if (k === "cloud") { ink(ctx, GREYCLOUD, 10, 2); ink(ctx, CLOUD, 4, 7); return }
    if (k === "fog") {
        ink(ctx, GREYCLOUD, 6, 1)
        ctx.fillStyle = GREY
        for (j = 0; j < 3; j++)
            for (i = 0; i < 16; i++) if ((i + j * 5 + Math.floor(step / 4)) % 8 < 6) dot(ctx, 7 + i, 11 + j * 2)
        return
    }
    ink(ctx, k === "snow" ? CLOUD : GREYCLOUD, 6, 1)
    if (k === "storm" && step % 12 !== 1 && step % 12 !== 3) ink(ctx, FLASH, 12, 10)
    ctx.fillStyle = k === "snow" ? WHITE : BLUE
    for (i = 0; i < 5; i++) {
        if (k === "storm" && i > 0 && i < 4) continue
        var fall = (Math.floor(step / (k === "snow" ? 3 : 1)) + i * 3) % 7, c = 7 + i * 4
        if (k === "snow") { dot(ctx, c + (fall % 2), 10 + fall); continue }
        for (j = 0; j < 2; j++) if (10 + fall + j < 17) dot(ctx, c, 10 + fall + j)
    }
}
var MINUS = ["....","....","....","....","....","####","####"], DEGREE = [".##.","#..#","#..#",".##."]
function weather(ctx, w, step) {
    board(ctx)
    skyPicture(ctx, w.code, w.day, step)
    var v = String(Math.abs(w.now)), wd = wide(BIG, v) + 5 + (w.now < 0 ? 5 : 0), x = Math.floor((30 - wd) / 2) + (w.now < 0 ? 0 : 1)
    if (w.now < 0) { picture(ctx, MINUS, x, 18, WHITE); x += 5 }
    dots(ctx, BIG, v, x, 18, DATE)
    picture(ctx, DEGREE, x + wide(BIG, v) + 1, 18, DATE)
    ctx.fillStyle = "#000000"
    ctx.fillRect(0, 122, 128, 38)
    var name = latin(w.city), lines = word(name).width <= 64 ? [name] : wrap(name, 62)
    var city = word(lines[Math.floor(step / 8) % lines.length] || "")       // one too long: its lines in turn
    ctx.fillStyle = BLUE
    fine(ctx, city, Math.floor((64 - city.width) / 2), 130)
    var hi = word("\u2191" + w.high + "\u00b0"), lo = word("\u2193" + w.low + "\u00b0"), left = Math.floor((64 - hi.width - 6 - lo.width) / 2)
    ctx.fillStyle = CORAL
    fine(ctx, hi, left, 146)
    ctx.fillStyle = GREY
    fine(ctx, lo, left + hi.width + 6, 146)
}

// ---------- news: messages, missed calls, a call from a long name ----------
// "Group: person" becomes two names, the group above in blue. Four lines in all.
function newsLines(kind, name, app) {
    var s = latin(name).trim(), m = kind === "message" ? s.match(/^(.+?)\s*:\s+(.+)$/) : null
    if (/^[+\d][\d\s()\/-]{8,}$/.test(s)) s = twoLines(s)
    var who = wrap(m ? m[2] : s, 62), group = m ? wrap(m[1], 62) : []
    if (!who.length) { who = group; group = [] }
    if (!who.length) who = wrap(kind === "message" ? "NEW MESSAGE" : kind === "missed" ? "MISSED CALL" : "INCOMING CALL", 62)      // no letters for it
    // Which app calls; and which one wrote, when it has no sign and its name is not there already
    if (app && (kind !== "message" ? sign(app) : !m && !sign(app) && s.indexOf(latin(app)) < 0)) group = wrap(latin(app), 62)
    var most = Math.max(1, 4 - who.length)
    if (group.length > most) {
        var last = group[most - 1]
        while (word(last + "..").width > 62) last = last.slice(0, -1)
        group = group.slice(0, most)
        group[most - 1] = last + ".."
    }
    return { group: group, who: who, room: 4 - group.length }
}
// The apps people know by their sign, 26 x 26 cells of 2 px (made by tools/signs.py):
// c = the app's colour, w = white, k = black. Others get the plain bubble.
var SIGNS = {
    "whatsapp": ["...........ccccc..........","........ccccccccccc.......","......ccccccccccccccc.....",".....ccccccccccccccccc....","....ccccccccccccccccccc...","...cccccccccccccccccccc...","..cccccccccccccccccccccc..","..cccwwwwwccccccccccccccc.","..cccwwwwwccccccccccccccc.",".ccccwwwwwccccccccccccccc.",".cccccwwwwcccccccccccccccc",".cccccwwwwcccccccccccccccc",".cccccwwwwcccccccccccccccc",".ccccccwwwwccccccccccccccc",".ccccccwwwwwcccccccccccccc",".cccccccwwwwwccwwwwcccccc.",".ccccccccwwwwwwwwwwcccccc.","..ccccccccwwwwwwwwwcccccc.","..cccccccccwwwwwwwwccccc..","..cccccccccccwwwwwwccccc..",".cccccccccccccccccccccc...",".ccccccccccccccccccccc....",".cccccccccccccccccccc.....",".cccccccccccccccccc.......",".cccc.....ccccccc.........",".c........................"],
    "signal": ["..........cc...c..........","........cccc..ccccc.......",".........c......cc........","....ccc.............cc....","...ccc....cccccc....ccc...","...cc...cccccccccc...cc...",".......cccccccccccc...c...",".c....cccccccccccccc......",".cc..cccccccccccccccc...c.",".cc..cccccccccccccccc..cc.","cc..cccccccccccccccccc..cc","....cccccccccccccccccc..cc","....cccccccccccccccccc....","....cccccccccccccccccc....","cc..cccccccccccccccccc....","cc..cccccccccccccccccc..cc",".cc.ccccccccccccccccc..cc.",".c..ccccccccccccccccc..cc.","....cccccccccccccccc....c.","cc..ccccccccccccccc.......","cc..cccccccccccccc...cc...","cc..cccccccccccc....ccc...","cc.................ccc....","cc..cccccc......c.........","ccccccccccc..ccccc........",".cc.......c...cc.........."],
    "viber": [".....cccccccccccccccc.....","....cccccccccccccccccc....","...cccccccccccccccccccc...","..cccccccccccccccccccccc..",".ccccccccccccwwwwcccccccc.",".cccccccccccccccwwccccccc.",".cccccwwwwcccccccwccccccc.",".cccccwwwwcccwwwcwwcccccc.",".cccccwwwwcccccwccwcccccc.",".cccccwwwwccccccccccccccc.",".cccccwwwcccccccccccccccc.",".ccccccwwwccccccccccccccc.",".ccccccwwwwcccccccccccccc.",".cccccccwwwwccwwwcccccccc.",".ccccccccwwwwwwwwcccccccc.",".cccccccccwwwwwwwcccccccc.",".ccccccccccwwwwwwcccccccc.","..ccccccccccccwwwccccccc..","...cccccccccccccccccccc...","....cccccccccccccccccc....",".....cccccccccccccccc.....","........ccccc.............","........cccc..............","........ccc...............","........cc................","........c................."],
    "telegram": ["..........cccccc..........",".......cccccccccccc.......",".....cccccccccccccccc.....","....cccccccccccccccccc....","...cccccccccccccccccccc...","..cccccccccccccccccccccc..","..cccccccccccccccccwwccc..",".ccccccccccccccccwwwwcccc.",".cccccccccccccwwwwwwwcccc.",".cccccccccccwwwwccwwwcccc.","cccccccccwwwwwwccwwwwccccc","cccccccwwwwwwcccwwwwcccccc","cccccwwwwwwwcccwwwwwcccccc","ccccccwwwwccwcwwwwwwcccccc","cccccccccccwcwwwwwwwcccccc","ccccccccccwcwwwwwwwwcccccc",".cccccccccwcwwwwwwwcccccc.",".cccccccccwcwcwwwwwcccccc.",".cccccccccwwccccwwwcccccc.","..cccccccccccccccwwccccc..","..cccccccccccccccccccccc..","...cccccccccccccccccccc...","....cccccccccccccccccc....",".....cccccccccccccccc.....",".......cccccccccccc.......","..........cccccc.........."],
    "mail": ["..........................","..........................","..........................","..........................",".cccccccccccccccccccccccc.","cccccccccccccccccccccccccc","ckkcccccccccccccccccccckkc","cckkkcccccccccccccccckkkcc","ccckkkcccccccccccccckkkccc","ccccckkcccccccccccckkkcccc","cccccckkcccccccccckkcccccc","ccccccckkkcccccckkkccccccc","cccccccckkkcccckkkcccccccc","cccccccckckkcckkkkkccccccc","ccccccckccckkkkccckccccccc","cccccckccccckkccccckcccccc","ccccckcccccccccccccckccccc","cccckcccccccccccccccckcccc","ccckcccccccccccccccccckccc","cckcccccccccccccccccccckcc","cccccccccccccccccccccccccc",".cccccccccccccccccccccccc.","..........................","..........................","..........................",".........................."]
}
function sign(app) {
    var a = app.toLowerCase()
    for (var k in SIGNS) if (a.indexOf(k) >= 0) return SIGNS[k]
    return null
}
// from: the first line shown of a name too long even so
function news(ctx, kind, time, lines, from, many, tint, blink, app) {
    tint = brand(tint)
    board(ctx)
    dotsMid(ctx, SMALL, clock(time), 1, HEAD)
    var w = kind === "message" ? 14 : 12, x = Math.floor((30 - w - (many ? 2 + wide(BIG, many) : 0)) / 2)
    var show = lines.group.concat(lines.who.slice(from, from + lines.room)), gap = lines.group.length ? 2 : 0
    // The sign is in the middle with one line below it, and two rows of dots higher with each more
    var top = 8 + 2 * Math.max(0, 4 - show.length)
    var rows = kind === "message" ? sign(app || "") : null
    if (rows) {
        for (var j = 0; j < rows.length; j++)
            for (var k = 0; k < rows[j].length; k++) {
                var ch = rows[j].charAt(k)
                if (ch === ".") continue
                ctx.fillStyle = ch === "w" ? WHITE : ch === "k" ? "#000000" : tint
                ctx.fillRect(6 + x * 4 + k * 2, top * 4 - 4 + j * 2, 2, 2)
            }
    } else if (kind === "message") picture(ctx, BUBBLE, x, top, tint)
    else {
        picture(ctx, HANDSET, x, top, handset(kind))
        if (kind === "missed") picture(ctx, CROSS, x, top, WHITE)
        else if (blink) picture(ctx, WAVES, x, top, WHITE)
    }
    if (many) dots(ctx, BIG, many, x + w + 2, top, PCT)
    var y = 91 + Math.floor((66 - (show.length * 18 + gap - 8)) / 2)
    for (var i = 0; i < show.length; i++) {
        if (i === lines.group.length) y += gap
        var l = word(show[i])
        fineOn(ctx, l, Math.floor((64 - l.width) / 2), y, i < lines.group.length ? BLUE : NAME)
        y += 18
    }
}

// ---------- clearing a notice ----------
var BIN = ["....###....","...#...#...","###########","...........",".#########.",".##.#.#.##.",".##.#.#.##.",".##.#.#.##.",".##.#.#.##.",".##.#.#.##.",".#########."]
var TICK = ["...........##","..........###",".........###.","........###..","##.....###...","###...###....",".###.###.....","..#####......","...###.......","....#........"]
// The whole width in narrow letters
var CLEARED = [".##.#...###..#..##..###.##.","#...#...#...#.#.#.#.#...#.#","#...#...##..###.##..##..#.#","#...#...#...#.#.#.#.#...#.#",".##.###.###.#.#.#.#.###.##."]
// Whose: two lines at most, the group's name above in blue
function clearLines(kind, name, app) {
    var l = newsLines(kind, name, app), group = l.group.slice(0, 1), who = l.who.slice(0, 2 - group.length)
    function cut(list, whole) {
        if (list.length === whole.length || !list.length) return list
        var last = list[list.length - 1]
        if (/\.\.$/.test(last)) return list
        while (word(last + "..").width > 62) last = last.slice(0, -1)
        return list.slice(0, -1).concat(last + "..")
    }
    return { group: cut(group, l.group), who: cut(who, l.who) }
}
function clear(ctx, lines, done) {
    board(ctx)
    if (done) {
        picture(ctx, TICK, 9, 10, GREEN)
        picture(ctx, CLEARED, 1, 25, WHITE)
        return
    }
    dotsMid(ctx, SMALL, "CLEAR?", 2, DATE)
    picture(ctx, BIN, 9, 9, LOW)
    var show = lines.group.concat(lines.who), y = show.length > 1 ? 90 : 98
    for (var i = 0; i < show.length; i++, y += 18) {
        var l = word(show[i])
        fineOn(ctx, l, Math.floor((64 - l.width) / 2), y, i < lines.group.length ? BLUE : NAME)
    }
    var yes = word("- YES"), no = word("+ NO")
    fineOn(ctx, yes, 3, 134, LOW)
    fineOn(ctx, no, 61 - no.width, 134, WHITE)
}
