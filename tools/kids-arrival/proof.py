"""Run only on a disposable Android 14 emulator with the synthetic TEST APK."""

import json
from pathlib import Path
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

PACKAGE = 'org.championlife.kids'
APK, OUTPUT = map(Path, sys.argv[1:])
OUTPUT.mkdir(parents=True, exist_ok=True)
started = time.monotonic()
events = []
case = 'setup'


def record(action, **details):
    event = dict(seconds=round(time.monotonic() - started, 2), case=case, action=action, **details)
    print(json.dumps(event), flush=True)
    events.append(event)
    (OUTPUT / 'arrival.json').write_text(json.dumps(events, indent=2) + '\n')


def adb(*args, timeout=90, check=True):
    result = subprocess.run(['adb', *args], capture_output=True, timeout=timeout)
    if check and result.returncode:
        raise RuntimeError(f'adb {args[0]} failed: {(result.stderr or result.stdout).decode()[:250]}')
    return result.stdout


def shell(*args, **options):
    return adb('shell', *args, **options).decode().strip()


def wait(label, check, timeout=150):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = check()
        if value:
            return value
        time.sleep(1)
    raise RuntimeError('Timed out waiting for ' + label)


def picture(name):
    file = OUTPUT / f'{case}-{name}.png'
    data = adb('exec-out', 'screencap', '-p')
    if not data.startswith(b'\x89PNG'):
        raise RuntimeError('Screenshot failed')
    file.write_bytes(data)
    return file.name


def find(text):
    # Read just this test device's visible controls. Never save a screen dump.
    path = '/data/local/tmp/kids-test.xml'
    if 'dumped' not in shell('uiautomator', 'dump', path, check=False).lower():
        return None
    tree = ET.fromstring(adb('exec-out', 'cat', path))
    for node in tree.iter('node'):
        if not any(text.lower() in node.get(field, '').lower() for field in ['text', 'content-desc']):
            continue
        bounds = re.findall(r'\d+', node.get('bounds', ''))
        if len(bounds) == 4:
            x1, y1, x2, y2 = map(int, bounds)
            if x2 > x1 and y2 > y1:
                return str((x1 + x2) // 2), str((y1 + y2) // 2)
    return None


def locate(text):
    for attempt in range(12):
        point = find(text)
        if point:
            return point
        if attempt in (4, 8) and 'arrival alerts' in text:
            shell('input', 'swipe', '350', '950', '350', '570', '400')
        time.sleep(1)
    raise RuntimeError('Missing on screen: ' + text)



def process():
    return shell('pidof', '-s', PACKAGE, check=False)


def foreground():
    active = shell('dumpsys', 'activity', 'activities')
    return next((line for line in active.splitlines() if 'ResumedActivity' in line and 'ActivityRecord' in line), '')


def posted():
    notices = shell('cmd', 'notification', 'list')
    return [line for line in notices.splitlines() if f'|{PACKAGE}|' in line]


def require(condition, reason):
    if not condition:
        raise RuntimeError(reason)


def move(inside):
    # Supply only a location fix. The Android framework evaluates the boundary
    # and delivers the system broadcast. The test never invokes the receiver.
    point = '0.0,0.0' if inside else '0.02,0.0'
    shell('cmd', 'location', 'providers', 'set-test-provider-location', 'fused',
          '--location', point, '--accuracy', '5')


def run(closed):
    global case
    case = 'closed' if closed else 'background'
    if shell('pm', 'path', PACKAGE, check=False).startswith('package:'):
        require('Success' in adb('uninstall', PACKAGE).decode(), 'Uninstall failed')
    require('Success' in adb('install', str(APK), timeout=180).decode(), 'Install failed')
    for permission in ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'ACCESS_BACKGROUND_LOCATION',
                       'POST_NOTIFICATIONS']:
        shell('pm', 'grant', PACKAGE, 'android.permission.' + permission)
    move(False)
    shell('am', 'start', '-n', PACKAGE + '/.MainActivity')
    enable = locate('Turn on arrival alerts')
    record('Opened the synthetic parent page with Android test permissions granted.',
           shot=picture('parent'))
    shell('input', 'tap', *enable)
    locate('Turn off arrival alerts')
    move(False)
    pid = process()
    require(pid and PACKAGE in foreground(), 'Parent app did not remain in front')
    record('Enabled alerts on the phone outside the campus.', pid=pid, shot=picture('enabled'))
    shell('input', 'keyevent', 'HOME')
    wait('Android home screen', lambda: foreground() and PACKAGE not in foreground())
    if closed:
        # A normal process exit leaves pending intents alive. Force-stop would
        # disable delivery, so do not use it to model a closed app.
        def exited():
            shell('am', 'kill', PACKAGE)
            return not process()
        wait('app process to exit', exited)
    move(False)
    time.sleep(3)
    before = process()
    require((not before) if closed else (before == pid), 'Unexpected process state before entry')
    require(not posted(), 'Unexpected notification outside campus')
    record('Outside the campus. No alert. The activity is in the background.',
           pid=before or None, alive=bool(before), shot=picture('outside'))
    entered = time.monotonic()
    move(True)
    def check_entry():
        if not posted():
            move(True)
        return posted()
    wait('Android to post the arrival notification', check_entry, 90)
    require(len(posted()) == 1, 'Expected exactly one alert')
    require(PACKAGE not in foreground(), 'App opened without tapping the alert')
    record('Android posted one alert after the simulated campus entry.',
           latency=round(time.monotonic() - entered, 2), pid=process() or None)
    shell('cmd', 'statusbar', 'expand-notifications')
    tap = locate('Nearby check-in')
    record('Found the nearby alert in the Android notification shade.', shot=picture('notification'))
    shell('input', 'tap', *tap)
    locate('near Synthetic Kids Church')
    require(PACKAGE in foreground(), 'The alert did not bring the parent page forward')
    record('Tapping the notification opened the signed-in nearby prompt.', shot=picture('opened'))
    wait('Android to dismiss the tapped alert', lambda: not posted())


def main():
    require(APK.is_file(), 'TEST APK missing')
    wait('Android startup', lambda: shell('getprop', 'sys.boot_completed', check=False) == '1', 1200)
    require(shell('getprop', 'ro.kernel.qemu') == '1' and shell('getprop', 'ro.build.version.sdk') == '34',
            'This proof requires a disposable API 34 emulator')
    shell('input', 'keyevent', 'KEYCODE_WAKEUP')
    shell('wm', 'dismiss-keyguard')
    shell('cmd', 'location', 'set-location-enabled', 'true')
    shell('settings', 'put', 'global', 'location_background_throttle_proximity_alert_interval_ms', '1000')
    shell('appops', 'set', 'com.android.shell', 'android:mock_location', 'allow')
    shell('cmd', 'location', 'providers', 'add-test-provider', 'fused')
    try:
        shell('cmd', 'location', 'providers', 'set-test-provider-enabled', 'fused', 'true')
        record('Android 14 emulator ready with test permissions. GPS input is simulated.')
        run(False)
        run(True)
        record('Both Android arrival walks passed.')
    except Exception as error:
        print('Test app state', process(), 'foreground', PACKAGE in foreground(), flush=True)
        record('Test stopped.', reason=str(error), shot=picture('failure'))
        raise
    finally:
        shell('cmd', 'location', 'providers', 'remove-test-provider', 'fused', check=False)
        shell('appops', 'set', 'com.android.shell', 'android:mock_location', 'default', check=False)


if __name__ == '__main__':
    main()
