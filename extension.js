'use strict';

import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const SCHEMA_FOCUS_UP = 'focus-up';
const SCHEMA_FOCUS_DOWN = 'focus-down';
const SCHEMA_FOCUS_RIGHT = 'focus-right';
const SCHEMA_FOCUS_LEFT = 'focus-left';

// How much of a window must still be visible for it to count as a focus target,
// as a fraction of its own area.
const MIN_VISIBLE_FRACTION = 0.05;

export default class FocusChanger extends Extension {
    constructor(metadata) {
        super(metadata);
        this._workspaceManager = global.workspace_manager;
        this._keyFocusUpId = null;
        this._keyFocusDownId = null;
        this._keyFocusRightId = null;
        this._keyFocusLeftId = null;
        this._activeWindow = null;
    }

    changeFocus(id) {
        const {activeWindow, activeRect} = this._getActiveWindow();
        if (!activeWindow) {
            this._activeWindow = null;
            return;
        }

        this._activeWindow = activeWindow;
        const bestCandidate = this._getBestCandidate(
            id,
            activeWindow.get_monitor(),
            activeRect
        );
        if (bestCandidate) bestCandidate.activate(global.get_current_time());
    }

    // eslint-disable-next-line complexity
    _getMonitorByDirection(id, activeMonitorId) {
        const numberOfMonitors = this._activeWindow
            .get_display()
            .get_n_monitors();

        let activeMonitor = null;
        const monitors = [];
        for (let i = 0; i < numberOfMonitors; i++) {
            if (i === activeMonitorId) {
                activeMonitor = this._activeWindow
                    .get_display()
                    .get_monitor_geometry(i);
            } else {
                monitors.push({
                    id: i,
                    rect: this._activeWindow
                        .get_display()
                        .get_monitor_geometry(i),
                });
            }
        }

        if (!activeMonitor || !monitors.length) return null;

        let bestMonitorCandidate = null;
        switch (id) {
            case SCHEMA_FOCUS_UP:
                for (let m of monitors) {
                    if (m.rect.y < activeMonitor.y) {
                        if (!bestMonitorCandidate) bestMonitorCandidate = m;
                        else if (
                            Math.abs(activeMonitor.y - m.rect.y) <
                            Math.abs(
                                activeMonitor.y - bestMonitorCandidate.rect.y
                            )
                        )
                            bestMonitorCandidate = m;
                    }
                }
                break;
            case SCHEMA_FOCUS_DOWN:
                for (let m of monitors) {
                    if (m.rect.y > activeMonitor.y) {
                        if (!bestMonitorCandidate) bestMonitorCandidate = m;
                        else if (
                            Math.abs(activeMonitor.y - m.rect.y) <
                            Math.abs(
                                activeMonitor.y - bestMonitorCandidate.rect.y
                            )
                        )
                            bestMonitorCandidate = m;
                    }
                }
                break;
            case SCHEMA_FOCUS_RIGHT:
                for (let m of monitors) {
                    if (m.rect.x > activeMonitor.x) {
                        if (!bestMonitorCandidate) bestMonitorCandidate = m;
                        else if (
                            Math.abs(activeMonitor.x - m.rect.x) <
                            Math.abs(
                                activeMonitor.x - bestMonitorCandidate.rect.x
                            )
                        )
                            bestMonitorCandidate = m;
                    }
                }
                break;
            case SCHEMA_FOCUS_LEFT:
                for (let m of monitors) {
                    if (m.rect.x < activeMonitor.x) {
                        if (!bestMonitorCandidate) bestMonitorCandidate = m;
                        else if (
                            Math.abs(activeMonitor.x - m.rect.x) <
                            Math.abs(
                                activeMonitor.x - bestMonitorCandidate.rect.x
                            )
                        )
                            bestMonitorCandidate = m;
                    }
                }
                break;
        }

        if (bestMonitorCandidate) return bestMonitorCandidate.id;

        return null;
    }

    _getCenterX(rect) {
        return rect.x + rect.width / 2;
    }

    _getCenterY(rect) {
        return rect.y + rect.height / 2;
    }

