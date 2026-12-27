T=.github/update-test; mkdir -p out
adb reverse tcp:8099 tcp:8099
(cd serve && python3 ../$T/serve.py >/dev/null 2>&1 </dev/null &) ; sleep 1
adb install v1.apk
adb shell am start -n com.varunchopra.fourfoldchess/.MainActivity
sleep 25
(adb shell screenrecord --bit-rate 12000000 --time-limit 170 /sdcard/v.mp4 >/dev/null 2>&1 </dev/null &)
pid=$(adb shell pidof com.varunchopra.fourfoldchess); adb forward tcp:9222 localabstract:webview_devtools_remote_$pid
timeout 100 node $T/drive.mjs 9222 '^Install' out/android; 
tap() { # tap the button whose text matches $1
  for i in $(seq 12); do adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull /sdcard/u.xml u.xml >/dev/null 2>&1
    b=$(python3 -c "
import re,sys
for n in re.findall(r'<node [^>]*>',open('u.xml').read()):
    t=re.search(r' text=\"([^\"]*)\"',n).group(1); d=re.search(r'content-desc=\"([^\"]*)\"',n).group(1)
    if re.fullmatch(sys.argv[1],t or d,re.I):
        x=list(map(int,re.findall(r'\d+',re.search(r'bounds=\"([^\"]*)\"',n).group(1)))); print((x[0]+x[2])//2,(x[1]+x[3])//2); break
" "$1"); [ -n "$b" ] && { echo "tap $1 at $b"; adb shell input tap $b; return 0; }; sleep 1; done
  echo "NO BUTTON $1"; grep -o ' text="[^"]*"' u.xml | sort -u; return 1; }
shot() { echo "$1: $(adb shell dumpsys window | grep mCurrentFocus)"; adb exec-out screencap -p > out/$1.png; }
sleep 2; shot 1-after-tap
tap Settings; sleep 3; shot 2-settings
tap 'Allow from this source'; sleep 2; shot 3-allowed
tap 'Update|Install' || { adb shell am start -n com.varunchopra.fourfoldchess/.MainActivity; sleep 15; shot 4b; }
sleep 12; shot 5-updated
tap Open; sleep 22; shot 6-opened
adb forward tcp:9333 localabstract:webview_devtools_remote_$(adb shell pidof com.varunchopra.fourfoldchess)
node -e "fetch('http://127.0.0.1:9333/json').then(r=>r.json()).then(p=>{const w=new WebSocket(p[0].webSocketDebuggerUrl);w.onopen=()=>w.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:'JSON.stringify([FF.state().past,document.getElementById(\\'say\\').textContent,document.getElementById(\\'upd\\').hidden])'}}));w.onmessage=m=>{console.log('AFTER '+JSON.parse(m.data).result.result.value);process.exit()}})"
adb shell dumpsys package com.varunchopra.fourfoldchess | grep -E 'versionCode|versionName|lastUpdate' | tee out/version.txt
adb logcat -d | grep -iE 'Updater|PackageInstaller|Capacitor' | tail -80 > out/log.txt
adb shell pkill -2 screenrecord; sleep 4; adb pull /sdcard/v.mp4 out/v.mp4
pkill -f serve.py
grep -q versionName=1.0.99 out/version.txt
