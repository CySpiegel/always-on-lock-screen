# Always On Lock Screen

GNOME Shell 49 extension for Wayland. Keeps the normal lock screen visible and stops Mutter from putting the display into standby, suspend or off while the session is locked. It does not change your password requirements, idle settings, or system suspend policy. It does not run on the GDM login screen.

## Install for your user

Download `always-on@local.shell-extension.zip` from the [latest release](https://github.com/CySpiegel/always-on-lock-screen/releases/latest), not GitHub's “Source code” archive. If you cloned the repository, run `gnome-extensions pack --force .` first.

From the directory containing the extension ZIP, run:

    gnome-extensions install ./always-on@local.shell-extension.zip

Save your work, log out of GNOME and sign back in. Enable **Always On Lock Screen** in Extensions or run:

    gnome-extensions enable always-on@local
    gnome-extensions info always-on@local

Check that the extension is active before relying on it. For the first test, save your work first, press Super+L and wait at least a minute. The lock screen should remain visible. No reboot or changes to system services are required.

## Update an existing installation

    gnome-extensions install --force ./always-on@local.shell-extension.zip

Log out of GNOME and back in to load the new code. Check `gnome-extensions info always-on@local` for version 2 and `State: ACTIVE`. Toggling the extension in the current session does not reload its JavaScript.

## Limits

Mutter applies a power-off request before broadcasting its D-Bus property change. Waking the monitor in response can already be too late for a DisplayPort link that fails to reconnect. This extension instead temporarily blocks Mutter's internal power-save handler during lock, restoring it on unlock, disable, or when preparing for system sleep. GNOME's own lock and authentication logic stays in place. While locked, the manual and idle blanking overlays stay transparent from the first frame. The normal lock-screen slide animation and desktop animations are unchanged.

This uses private Mutter and Shell interfaces, tested with GNOME Shell 49.5 and Mutter 49.4 on a virtual display. Recheck it after upgrades. It cannot prevent the monitor's own sleep timer, physical cable issues, GPU driver faults or the computer going to sleep. Keeping the monitor on increases power use.

## Disable or remove

    gnome-extensions disable always-on@local
    gnome-extensions uninstall always-on@local

## Rebuild from source

    gnome-extensions pack --force .