    _getBestCandidate(id, monitor, activeRect) {
        const windows = this._getAllWindows(monitor);
        const x = this._getCenterX(activeRect);
        const y = this._getCenterY(activeRect);
        let bestCandidate = null;

        // Sort windows such that most recently used window is first (ie. near the top)
        windows.sort((a, b) => b.user_time - a.user_time);

        switch (id) {
            case SCHEMA_FOCUS_UP:
                windows.forEach(w => {
                    const rect = w.get_frame_rect();
                    if (this._getCenterY(rect) < y) {
                        if (!bestCandidate) {
                            bestCandidate = w;
                        } else {
                            const bestRect = bestCandidate.get_frame_rect();
                            if (
                                this._getCenterX(rect) ===
                                    this._getCenterX(bestRect) &&
                                this._getCenterY(rect) >
                                    this._getCenterY(bestRect)
                            )
                                bestCandidate = w;
                            else if (
                                this._getCenterX(rect) !==
                                    this._getCenterX(bestRect) &&
                                Math.abs(x - this._getCenterX(rect)) <
                                    Math.abs(x - this._getCenterX(bestRect))
                            )
                                bestCandidate = w;
                        }
                    }
                });
                break;
            case SCHEMA_FOCUS_DOWN:
                windows.forEach(w => {
                    const rect = w.get_frame_rect();
                    if (this._getCenterY(rect) > y) {
                        if (!bestCandidate) {
                            bestCandidate = w;
                        } else {
                            const bestRect = bestCandidate.get_frame_rect();
                            if (
                                this._getCenterX(rect) ===
                                    this._getCenterX(bestRect) &&
                                this._getCenterY(rect) <
                                    this._getCenterY(bestRect)
                            )
                                bestCandidate = w;
                            else if (
                                this._getCenterX(rect) !==
                                    this._getCenterX(bestRect) &&
                                Math.abs(x - this._getCenterX(rect)) <
                                    Math.abs(x - this._getCenterX(bestRect))
                            )
                                bestCandidate = w;
                        }
                    }
                });
                break;
            case SCHEMA_FOCUS_RIGHT:
                windows.forEach(w => {
                    const rect = w.get_frame_rect();
                    if (this._getCenterX(rect) > x) {
                        if (!bestCandidate) {
                            bestCandidate = w;
                        } else {
                            const bestRect = bestCandidate.get_frame_rect();
                            if (
                                this._getCenterY(rect) ===
                                    this._getCenterY(bestRect) &&
                                this._getCenterX(rect) <
                                    this._getCenterX(bestRect)
                            )
                                bestCandidate = w;
                            else if (
                                this._getCenterY(rect) !==
                                    this._getCenterY(bestRect) &&
                                Math.abs(y - this._getCenterY(rect)) <
                                    Math.abs(
                                        this._getCenterY(activeRect) -
                                            this._getCenterY(bestRect)
                                    )
                            )
                                bestCandidate = w;
                        }
                    }
                });
                break;
            case SCHEMA_FOCUS_LEFT:
                windows.forEach(w => {
                    const rect = w.get_frame_rect();
                    if (this._getCenterX(rect) < x) {
                        if (!bestCandidate) {
                            bestCandidate = w;
                        } else {
                            const bestRect = bestCandidate.get_frame_rect();
                            if (
                                this._getCenterY(rect) ===
                                    this._getCenterY(bestRect) &&
                                this._getCenterX(rect) >
                                    this._getCenterX(bestRect)
                            )
                                bestCandidate = w;
                            else if (
                                this._getCenterY(rect) !==
                                    this._getCenterY(bestRect) &&
                                Math.abs(y - this._getCenterY(rect)) <
                                    Math.abs(
                                        this._getCenterY(activeRect) -
                                            this._getCenterY(bestRect)
                                    )
                            )
                                bestCandidate = w;
                        }
                    }
                });
                break;
        }

        if (!bestCandidate) {
            const newMonitor = this._getMonitorByDirection(id, monitor);
            if (newMonitor !== null) {
                return this._getBestCandidate(
                    id,
                    newMonitor,
                    this._activeWindow
                        .get_display()
                        .get_monitor_geometry(monitor)
                );
            }
        }

        return bestCandidate;
    }

    // What is left of @rect after the part under @other is taken away: nothing,
    // or up to four disjoint pieces (above, below, left, right of the overlap).
    _subtract(rect, other) {
        const r = rect.x + rect.width, b = rect.y + rect.height;
        const or_ = other.x + other.width, ob = other.y + other.height;

        if (or_ <= rect.x || other.x >= r || ob <= rect.y || other.y >= b)
            return [rect];

        const pieces = [];
        if (other.y > rect.y)
            pieces.push({x: rect.x, y: rect.y, width: rect.width, height: other.y - rect.y});
        if (ob < b)
            pieces.push({x: rect.x, y: ob, width: rect.width, height: b - ob});

        const top = Math.max(rect.y, other.y), bottom = Math.min(b, ob);
        if (other.x > rect.x)
            pieces.push({x: rect.x, y: top, width: other.x - rect.x, height: bottom - top});
        if (or_ < r)
            pieces.push({x: or_, y: top, width: r - or_, height: bottom - top});

        return pieces;
    }

