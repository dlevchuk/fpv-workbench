"""Verify an in-place signed upgrade and data persistence on a disposable CI emulator."""
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import time

PACKAGE = 'com.dlevchuk.fpvworkbench'
KEY = 'betaflight-vault:v1'
PLACES = 'fpv-weather-places:v1'


def run(*args, **kwargs):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, **kwargs).stdout


def main():
    if os.environ.get('CI') != 'true' or len(sys.argv) != 3:
        raise SystemExit('Only disposable CI emulators are supported; supply baseline and update APKs.')
    devices = run('adb', 'devices').decode().splitlines()[1:]
    serials = [line.split()[0] for line in devices if line.endswith('\tdevice')]
    if len(serials) != 1 or not serials[0].startswith('emulator-'):
        raise SystemExit('Refusing to modify a physical device or ambiguous device set.')
    serial = serials[0]

    def adb(*args, **kwargs):
        return run('adb', '-s', serial, *args, **kwargs)

    if adb('shell', 'getprop', 'ro.kernel.qemu').strip() != b'1':
        raise SystemExit('Refusing to modify a non-emulator device.')
    # This disposable emulator previously held the differently signed debug test app.
    installed = adb('shell', 'pm', 'list', 'packages', PACKAGE)
    if ('package:' + PACKAGE).encode() in installed:
        adb('uninstall', PACKAGE)
    adb('install', sys.argv[1])
    adb('shell', 'am', 'start', '-W', '-n', PACKAGE + '/.MainActivity')
    adb('shell', 'am', 'force-stop', PACKAGE)
    raw = json.dumps({'version': 3, 'profile': {'name': 'Upgrade fixture', 'priorSimulatorSeconds': 3600}, 'drones': []})
    places = '[{"id":"upgrade-field","name":"Test field","latitude":50.0,"longitude":30.0}]'
    with tempfile.TemporaryDirectory() as temp:
        db = Path(temp) / 'seed.db'
        with sqlite3.connect(db) as connection:
            connection.execute('CREATE TABLE documents (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)')
            connection.executemany('INSERT INTO documents VALUES (?,?)', [(KEY, raw), (PLACES, places)])
            connection.execute('PRAGMA user_version = 1')
        adb('shell', 'run-as', PACKAGE, 'mkdir', '-p', 'databases')
        adb('shell', '-T', 'run-as', PACKAGE, 'dd', 'of=databases/fpv-workbench.db', input=db.read_bytes())
        # Upgrade in place; deleting or replacing the package would lose the seeded documents.
        assert b'Success' in adb('install', '-r', sys.argv[2])
        adb('shell', 'am', 'start', '-W', '-n', PACKAGE + '/.MainActivity')
        def wait_for_screen(*labels):
            path = '/sdcard/upgrade-window.xml'
            deadline = time.monotonic() + 45
            last_error = None
            while time.monotonic() < deadline:
                try:
                    adb('shell', 'rm', '-f', path, timeout=6)
                    adb('shell', 'uiautomator', 'dump', path, timeout=12, stderr=subprocess.DEVNULL)
                    ui = adb('exec-out', 'cat', path, timeout=6).decode()
                    if any(label in ui for label in labels):
                        return
                except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
                    # UIAutomator can exit while the cold-start window is still changing.
                    last_error = error
                time.sleep(1)
            raise AssertionError('Expected Android screen did not open: ' + '/'.join(labels)) from last_error

        wait_for_screen('Дрони', 'Drones')
        adb('shell', 'am', 'force-stop', PACKAGE)
        shortcut_base = PACKAGE + '://shortcut/'
        # Explicit intents match those supplied by the launcher and widget.
        adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW',
            '-d', shortcut_base + 'record-simulator', '-n', PACKAGE + '/.MainActivity')
        wait_for_screen('Нове тренування', 'New training session')
        adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW',
            '-d', shortcut_base + 'last-drone', '-n', PACKAGE + '/.MainActivity')
        wait_for_screen('Дрони', 'Drones')
        adb('shell', 'am', 'force-stop', PACKAGE)
        db.write_bytes(adb('exec-out', 'run-as', PACKAGE, 'cat', 'databases/fpv-workbench.db'))
        with sqlite3.connect(db) as connection:
            actual = dict(connection.execute('SELECT key,value FROM documents'))
        assert actual[KEY] == raw, 'Startup changed the current-schema document.'
        assert actual[PLACES] == places

    print('PASS: signed in-place update routes native shortcuts and preserves simulator history, SQLite data and saved places.')


if __name__ == '__main__':
    main()
