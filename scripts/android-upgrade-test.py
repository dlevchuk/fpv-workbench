"""Verify signed APK replacement retains and displays SQLite data on a disposable CI emulator."""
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
    raw = Path(__file__).resolve().parent.parent.joinpath('tests/fixtures/android-upgrade.json').read_text().strip()
    json.loads(raw)
    places = '[{"id":"upgrade-field","name":"Test field","latitude":50.0,"longitude":30.0}]'
    with tempfile.TemporaryDirectory() as temp:
        db = Path(temp) / 'seed.db'
        with sqlite3.connect(db) as connection:
            connection.execute('CREATE TABLE documents (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)')
            connection.executemany('INSERT INTO documents VALUES (?,?)', [(KEY, raw), (PLACES, places)])
            connection.execute('PRAGMA user_version = 1')
        adb('shell', 'run-as', PACKAGE, 'mkdir', '-p', 'databases')
        adb('shell', '-T', 'run-as', PACKAGE, 'dd', 'of=databases/fpv-workbench.db', input=db.read_bytes())
        # No uninstall or clear-data between these two installs.
        adb('install', '-r', sys.argv[2])
        adb('shell', 'am', 'start', '-W', '-n', PACKAGE + '/.MainActivity')
        for attempt in range(30):
            adb('shell', 'uiautomator', 'dump', '/sdcard/upgrade-window.xml')
            ui = adb('exec-out', 'cat', '/sdcard/upgrade-window.xml').decode()
            if 'Upgrade verification' in ui:
                break
            time.sleep(1)
        else:
            raise AssertionError('Updated app did not display the preserved owner profile.')
        adb('shell', 'am', 'force-stop', PACKAGE)
        db.write_bytes(adb('exec-out', 'run-as', PACKAGE, 'cat', 'databases/fpv-workbench.db'))
        with sqlite3.connect(db) as connection:
            actual = dict(connection.execute('SELECT key,value FROM documents'))
        assert actual.get('backup:' + KEY) == raw, 'Pre-migration backup must preserve the exact previous document.'
        migrated = json.loads(actual[KEY]); original = json.loads(raw)
        assert migrated['version'] == 3
        assert migrated['profile'] == original['profile']
        assert actual[PLACES] == places
        for before, after in zip(original['drones'], migrated['drones']):
            for field in ('id', 'name', 'snapshots', 'flights', 'createdAt', 'updatedAt'):
                assert after[field] == before[field], 'Migration changed historical data: ' + field
            for note in before['noteCommits']:
                assert note in after['noteCommits']
        assert len(migrated['drones']) == len(original['drones'])
    print('PASS: signed APK update displays and preserves profile, drone, CLI, notes, flight journal and places.')


if __name__ == '__main__':
    main()