    // A window you cannot see must not be a focus candidate: activate() raises
    // as well as focuses, so picking one yanks an invisible window to the
    // front. Containment is not enough of a test -- two half-tiles jointly hide
    // a maximised window behind them without either one containing it -- so
    // what is left visible is measured by area, which also absorbs the few
    // pixels a window above can leave peeking out.
    _isCovered(window, stack) {
        const rect = window.get_frame_rect();
        const area = rect.width * rect.height;
        if (area <= 0) return true;

        let visible = [{x: rect.x, y: rect.y, width: rect.width, height: rect.height}];
        for (let i = stack.indexOf(window) + 1; i < stack.length; i++) {
            const other = stack[i];
            if (other.get_monitor() !== window.get_monitor()) continue;

            const above = other.get_frame_rect();
            visible = visible.flatMap(piece => this._subtract(piece, above));
            if (!visible.length) return true;
        }

        const left = visible.reduce((sum, p) => sum + p.width * p.height, 0);
        return left / area < MIN_VISIBLE_FRACTION;
    }

    // Only something you could alt-tab to is a focus target. Desktop Icons NG
    // draws a desktop window per monitor, which is a window on the workspace
    // like any other and would otherwise be a candidate wherever the desktop
    // shows; the same goes for docks and for anything keeping itself out of
    // the window list. They still count as cover when they are on top.
    _isTarget(window) {
        const type = window.get_window_type();
        if (type === Meta.WindowType.DESKTOP || type === Meta.WindowType.DOCK)
            return false;
        return !window.is_skip_taskbar();
    }

    _getAllWindows(monitor) {
        const workspace = this._workspaceManager.get_active_workspace();
        const windows = workspace.list_windows();
        // Bottom-to-top, so anything after a window in the list is above it.
        const stack = global.display.sort_windows_by_stacking(
            windows.filter(w => w.is_hidden() === false)
        );
        return stack.filter(
            w =>
                w.get_monitor() === monitor &&
                this._isTarget(w) &&
                !this._isCovered(w, stack)
        );
    }

    _getActiveWindow() {
        const workspace = this._workspaceManager.get_active_workspace();
        const windows = workspace.list_windows();

        let focusedWindow = null;
        let focusedWindowRect = null;

        for (let window of windows) {
            if (window.has_focus()) {
                focusedWindow = window;
                focusedWindowRect = window.get_frame_rect();
                break;
            }
        }

        return {activeWindow: focusedWindow, activeRect: focusedWindowRect};
    }

    _bindShortcut() {
        this._keyFocusUpId = SCHEMA_FOCUS_UP;
        this._keyFocusDownId = SCHEMA_FOCUS_DOWN;
        this._keyFocusRightId = SCHEMA_FOCUS_RIGHT;
        this._keyFocusLeftId = SCHEMA_FOCUS_LEFT;

        Main.wm.addKeybinding(
            this._keyFocusUpId,
            this._settings,
            Meta.KeyBindingFlags.NONE,
            Shell.ActionMode.ALL,
            () => this.changeFocus(this._keyFocusUpId)
        );
        Main.wm.addKeybinding(
            this._keyFocusDownId,
            this._settings,
            Meta.KeyBindingFlags.NONE,
            Shell.ActionMode.ALL,
            () => this.changeFocus(this._keyFocusDownId)
        );
        Main.wm.addKeybinding(
            this._keyFocusRightId,
            this._settings,
            Meta.KeyBindingFlags.NONE,
            Shell.ActionMode.ALL,
            () => this.changeFocus(this._keyFocusRightId)
        );
        Main.wm.addKeybinding(
            this._keyFocusLeftId,
            this._settings,
            Meta.KeyBindingFlags.NONE,
            Shell.ActionMode.ALL,
            () => this.changeFocus(this._keyFocusLeftId)
        );
    }

    _unbindShortcut() {
        if (this._keyFocusUpId !== null)
            Main.wm.removeKeybinding(this._keyFocusUpId);
        if (this._keyFocusDownId !== null)
            Main.wm.removeKeybinding(this._keyFocusDownId);
        if (this._keyFocusRightId !== null)
            Main.wm.removeKeybinding(this._keyFocusRightId);
        if (this._keyFocusLeftId !== null)
            Main.wm.removeKeybinding(this._keyFocusLeftId);

        this._keyFocusUpId = null;
        this._keyFocusDownId = null;
        this._keyFocusRightId = null;
        this._keyFocusLeftId = null;
    }

    enable() {
        this._settings = this.getSettings(
            'org.gnome.shell.extensions.focus-changer'
        );
        this._bindShortcut();
    }

    disable() {
        this._unbindShortcut();
        this._settings = null;
        this._activeWindow = null;
    }
}
