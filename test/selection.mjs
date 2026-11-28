// Runs the real extension.js against stubbed shell globals and checks which
// window each direction picks. No GNOME session involved: `node test/selection.mjs`.
//
// Worth having because the shell imports extension.js exactly once per session,
// so every mistake otherwise costs a logout to find -- and a syntax check does
// not catch a method that is referenced but no longer defined.
import {readFileSync} from 'node:fs';

const source = readFileSync(new URL('../extension.js', import.meta.url), 'utf8')
    .split('\n')
    .filter(line => !line.startsWith('import '))
    .join('\n')
    .replace('export default class', 'class');

const Meta = {
    KeyBindingFlags: {NONE: 0},
    WindowType: {NORMAL: 0, DESKTOP: 1, DOCK: 2, DIALOG: 3},
};
const Shell = {ActionMode: {ALL: 0}};
const Main = {wm: {addKeybinding() {}, removeKeybinding() {}}};
class Extension {
    constructor(metadata) {
        this.metadata = metadata;
    }

    getSettings() {
        return {};
    }
}

const monitors = [{x: 0, y: 0, width: 1920, height: 1080}];
let workspaceWindows = [];
let activated = null;

const display = {
    get_n_monitors: () => monitors.length,
    get_monitor_geometry: i => monitors[i],
    // The real one returns bottom-to-top; z stands in for the stacking order.
    sort_windows_by_stacking: list => [...list].sort((a, b) => a.z - b.z),
};
const shellGlobal = {
    workspace_manager: {
        get_active_workspace: () => ({list_windows: () => workspaceWindows}),
    },
    display,
    get_current_time: () => 0,
};

const FocusChanger = new Function(
    'Meta', 'Shell', 'Main', 'Extension', 'global',
    `${source}\nreturn FocusChanger;`
)(Meta, Shell, Main, Extension, shellGlobal);

const win = (name, x, y, w, h, z, o = {}) => ({
    name,
    z,
    user_time: o.user_time ?? z,
    get_frame_rect: () => ({x, y, width: w, height: h}),
    get_monitor: () => o.mon ?? 0,
    is_hidden: () => o.hidden ?? false,
    has_focus: () => o.focus ?? false,
    get_window_type: () => o.type ?? Meta.WindowType.NORMAL,
    is_skip_taskbar: () => o.skip ?? false,
    get_display: () => display,
    activate: () => {
        activated = name;
    },
});

let failed = 0;
function check(label, windows, id, want) {
    workspaceWindows = windows;
    activated = null;
    new FocusChanger({}).changeFocus(id);
    const ok = activated === want;
    if (!ok)
        failed++;
    console.log(
        `${ok ? 'ok  ' : 'FAIL'} ${label.padEnd(26)} ${id.padEnd(11)} -> ` +
        `${activated ?? 'nothing'}${ok ? '' : `   (expected ${want ?? 'nothing'})`}`
    );
}

// Two half tiles with a full-screen window behind both. Neither tile contains
// the window behind, so containment alone leaves it a candidate -- and its
// centre is nearer than the far tile, so it used to win every press.
const tiles = focused => [
    win('full-screen (behind)', 0, 0, 1920, 1080, 0),
    win('right tile', 960, 0, 960, 1080, 1, {focus: focused === 'right'}),
    win('left tile', 0, 0, 960, 1080, 2, {focus: focused === 'left'}),
];
check('tiles, left focused', tiles('left'), 'focus-right', 'right tile');
check('tiles, right focused', tiles('right'), 'focus-left', 'left tile');

// Raised full-screen window: nothing else on the monitor is visible, so doing
// nothing is the honest answer.
check('full-screen on top', [
    win('left tile', 0, 0, 960, 1080, 0),
    win('right tile', 960, 0, 960, 1080, 1),
    win('full-screen (on top)', 0, 0, 1920, 1080, 2, {focus: true}),
], 'focus-left', null);

check('three columns', [
    win('column A', 0, 0, 640, 1080, 0, {focus: true}),
    win('column B', 640, 0, 640, 1080, 1),
    win('column C', 1280, 0, 640, 1080, 2),
], 'focus-right', 'column B');

check('only a minimized one', [
    win('minimized', 960, 0, 960, 1080, 0, {hidden: true}),
    win('left tile', 0, 0, 960, 1080, 1, {focus: true}),
], 'focus-right', null);

// Desktop Icons NG draws a desktop window per monitor, below everything.
const desktop = win('DING desktop', 0, 0, 1920, 1080, -1, {
    type: Meta.WindowType.DESKTOP,
    skip: true,
});
check('bare desktop to the right', [
    desktop,
    win('left tile', 0, 0, 960, 1080, 1, {focus: true}),
], 'focus-right', null);
check('desktop plus a window', [
    desktop,
    win('left tile', 0, 0, 760, 1080, 1, {focus: true}),
    win('small right window', 1100, 200, 500, 400, 2),
], 'focus-right', 'small right window');

// Differing heights: wrong on the old `rect.y - rect.height / 2` centre.
check('stacked, uneven heights', [
    win('top strip', 0, 0, 1920, 200, 0, {focus: true}),
    win('bottom block', 0, 200, 1920, 880, 1),
], 'focus-down', 'bottom block');

console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
