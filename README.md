# Focus changer (patched fork)

A fork of [martinhjartmyr/gnome-shell-extension-focus-changer](https://github.com/martinhjartmyr/gnome-shell-extension-focus-changer),
carrying one fix that is not upstream yet: a window that is hidden behind the
windows above it is no longer a focus target, and `_getCenterY` returns the
actual centre of the rect. See `extension.js` and upstream issue #4.

Coverage is measured by area, not by containment: two half-tiles jointly hide a
maximised window behind them without either one containing it, so the rect of
each candidate has the rects above it subtracted, and less than
`MIN_VISIBLE_FRACTION` of its own area left visible means it is skipped. Desktop
and dock windows, and anything that keeps itself out of the window list, are not
targets either -- Desktop Icons NG draws a desktop window per monitor, which
would otherwise be a candidate wherever the desktop shows. One consequence worth
knowing: from a maximised window that is on top, directional focus does nothing,
because nothing else on that monitor is visible.

`node test/selection.mjs` runs `extension.js` against stubbed shell globals and
checks which window each direction picks, with no GNOME session involved. The
shell imports an extension exactly once per session, so without it every mistake
costs a logout to find.

The `uuid` on this branch is `focus-changer@listcrawler`, not
`focus-changer@heartmire`, so extensions.gnome.org cannot offer an update that
would overwrite the patch. The dconf schema id and path are deliberately
unchanged, so existing keybindings carry over. Enable only one of the two
extensions at a time: both register the same accelerators.

Installed by cloning this repository to
`~/.local/share/gnome-shell/extensions/focus-changer@listcrawler` and logging
out and back in. `schemas/gschemas.compiled` is committed, so no build step is
needed; after editing the gschema XML, run `glib-compile-schemas schemas/`.

The `skip-covered-windows` branch holds the fix alone, on top of upstream
`main`, with no uuid rename — that is the branch to open a pull request from.

Change focus between windows in all directions using your keyboard. The extension will first try to find a suitable window within the same monitor. If there is none, it will try to find one on the next monitor in that direction (in a multi-monitor setup).

## Default shortcuts:

```
<Ctrl><Super>+Left  = Focus left
<Ctrl><Super>+Down  = Focus down
<Ctrl><Super>+Up    = Focus up
<Ctrl><Super>+Right = Focus right
```

They can all be changed in the extension preferences.

Earlier versions used `<Super>+h/j/k/l`. Those clash with stock GNOME, where `<Super>+h` minimizes the window and `<Super>+l` locks the screen. Shortcuts you have customised are kept. If you prefer the old keys, set them again in the preferences.

## Installation

### Recommended:

Use the [GNOME Shell Extensions](https://extensions.gnome.org/extension/4627/focus-changer) website to
install and enable the latest version.

### Manual:

1.  Clone the repo:

```
git clone https://github.com/martinhjartmyr/gnome-shell-extension-focus-changer.git $HOME/.local/share/gnome-shell/extensions/focus-changer@heartmire
```

2. Restart GNOME, `ALT-F2` and run `r` to restart.

3. Enable the extension:

```
gnome-extensions enable focus-changer@heartmire
```

