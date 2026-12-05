# Cockpit Disk Usage Analyzer (Baobab)

A [Cockpit](https://cockpit-project.org/) Web GUI plugin inspired by [GNOME Baobab (Disk Usage Analyzer)](https://github.com/GNOME/baobab) and built following the [cockpit-project/starter-kit](https://github.com/cockpit-project/starter-kit) conventions.

## Features

- **Devices & Locations Overview**: Lists Home directory, Root (`/`), and all mounted filesystems (`df`) with capacity bars, filesystem types, and one-click scanning.
- **Custom Folder Scan**: Scan any arbitrary path on the server, with optional cross-filesystem traversal (`--one-file-system` toggle).
- **Interactive Rings Chart (Sunburst)**: Multi-ring concentric arc visualization modeled after Baobab's Rings Chart, with hover tooltips, breadcrumb/center-click navigation, and click-to-zoom.
- **Interactive Treemap**: Squarified treemap visualization with proportional blocks, nested folder framing, and synchronized selection with the directory tree.
- **Expandable Directory Tree View**: Sortable, searchable tree table showing each entry's name, size (with an inline usage % bar), item count, and last-modified date.
- **Safe Cleanup**: Delete selected files or folders with an explicit confirmation dialog showing the exact path and reclaimable size.
- **Export & Reporting**: Export a scan summary — for either the current (zoomed) view or the full scan — as a CSV spreadsheet, a detailed JSON document (metadata header plus the complete nested tree), or a print-ready PDF report that includes the folder/file listing and the Rings map.

## Installation Guide

New to Cockpit, or to Linux in general? No problem. This guide walks through the
whole process one step at a time. You don't need to understand every command — just
copy each one, press <kbd>Enter</kbd>, and wait for it to finish before moving on.

Everything happens in the **Terminal** (sometimes called the "command line" or
"shell"). On most systems you can open it from your applications menu by searching
for *Terminal*. A command that starts with `sudo` is asking for administrator
powers, so it will pause and ask for your password — this is normal. As you type the
password nothing appears on screen (no dots or stars); that's a privacy feature, not
a frozen computer. Type it and press <kbd>Enter</kbd>.

> **Which Linux am I on?** Most of the steps below come in two flavors. Use the
> **Fedora / RHEL / CentOS Stream** commands if your system uses the `dnf` package
> manager, and the **Debian / Ubuntu** commands if it uses `apt`. If you're not sure,
> try the `dnf` version first — if the terminal says `dnf: command not found`, use
> the `apt` version instead.

### Step 1 — Install and turn on Cockpit itself

This plugin is an *add-on* for Cockpit, so Cockpit has to be running first. If you
already use Cockpit (you log in to a page at `https://your-server:9090`), you can
skip to Step 2.

Install Cockpit:

```bash
# Fedora / RHEL / CentOS Stream
sudo dnf install cockpit

# Debian / Ubuntu
sudo apt install cockpit
```

Then switch it on and have it start automatically every time the machine boots:

```bash
sudo systemctl enable --now cockpit.socket
```

That's it — Cockpit is now listening in the background. We'll open it in a browser
at the very end.

### Step 2 — Install the tools that build the plugin

The plugin ships as source code, so we need a handful of standard developer tools to
turn it into something Cockpit can load. This command installs all of them at once:

```bash
# Fedora / RHEL / CentOS Stream
sudo dnf install git gettext nodejs npm make

# Debian / Ubuntu
sudo apt install git gettext nodejs npm make
```

What each one is for, in plain terms: **git** downloads the code, **nodejs** and
**npm** handle the JavaScript pieces, **make** runs the build steps for you, and
**gettext** supports translations.

### Step 3 — Download the plugin's code

This copies the project onto your computer and then moves you into its folder. (If
you already have the project folder — for example, you're reading this README from
inside it — you can skip the `git clone` line and just `cd` into it.)

```bash
git clone https://github.com/fresnostate-newl/cockpit-baobab.git
cd cockpit-baobab
```

From here on, every command assumes you're inside this `cockpit-baobab` folder.

### Step 4 — Download the plugin's building blocks

This fetches the JavaScript libraries the plugin is built from. It can take a minute
or two and will print a lot of text — that's expected. You'll need an internet
connection for this step.

```bash
npm install
```

### Step 5 — Build the plugin

Now we assemble everything into a ready-to-use form. This command also quietly pulls
a few shared files from the Cockpit project the first time you run it, so keep your
internet connection on.

```bash
make
```

When it finishes without an error, a new `dist/` folder has appeared containing the
finished plugin. 🎉

### Step 6 — Install it into Cockpit

Pick **one** of the two options below.

**Option A — Just for me (no password needed).** This is the gentlest choice and a
great way to try things out. It makes the plugin available only to *your* user
account, and doesn't touch the rest of the system:

```bash
make devel-install
```

Behind the scenes this links the freshly built `dist/` folder into
`~/.local/share/cockpit/baobab` (the `~` means your home folder). To remove it later,
run `make devel-uninstall`.

**Option B — For everyone on this machine (permanent).** Choose this if you want the
plugin to show up for every user who logs in to Cockpit, and to stay put like a
normal installed program. It needs administrator rights, so it starts with `sudo`:

```bash
sudo make install PREFIX=/usr/local
```

### Step 7 — Open Cockpit and find the plugin

You're done installing — now let's go look at it.

1. Open your web browser and go to **`https://localhost:9090`** if you're on the same
   computer, or **`https://your-server-address:9090`** if Cockpit is on another
   machine (replace `your-server-address` with its name or IP address).
2. Your browser will likely warn that the connection "is not private" or the
   certificate isn't trusted. This is expected for a fresh Cockpit install — it uses a
   self-signed certificate. Click **Advanced** and then **Proceed / Continue** to go
   ahead.
3. Log in with the **same username and password you use to sign in to the Linux
   machine** itself.
4. Look down the menu on the left for **Disk Usage Analyzer** and click it.

If you don't see it right away, do a full page reload (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>),
or log out of Cockpit and back in — new plugins sometimes appear only after a refresh.

That's everything. Welcome aboard, and happy disk-space hunting! 🌳

---

### Updating to a newer version

Already have it installed and want the latest changes? From inside the
`cockpit-baobab` folder:

```bash
git pull        # get the newest code
npm install     # grab any new building blocks
make            # rebuild
```

If you used **Option A**, the symlink means Cockpit picks up the rebuilt files
automatically — just reload the page. If you used **Option B**, run
`sudo make install PREFIX=/usr/local` once more.

### For packagers: building an RPM

If you maintain software for Fedora, RHEL, or CentOS Stream and would rather install
from a proper package, you can build an `.rpm`:

```bash
make rpm
```

The finished `.rpm` file is left in the project folder, ready to install with
`sudo dnf install ./cockpit-baobab-*.rpm`.

### For developers: code linting

If you're just installing the plugin you can ignore this section — `npm install`
already pulls in the right tools automatically. It matters only if you plan to run
the code linter (`npm run eslint`) while hacking on the source.

This project uses **ESLint 10 or newer**. ESLint 10 introduced the "flat" config
format, so the configuration lives in [`eslint.config.js`](eslint.config.js) rather
than the older `.eslintrc.json`. The exact versions are pinned in
[`package.json`](package.json), so you don't need to install ESLint yourself — just
make sure you've run `npm install` and you're good to go:

```bash
npm run eslint        # check the code
npm run eslint:fix    # check and auto-fix what it can
```
