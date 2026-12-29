#!/bin/bash
# Taps every button on Home and in Everything, plus the new market line, on an emulator. Output: out/ (screens + results.tsv).
set -x
cd "$(dirname "$0")"; OUT=$GITHUB_WORKSPACE/out; mkdir -p $OUT/shots; APK=$1
node mock.js > $OUT/mock.log 2>&1 &
sleep 1
adb install -r -g "$APK" >/dev/null 2>&1 || adb install -r "$APK"
PKG=com.oenod.app
adb shell settings put global hide_error_dialogs 1; adb shell settings put secure anr_show_background 0
exec </dev/null
shot(){ adb exec-out screencap -p > $OUT/shots/$1.png; }
dump(){ rm -f u.xml; adb shell rm -f /sdcard/u.xml; adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull /sdcard/u.xml u.xml >/dev/null 2>&1; }
find1(){ dump; python3 ui.py u.xml "$1" $2; }
tap(){ for i in 1 2 3; do P=$(find1 "$1" $2) && { adb shell input tap $P; return 0; }; sleep 2; done; return 1; }
has(){ dump; python3 ui.py u.xml "$1" >/dev/null; }
up(){ adb shell input swipe 540 1800 540 900 350; sleep 1; }
down(){ adb shell input swipe 540 700 540 1900 300; sleep 1; }
alive(){ adb shell pidof $PKG >/dev/null && adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity" | grep -q $PKG; }
crashes(){ adb logcat -d | grep -cE "FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)"; }
clear_noise(){ adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1; export EXACT=1; for i in 1 2 3 4 5 6; do if has "Wait"; then tap "Wait"; elif has "Allow"; then tap "Allow"; elif has "Not now"; then tap "Not now"; else break; fi; sleep 3; done; unset EXACT; }
gohome(){ EXACT=1 tap "Home" || adb shell input tap 125 2240; sleep 4; for k in 1 2 3; do down; done; }
launch(){ adb shell am force-stop $PKG; adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 14; clear_noise; gohome; }
echo -e "where\tbutton\tresult\tshot" > $OUT/results.tsv
vidtest(){
  # 5.4 pbvc1: Video on the in-call screen (sample call via oenod://call?demo=1)
  c0=$(crashes)
  adb logcat -c; for k in 1 2 3; do [ $k = 1 ] || launch; adb shell am start -W -a android.intent.action.VIEW -d "oenod://call?demo=1" -n $PKG/.MainActivityDefault >/dev/null 2>&1; sleep 6; shot 69-call-$k; dump; cp u.xml $OUT/shots/69-call-$k.xml; sleep 4; has "End call" && break; done; shot 70-call; adb logcat -d | grep -E "ReactNativeJS|FATAL|expo-router|ActivityTaskManager.*oenod|\[nav\]" | tail -80 > $OUT/logcat-call.txt
  if tap "Turn into video call"; then sleep 4; shot 71-video-sheet; dump; cp u.xml $OUT/shots/71-video-sheet.xml
    has "Start video call" && has "(587)" && res video "Sheet with masked number" ok 71-video-sheet || res video "Sheet with masked number" FAIL 71-video-sheet
    tap "Start video call"; sleep 8; shot 72-video-room
    grep -q '^VIDEO START.*"text":true' $OUT/mock.log && res video "Start sends text:true" ok 72-video-room || res video "Start sends text:true" FAIL 72-video-room
    grep -q '^MC1 FIND' $OUT/mock.log && res video "Opens the Meet room" ok 72-video-room || res video "Opens the Meet room" FAIL 72-video-room
    adb shell input keyevent 4; sleep 3; adb shell input keyevent 4; sleep 2; has "End call" || { adb shell am start -W -a android.intent.action.VIEW -d "oenod://call?demo=1" -n $PKG/.MainActivityDefault >/dev/null 2>&1; sleep 6; }
    has "Turn into video call" && tap "Turn into video call"; sleep 8; shot 73-video-joined; dump; cp u.xml $OUT/shots/73-video-joined.xml
    has "Dana joined" && res video "Shows joined + Hang up" ok 73-video-joined || res video "Shows joined + Hang up" FAIL 73-video-joined
    [ "$(crashes)" = "$c0" ] && alive && res video "No crash" ok - || res video "No crash" CRASH -
  else res video "Video button" "NOT FOUND" 70-call; fi
}

res(){ echo -e "$1\t$2\t$3\t$4" >> $OUT/results.tsv; }
if [ -n "$VIDONLY" ]; then launch; vidtest; exit 0; fi

# 5.1 native screens (N51=1): open each by link, check the main parts, tap the main buttons.
if [ -n "$SCAN" ]; then
  launch; for k in 1 2 3; do has "All tools" && break; up; done; tap "All tools"; sleep 4
  for k in $(seq 1 16); do EXACT=1 YMIN=520 YMAX=1880 has "OENOD Scan" && break; adb shell input swipe 540 1700 540 1150 400; sleep 1; done
  c0=$(crashes); EXACT=1 YMIN=520 YMAX=1880 tap "OENOD Scan"; sleep 6; shot 20-scan-home; dump; cp u.xml $OUT/shots/20-scan-home.xml
  alive && [ "$(crashes)" = "$c0" ] && res scan "Open OENOD Scan" ok 20-scan-home || res scan "Open OENOD Scan" CRASH 20-scan-home
  for m in "Receipt" "Document"; do EXACT=1 tap "$m" && sleep 1; done; shot 21-scan-modes
  EXACT=1 tap "Receipt"; sleep 1; shot 21-scan-modes
  c0=$(crashes); if tap "Scan a receipt"; then sleep 12; shot 22-scanner; dump; cp u.xml $OUT/shots/22-scanner.xml
    EXACT=1 has "OK" && { EXACT=1 tap "OK"; sleep 2; }
    for i in 1 2; do tap "Take picture" && sleep 4; done; shot 23-camera
    EXACT=1 tap "Done (2)" || tap "Done"; sleep 5; shot 23b-edit; dump; cp u.xml $OUT/shots/23b-edit.xml
    has "Your scan" && res scan "Editor opens after scan" ok 23b-edit || res scan "Editor opens after scan" FAIL 23b-edit
    c0=$(crashes); tap "Rotate"; sleep 4; shot 23c-rotated; alive && [ "$(crashes)" = "$c0" ] && res scan "Rotate page" ok 23c-rotated || res scan "Rotate page" CRASH 23c-rotated
    tap "Move right"; sleep 2; dump; has "Page 2 / 2" && res scan "Move page right" ok 23d-moved || res scan "Move page right" FAIL 23d-moved; shot 23d-moved
    tap "Remove"; sleep 2; dump; has "Check it, then tap Next" && res scan "Remove page" ok 23e-removed || res scan "Remove page" FAIL 23e-removed; shot 23e-removed
    EXACT=1 tap "Next"; sleep 4; shot 24-save-step; dump; cp u.xml $OUT/shots/24-save-step.xml
    has "How do you want to save it?" && res scan "Fallback camera -> save step" ok 24-save-step || res scan "Fallback camera -> save step" FAIL 24-save-step
    for k in 1 2 3 4; do up; done; shot 25-save-bottom
    P=$(EXACT=1 YMIN=1500 python3 ui.py u.xml x 2>/dev/null); dump; P=$(EXACT=1 YMIN=1400 python3 ui.py u.xml "Save + add expense") && adb shell input tap $P; sleep 25; shot 26-saved; dump; cp u.xml $OUT/shots/26-saved.xml
    grep -q "SCAN UPLOAD.*\"ok\":true" $OUT/mock.log && res scan "Upload PDF+thumb+page1" ok 26-saved || res scan "Upload" FAIL 26-saved
    dump; cp u.xml $OUT/shots/26-saved.xml; has "Where should this go?" && res bill "Scan asks where it goes" ok 26-saved || res bill "Scan asks where it goes" FAIL 26-saved
    EXACT=1 tap "Books only"; sleep 3; shot 26b-books
    has "Check the expense" && res scan "Ava fills the expense" ok 26b-books || res scan "Ava fills the expense" FAIL 26b-books
    for k in 1 2 3 4 5; do up; done; shot 27-expense
    tap "Add expense"; sleep 6; shot 28-expense-added
    grep -q "^EXPENSE" $OUT/mock.log && res scan "Add expense" ok 28-expense-added || res scan "Add expense" FAIL 28-expense-added
    [ "$(crashes)" = "$c0" ] && alive && res scan "No crash in the whole flow" ok - || res scan "No crash" CRASH -
  else res scan "Scan a receipt" "NOT FOUND" -; fi
  # 5.3 bpi1: Inventory > Snap a bill -> where -> lines -> Approve all -> done; then the same bill again -> 409 -> Stock only
  c0=$(crashes)
  for k in 1 2 3; do adb shell am start -W -a android.intent.action.VIEW -d "oenod://inventory" $PKG >/dev/null 2>&1; sleep 8; clear_noise; has "Snap a bill" && break; launch; sleep 4; done; shot 60-inventory
  if tap "Snap a bill"; then sleep 4; shot 61-billsnap; has "Take a photo of the bill" && res bill "Open Snap a bill" ok 61-billsnap || res bill "Open Snap a bill" FAIL 61-billsnap
    snapbill(){ tap "Take a photo of the bill"; sleep 10; EXACT=1 has "OK" && { EXACT=1 tap "OK"; sleep 2; }; tap "Take picture"; sleep 4; EXACT=1 tap "Done (1)" || tap "Done"; sleep 12; }
    snapbill; shot 62-bill-where; dump; cp u.xml $OUT/shots/62-bill-where.xml
    grep -q "^BILL READ" $OUT/mock.log && res bill "Photo sent to OENOD AI" ok 62-bill-where || res bill "Photo sent to OENOD AI" FAIL 62-bill-where
    has "Where should this go?" && ! has "Approve all" && res bill "Asks where first, nothing filed" ok 62-bill-where || res bill "Asks where first, nothing filed" FAIL 62-bill-where
    tap "Stock and books"; sleep 3; shot 63-bill-review; dump; cp u.xml $OUT/shots/63-bill-review.xml
    has "Sysco Edmonton" && res bill "Bill fields filled" ok 63-bill-review || res bill "Bill fields filled" FAIL 63-bill-review
    for k in 1 2 3; do has "MILK 2% 4L" && break; up; done; shot 64-bill-lines; has "Milk 4L" && res bill "Lines matched to items" ok 64-bill-lines || res bill "Lines matched to items" FAIL 64-bill-lines
    for k in 1 2 3 4 5 6; do has "Approve all" && break; up; done; tap "Approve all"; sleep 5; shot 65-bill-done; dump; cp u.xml $OUT/shots/65-bill-done.xml
    grep -q 'BILL APPLY.*"where":"both"' $OUT/mock.log && grep -q 'BILL APPLY.*"product_id":31' $OUT/mock.log && res bill "Approve all sends stock + bill" ok 65-bill-done || res bill "Approve all sends stock + bill" FAIL 65-bill-done
    has "2 items added to stock" && res bill "Done screen" ok 65-bill-done || res bill "Done screen" FAIL 65-bill-done
    tap "Snap another bill"; sleep 4; snapbill; shot 66-bill2; tap "Books only"; sleep 3; for k in 1 2 3 4; do has "Add to my books" && break; up; done; tap "Add to my books"; sleep 4; shot 67-bill-409; dump; cp u.xml $OUT/shots/67-bill-409.xml
    has "already in your books" && res bill "Same bill twice -> warning" ok 67-bill-409 || res bill "Same bill twice -> warning" FAIL 67-bill-409
    EXACT=1 tap "STOCK ONLY" || EXACT=1 tap "Stock only"; sleep 4; shot 68-bill-stock
    grep -q 'BILL APPLY.*"where":"stock"' $OUT/mock.log && res bill "Offer Stock only after 409" ok 68-bill-stock || res bill "Offer Stock only after 409" FAIL 68-bill-stock
    [ "$(crashes)" = "$c0" ] && alive && res bill "No crash" ok - || res bill "No crash" CRASH -
  else res bill "Snap a bill button" "NOT FOUND" 60-inventory; fi
  vidtest
  adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS|DocumentScanner|mlkit" | tail -200 > $OUT/logcat-scan.txt
  exit 0
fi

if [ -n "$N51" ]; then
  adb logcat -c
  launch; sleep 6
  go(){ for k in 1 2 3; do adb shell am start -W -a android.intent.action.VIEW -d "oenod://$1" $PKG >/dev/null 2>&1; sleep 8; clear_noise; has "$2" && return 0; launch; sleep 4; done; return 1; }
  chk(){ has "$2" && res n51 "$1" ok $3 || res n51 "$1" FAIL $3; }
  if go pulse "Profit Pulse"; then shot 95-pulse; chk "Pulse: profit hero" "Profit so far" 95-pulse; chk "Pulse: losing-hour card" "losing money" 95-pulse
    if tap "Offer to leave early"; then sleep 2; shot 95b-pulse-ask; chk "Pulse: leave early asks first" "Nobody is clocked out" 95b-pulse-ask; EXACT=1 tap "Send"; sleep 3; shot 95c-pulse-sent; chk "Pulse: message sent" "sent" 95c-pulse-sent; tap "OK"; fi
    for k in 1 2; do adb shell input swipe 540 1700 540 900 400; sleep 1; done; shot 95d-pulse-hours; chk "Pulse: hour by hour" "Hour by hour" 95d-pulse-hours
  else res n51 "Profit Pulse opens" FAIL 95-pulse; fi
  if go briefing "Morning briefing"; then sleep 3; shot 96-brief; chk "Briefing: yesterday" "Sales yesterday" 96-brief; chk "Briefing: Ava points" "Two invoices" 96-brief
    for k in 1 2; do adb shell input swipe 540 1700 540 900 400; sleep 1; done; shot 96b-brief; chk "Briefing: today's team" "Maya C." 96b-brief
  else res n51 "Briefing opens" FAIL 96-brief; fi
  if go checklists "Opening"; then shot 97-check; chk "Checklists: list" "Closing" 97-check
    if tap "Opening"; then sleep 3; shot 97b-run; chk "Checklists: items" "Count the till" 97b-run; tap "Count the till"; sleep 3; shot 97c-ticked; chk "Checklists: tick" "2 of 3 done" 97c-ticked; tap "Close"; sleep 2; fi
  else res n51 "Checklists open" FAIL 97-check; fi
  if go livemap "Live map"; then shot 98-live; chk "Live map: at the shop" "Main shop" 98-live; chk "Live map: off site person" "Away from your places" 98-live; chk "Live map: on break" "On break" 98-live
  else res n51 "Live map opens" FAIL 98-live; fi
  if go coldwatch "Cold watch"; then shot 99-cold; chk "Cold watch: too warm" "Too warm" 99-cold; chk "Cold watch: alert" "Alerts to handle" 99-cold
    if EXACT=1 tap "Handle"; then sleep 2; adb shell input text "Door%swas%sopen"; sleep 1; shot 99b-handle; tap "Save to the food-safety log"; sleep 3; shot 99c-handled; has "Mark as handled" && res n51 "Cold watch: handle alert" FAIL 99c-handled || res n51 "Cold watch: handle alert" ok 99c-handled; fi
    if tap "Chest freezer"; then sleep 2; shot 99d-unit; chk "Cold watch: unit details" "Safe range" 99d-unit; tap "Close"; fi
  else res n51 "Cold watch opens" FAIL 99-cold; fi
  typein(){ P=$(find1 x android.widget.EditText) && adb shell input tap $P && sleep 1 && adb shell input text "$1" && sleep 1 && adb shell input keyevent 111; }
  # Text marketing
  if go smsclub "People in your text club"; then shot 101-sms-home; res n51 "Text marketing: club numbers" ok 101-sms-home
    if tap "Write with Ava"; then sleep 3; typein "Lattes%son%sFriday"; tap "Write it"; sleep 4; shot 101b-sms-draft; chk "Text marketing: Ava writes the text" "Reply STOP" 101b-sms-draft
      up; tap "Everyone in this group agreed to get texts"; sleep 1; up; EXACT=1 tap "Send now"; sleep 2; shot 101c-sms-ask; chk "Text marketing: Send asks first" "Send this text now?" 101c-sms-ask
      EXACT=1 tap "Send"; sleep 3; shot 101d-sms-sent; chk "Text marketing: sent" "Sending now" 101d-sms-sent; EXACT=1 tap "OK"; sleep 2; fi
    for k in 1 2 3 4; do down; done; if EXACT=1 tap "Campaigns"; then sleep 3; tap "Friday lattes"; sleep 3; shot 101e-sms-camp; chk "Text marketing: campaign results" "Bought within 7 days" 101e-sms-camp; adb shell input keyevent 4; sleep 2; fi
    for k in 1 2 3; do down; done; if EXACT=1 tap "People"; then sleep 3; shot 101f-sms-people; chk "Text marketing: people list" "Sara" 101f-sms-people; fi
  else shot 101-sms-home; res n51 "Text marketing: club numbers" FAIL 101-sms-home; fi
  # Email marketing
  if go emailclub "People in your email club"; then shot 102-email-home; res n51 "Email marketing: club numbers" ok 102-email-home
    if tap "Write with Ava"; then sleep 3; typein "Holiday%smenu%semail"; tap "Write it"; sleep 6; shot 102b-email-draft; chk "Email marketing: Ava writes it" "Here is your holiday email" 102b-email-draft
      up; sleep 2; shot 102c-email-preview; chk "Email marketing: preview shows the email" "Our holiday menu" 102c-email-preview; fi
    for k in 1 2 3 4 5; do down; done; if EXACT=1 tap "Campaigns"; then sleep 3; shot 102d-email-camps; chk "Email marketing: campaigns" "opened" 102d-email-camps; fi
  else shot 102-email-home; res n51 "Email marketing: club numbers" FAIL 102-email-home; fi
  adb emu geo fix -122.084 37.422 >/dev/null 2>&1; adb shell pm grant com.oenod.app android.permission.ACCESS_FINE_LOCATION >/dev/null 2>&1
  if go clockin "Stand at the clock-in spot"; then shot 100-walkin-look; res n51 "Walk-in: camera check starts" ok 100-walkin-look
    sleep 14; clear_noise; shot 100b-walkin-done; chk "Walk-in: clocked in" "You are clocked in" 100b-walkin-done; chk "Walk-in: Undo offered" "Undo" 100b-walkin-done
    if tap "Undo"; then sleep 3; shot 100c-walkin-undo; chk "Walk-in: undone" "Undone" 100c-walkin-undo; fi
  else shot 100-walkin-look; res n51 "Walk-in: camera check starts" FAIL 100-walkin-look; fi
  [ "$(adb logcat -d | grep -cE "FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)")" = "0" ] && res n51 "No crash" ok - || res n51 "No crash" CRASH -
  adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS" | tail -200 > $OUT/logcat-n51.txt
  exit 0
fi
# 5.0 OENOD Sales: a sales rep signs in and lands on the sales section (phone, then tablet size).
# vgt10 car cockpit (CARS=1)
if [ -n "$CARS" ]; then
  adb logcat -c
  launch; sleep 6
  for k in 1 2 3; do adb shell am start -W -a android.intent.action.VIEW -d "oenod://cars" $PKG >/dev/null 2>&1; sleep 10; clear_noise; has "Silverado" && break; launch; sleep 6; done; shot 90-cars
  if tap "Silverado"; then sleep 6; shot 91-cockpit
    has "Health check" && res cars "Four tiles" ok 91-cockpit || res cars "Four tiles" FAIL 91-cockpit
    has "Find a shop" && res cars "Next service with Find a shop" ok 91-cockpit || res cars "Next service with Find a shop" FAIL 91-cockpit
    has "health score" && res cars "Stats row" ok 91-cockpit || res cars "Stats row" FAIL 91-cockpit
    if tap "Health check"; then sleep 2; shot 91b-health; has "Car report" && res cars "Health check opens the report" ok 91b-health || res cars "Health check opens the report" FAIL 91b-health; for k in 1 2 3 4 5 6 7 8; do has "Where to?" && break; adb shell input swipe 540 700 540 1700 400; sleep 1; done; fi
    if tap "Where to?"; then sleep 2; for k in 1 2; do adb shell input swipe 540 1700 540 900 400; sleep 1; done; shot 91c-where; has "Send a destination" && res cars "Where to? opens destination" ok 91c-where || res cars "Where to? opens destination" FAIL 91c-where; fi
    for k in 1 2 3 4; do has "Horn & alarm" && break; adb shell input swipe 540 1700 540 900 400; sleep 1; done; shot 91d-buttons
    has "Horn & alarm" && res cars "Round buttons + myChevrolet keys" ok 91d-buttons || res cars "Round buttons + myChevrolet keys" FAIL 91d-buttons
    if EXACT=1 tap "Start"; then sleep 2; shot 91e-start; has "Start is in myChevrolet" && res cars "Start explains before leaving" ok 91e-start || res cars "Start explains before leaving" FAIL 91e-start; tap "Cancel"; sleep 2; fi
    if tap "Navigate"; then sleep 3; shot 92-navigate; res cars "Navigate button" ok 92-navigate; fi
    for k in 1 2 3 4; do adb shell input swipe 540 1800 540 700 400; sleep 1; done; sleep 2; shot 93-report
    has "Car report" && res cars "Car report card" ok 93-report || res cars "Car report card" FAIL 93-report
    has "front left" && res cars "Tyre layout" ok 93-report || res cars "Tyre layout" FAIL 93-report
    for k in 1 2 3 4 5 6 7 8; do EXACT=1 has "Unlock" && break; adb shell input swipe 540 700 540 1500 400; sleep 1; done; adb shell input swipe 540 700 540 1300 600; sleep 3
    if EXACT=1 tap "Lock"; then sleep 2; shot 94-lock-ask; has "Are you sure" && res cars "Lock asks first" ok 94-lock-ask || res cars "Lock asks first" FAIL 94-lock-ask; tap "Cancel"; fi
  else res cars "Silverado" "NOT FOUND" 90-cars; fi
  [ "$(adb logcat -d | grep -cE "FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)")" = "0" ] && alive && res cars "No crash" ok - || res cars "No crash" CRASH -
  adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS" | tail -200 > $OUT/logcat-cars.txt
  exit 0
fi

# 5.1 slow server (SLOW=1): the server hangs; screens must stop waiting, say so clearly, not repeat calls, and recover.
if [ -n "$SLOW" ]; then
  adb logcat -c
  launch; sleep 8; clear_noise; shot 80-home-before
  touch /tmp/oenod-stall; S0=$(date +%s)
  for k in 1 2 3; do adb shell am start -W -a android.intent.action.VIEW -d "oenod://reports" $PKG >/dev/null 2>&1; sleep 4; clear_noise; has "Home" || break; done
  sleep 28; shot 81-stalled
  has "taking too long" && res slow "Clear message when the server hangs" ok 81-stalled || res slow "Clear message when the server hangs" FAIL 81-stalled
  MAXREP=$(grep "^STALL" $OUT/mock.log | sort | uniq -c | sort -rn | head -1 | awk '{print $1}'); grep "^STALL" $OUT/mock.log | sort | uniq -c | sort -rn | head -12 > $OUT/stall-counts.txt
  [ "${MAXREP:-0}" -le 3 ] && res slow "No pile-up of repeated calls (max ${MAXREP:-0} of one call)" ok - || res slow "No pile-up of repeated calls (max $MAXREP of one call)" FAIL -
  rm -f /tmp/oenod-stall; sleep 2
  tap "Try again" || { adb shell input swipe 540 700 540 1600 400; }; sleep 10; shot 82-recovered
  has "taking too long" && res slow "Recovers when the server is back" FAIL 82-recovered || res slow "Recovers when the server is back" ok 82-recovered
  adb shell input keyevent BACK; sleep 4; shot 83-home-after
  [ "$(adb logcat -d | grep -cE "FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)")" = "0" ] && alive && res slow "No crash or freeze" ok - || res slow "No crash or freeze" CRASH -
  adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS" | tail -200 > $OUT/logcat-slow.txt
  exit 0
fi

if [ -n "$CAMS" ]; then
  adb logcat -c
  launch; sleep 6
  for k in 1 2 3; do adb shell am start -W -a android.intent.action.VIEW -d "oenod://cameras" $PKG >/dev/null 2>&1; sleep 12; clear_noise; has "Front door" && break; launch; sleep 6; done; shot 70-cameras
  has "Smart Watch off" && res cams "Smart Watch chips on the list" ok 70-cameras || res cams "Smart Watch chips on the list" FAIL 70-cameras
  if tap "Front door"; then sleep 6; shot 71-front-early; has "people in view" && res cams "Smart Watch strip under the picture" ok 71-front-early || res cams "Smart Watch strip under the picture" FAIL 71-front-early; sleep 40; shot 72-front-after-live-fails
    grep -q "snapshot" $OUT/mock.log && res cams "Picture shows while live starts" ok 71-front-early || res cams "Picture shows while live starts" FAIL 71-front-early
    has "Camera not answering" && res cams "Falls back to pictures when live fails" FAIL 72-front-after-live-fails || res cams "Falls back to pictures when live fails" ok 72-front-after-live-fails
    adb shell input keyevent BACK; sleep 3
  else res cams "Front door" "NOT FOUND" -; fi
  if tap "Kitchen"; then sleep 8; shot 73-kitchen; has "Picture refreshes" && res cams "Pictures-only camera" ok 73-kitchen || res cams "Pictures-only camera" FAIL 73-kitchen; adb shell input keyevent BACK; sleep 3; else res cams "Kitchen" "NOT FOUND" -; fi
  [ "$(adb logcat -d | grep -cE "FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)")" = "0" ] && alive && res cams "No crash" ok - || res cams "No crash" CRASH -
  adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS" | tail -200 > $OUT/logcat-cams.txt
  exit 0
fi

if [ -n "$BOOK" ]; then
  adb logcat -c
  go(){ adb shell am start -W -a android.intent.action.VIEW -d "oenod://$1" $PKG >/dev/null 2>&1; sleep 12; clear_noise; }
  launch; sleep 6
  go bookings; for k in 1 2; do has "Ava Brown" && break; launch; sleep 8; go bookings; done; shot 60-bookings; has "Ava Brown" && res book "Bookings list" ok 60-bookings || res book "Bookings list" FAIL 60-bookings
  if tap "Ava Brown"; then sleep 3; shot 61-booking; if tap "Check out"; then sleep 2; shot 62-checkout; tap "Paid · finish visit"; sleep 4; fi; fi
  grep -q "BOOK CHECKOUT" $OUT/mock.log && res book "Check out paid" ok 62-checkout || res book "Check out paid" FAIL 62-checkout
  if tap "Mia Chen"; then sleep 3; tap "Send deposit link"; sleep 4; shot 63-deposit; EXACT=1 tap "OK"; sleep 2; clear_noise; fi
  grep -q "BOOK PAYLINK" $OUT/mock.log && res book "Send deposit link" ok 63-deposit || res book "Send deposit link" FAIL 63-deposit
  adb shell input keyevent BACK; sleep 2
  go timeclock; for k in 1 2 3 4; do has "Lina Haddad" && break; up; done; shot 64-timeclock
  if tap "Lina Haddad"; then sleep 5; shot 65-check; has "Check & fix hours" && res time "Check & fix window opens" ok 65-check || res time "Check & fix window opens" FAIL 65-check
    EXACT=0 tap "Scheduled"; sleep 1; for k in 1 2 3 4 5 6; do (has "Matches the schedule" || has "Pay the scheduled time only") && break; adb shell input swipe 540 1900 540 1200 300; sleep 1; done; tap "Pay the scheduled time only" || tap "Matches the schedule"; sleep 1; shot 66-fix
    for k in 1 2 3; do has "Save and approve" && break; adb shell input swipe 540 1900 540 1200 300; sleep 1; done; tap "Save and approve"; sleep 5; shot 67-saved
  else res time "Check & fix window opens" "NOT FOUND" -; fi
  grep -q "TIME PUT" $OUT/mock.log && grep -q "TIME APPROVE" $OUT/mock.log && res time "Fix to schedule and approve" ok 67-saved || res time "Fix to schedule and approve" FAIL 67-saved
  [ "$(adb logcat -d | grep -cE "FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)")" = "0" ] && alive && res book "No crash" ok - || res book "No crash" CRASH -
  adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS" | tail -200 > $OUT/logcat-book.txt
  [ -n "$BOOKONLY" ] && exit 0
  # then carry on into the full sweep: every Home button and every All tools tile
fi

if [ -n "$SALES" ]; then
  adb logcat -c; c0=0
  launch; sleep 20; clear_noise; shot 40-sales-phone; dump; cp u.xml $OUT/shots/40-sales-phone.xml
  has "OENOD Sales" && res sales "Rep opens into OENOD Sales" ok 40-sales-phone || res sales "Rep opens into OENOD Sales" FAIL 40-sales-phone
  has "Start here" && has "Watch the 2-minute training" && res sales "Start here training shows" ok 40-sales-phone || res sales "Start here training shows" FAIL 40-sales-phone
  found=""; for k in $(seq 1 14); do has "You earn" && { found=1; break; }; up; done; [ -n "$found" ] && { shot 41-sales-phone-2; res sales "Deals show what you earn" ok 41-sales-phone-2; } || res sales "Deals show what you earn" FAIL -
  for k in 1 2 3; do up; shot 4$((k+1))-sales-phone-$k; done
  launch; sleep 10; found=""; for k in $(seq 1 14); do has "Set up on my phone" && { found=1; break; }; up; done; [ -n "$found" ] && { shot 48-email; res sales "My OENOD email card" ok 48-email; } || res sales "My OENOD email card" "NOT FOUND" -
  launch; sleep 12; for k in $(seq 1 14); do has "OENOD in 75 seconds" && break; up; done
  if tap "OENOD in 75 seconds"; then sleep 12; shot 47-video; has "Send to customer" && res sales "Customer video opens" ok 47-video || res sales "Customer video opens" FAIL 47-video; adb shell input keyevent BACK; sleep 3; else res sales "Customer video" "NOT FOUND" -; fi
  launch; sleep 12
  if tap "New quote"; then sleep 15; shot 45-new-quote; alive && res sales "New quote opens" ok 45-new-quote || res sales "New quote opens" CRASH 45-new-quote; adb shell input keyevent BACK; sleep 4; else res sales "New quote" "NOT FOUND" -; fi
  launch; sleep 10; for k in $(seq 1 14); do has "Northgate Dental" && break; up; done
  if tap "Northgate Dental"; then sleep 15; shot 46-deal; alive && res sales "Open a deal" ok 46-deal || res sales "Open a deal" CRASH 46-deal; adb shell input keyevent BACK; sleep 4; else res sales "Deal row" "NOT FOUND" -; fi
  # Tablet: 1600 x 2560 at tablet density
  adb shell wm size 1600x2560; adb shell wm density 320; sleep 3
  launch; sleep 18; clear_noise; shot 50-sales-tablet; for k in 1 2; do up; shot 5$k-sales-tablet-$k; done
  adb shell wm size reset; adb shell wm density reset
  [ "$(adb logcat -d | grep -cE "FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)")" = "0" ] && alive && res sales "No crash" ok - || res sales "No crash" CRASH -
  adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS" | tail -200 > $OUT/logcat-sales.txt
  exit 0
fi

# 5.0 speed check: time from tapping the OENOD icon to Home with numbers, three opens in a row (first = fresh install),
# then the same website tool opened twice, counting how many website files the phone downloads each time.
if [ -n "$SPEED" ]; then
  adb logcat -c
  stamp(){ date +%s.%N; }
  for run in 1 2 3; do
    adb shell am force-stop $PKG; sleep 3
    t0=$(stamp); adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null
    ui=""; num=""
    for i in $(seq 1 60); do
      dump
      EXACT=1 python3 ui.py u.xml "Wait" >/dev/null && { P=$(EXACT=1 python3 ui.py u.xml "Wait"); adb shell input tap $P; }
      EXACT=1 python3 ui.py u.xml "Allow" >/dev/null && { P=$(EXACT=1 python3 ui.py u.xml "Allow"); adb shell input tap $P; }
      [ -z "$ui" ] && python3 ui.py u.xml "Demo Cafe" >/dev/null && ui=$(python3 -c "print(round($(stamp)-$t0,1))")
      python3 ui.py u.xml "Sales today" >/dev/null && { num=$(python3 -c "print(round($(stamp)-$t0,1))"); break; }
    done
    shot 90-launch-$run
    res speed "Open $run: Home shows (s)" "${ui:-none}" 90-launch-$run
    res speed "Open $run: numbers show (s)" "${num:-none}" 90-launch-$run
    sleep 12
  done
  for run in 1 2; do
    sleep 30
    a=$(grep -c "^PAGE GET /assets" $OUT/mock.log)
    adb shell am start -W -a android.intent.action.VIEW -d "oenod://web?path=%2Fgift-cards&title=Gift%20cards" $PKG >/dev/null 2>&1
    sleep 45; shot 91-web-$run
    b=$(grep -c "^PAGE GET /assets" $OUT/mock.log)
    res speed "Website tool open $run: files downloaded" "$((b-a))" 91-web-$run
    adb shell input keyevent BACK; sleep 4
  done
  grep -c "^API" $OUT/mock.log > $OUT/api-count.txt
  adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS" | tail -200 > $OUT/logcat-speed.txt
  [ "$(adb logcat -d | grep -cE "FATAL EXCEPTION")" = "0" ] && res speed "No crash" ok - || res speed "No crash" CRASH -
  [ -z "$ONLY" ] && exit 0
fi

adb logcat -c
launch; sleep 20
shot 00-home-light
for i in 1 2 3; do sleep 8; shot 00-home-light-$i; done
dump; cp u.xml $OUT/home.xml

adb shell cmd statusbar collapse; adb shell input keyevent BACK; sleep 2; launch; sleep 10
if [ -z "$ONLY" ] || [ -n "$HOME_TOO" ]; then
# The market line's OENOD button opens Markets inside the app
if tap "Open Markets by OENOD"; then sleep 18; shot 01-markets; alive && res home "Market line > Markets" ok 01-markets || res home "Market line > Markets" CRASH 01-markets; adb shell input keyevent BACK; sleep 3; else res home "Market line" "NOT FOUND" -; fi

# Dark phone setting
adb shell cmd uimode night yes; launch; sleep 15; shot 02-home-dark; adb shell cmd uimode night no; launch; sleep 8

# Home buttons
n=10
for b in "Team" "Meet" "Calls" "Payroll" "Invoices" "Schedule" "Time clock"; do
  launch; for k in 1 2 3; do has "$b" && break; up; done
  c0=$(crashes); n=$((n+1))
  if tap "$b"; then sleep 6; shot $n-home-${b// /_}; if alive && [ "$(crashes)" = "$c0" ]; then res home "$b" ok $n-home-${b// /_}; else res home "$b" CRASH $n-home-${b// /_}; fi
  else res home "$b" "NOT FOUND" -; fi
done

fi

# Everything: every tool. Stay on Everything between tools (Back), relaunch only if Back lost it.
# Only tap a tile whose centre is clear of the header and the floating tab bar (YMIN/YMAX).
n=100
onevery(){ EXACT=1 has "Every part of OENOD, right inside the app. One sign-in."; }
toevery(){ for t in 1 2 3; do adb shell am start -W -a android.intent.action.VIEW -d "oenod://all" $PKG >/dev/null 2>&1; sleep 6; onevery && return 0; launch; sleep 3; for k in 1 2 3; do has "All tools" && break; up; done; tap "All tools"; sleep 5; onevery && return 0; done; return 1; }
top(){ for k in 1 2 3 4 5 6; do adb shell input swipe 540 600 540 2000 150; done; sleep 1; }
toevery
exec 3< tools.tsv
while IFS=$'\t' read -r -u 3 name kind path; do
  [ -z "$name" ] && continue
  [ -n "$ONLY" ] && ! grep -qxF "$name" only.txt && continue
  EXACT=1 has "Wait" && { EXACT=1 tap "Wait"; sleep 2; }
  onevery || { adb shell input keyevent BACK; sleep 3; onevery || toevery; }
  top
  found=0; for try in 1 2; do
    for k in $(seq 1 16); do EXACT=1 YMIN=520 YMAX=1880 has "$name" && { found=1; break; }; adb shell input swipe 540 1700 540 1150 400; sleep 1; done
    [ $found = 1 ] && break; toevery; top
  done
  n=$((n+1)); f=$n-${name//[^A-Za-z0-9]/_}
  if [ $found = 1 ]; then
    c0=$(crashes); EXACT=1 YMIN=520 YMAX=1880 tap "$name"; [ "$kind" = web ] && sleep 12 || sleep 6
    shot $f; dump; cp u.xml $OUT/shots/$f.xml
    if alive && [ "$(crashes)" = "$c0" ]; then res everything "$name" ok $f; else res everything "$name" CRASH $f; launch; toevery; fi
    adb shell input keyevent BACK; sleep 3
  else res everything "$name" "NOT FOUND" -; shot $f-missing; fi
done
exec 3<&-

# 4.9: no-movement safety check (mock: Lina clocked in, notice not read yet; OENOD asks after the 2nd motion report)
if [ -n "$SAFETY" ]; then
  adb shell am force-stop $PKG; adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null; sleep 20; clear_noise
  c0=$(crashes)
  for i in 1 2 3 4 5 6; do has "Turn on my safety check" && break; sleep 5; done
  # Demo video for Google Play's foreground service form: turn on -> "Safety check on" notice -> app closed -> Are you OK?
  adb shell screenrecord --bit-rate 6000000 --time-limit 175 /sdcard/demo1.mp4 & REC=$!
  shot 30-notice; dump; cp u.xml $OUT/shots/30-notice.xml
  has "Turn on my safety check" && res safety "Notice opens by itself" ok 30-notice || res safety "Notice opens by itself" FAIL 30-notice
  tap "Turn on my safety check"; sleep 4; EXACT=1 has "Allow" && { EXACT=1 tap "Allow"; sleep 3; }; shot 31-on
  grep -q "^NMV NOTICE" $OUT/mock.log && res safety "Turn on (notice accepted)" ok 31-on || res safety "Turn on" FAIL 31-on
  sleep 3; adb shell dumpsys notification --noredact | grep -q "Safety check on" && res safety "Android notice: Safety check on" ok 31-on || res safety "Android notice: Safety check on" FAIL 31-on
  adb shell dumpsys notification --noredact | grep -A3 -i "safety" | head -20 > $OUT/notif.txt
  adb shell cmd statusbar expand-notifications; sleep 5; shot 31a-shade; adb shell cmd statusbar collapse; sleep 2
  m1=$(grep -c "^NMV MOTION" $OUT/mock.log); adb shell input keyevent HOME; sleep 80; m2=$(grep -c "^NMV MOTION" $OUT/mock.log); shot 31b-closed
  [ "$m2" -gt "$m1" ] && res safety "Reports while OENOD is closed ($m1 -> $m2)" ok - || res safety "Reports while OENOD is closed ($m1 -> $m2)" FAIL -
  grep -q "^NMV MOTION.*\"sensor\":\"app\"" $OUT/mock.log && res safety "Motion reports sent" ok - || res safety "Motion reports sent" FAIL -
  adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null
  for i in $(seq 1 30); do EXACT=1 has "Are you OK?" && break; sleep 5; done
  shot 32-ask; dump; cp u.xml $OUT/shots/32-ask.xml
  EXACT=1 has "Are you OK?" && res safety "Are you OK? full screen" ok 32-ask || res safety "Are you OK? full screen" FAIL 32-ask
  EXACT=1 tap "I'm OK"; sleep 5; shot 33-ok
  sleep 3; kill $REC 2>/dev/null; sleep 3; adb pull /sdcard/demo1.mp4 $OUT/safety-demo.mp4 >/dev/null 2>&1
  grep -q "^NMV OK" $OUT/mock.log && ! EXACT=1 has "Are you OK?" && res safety "I'm OK closes it" ok 33-ok || res safety "I'm OK closes it" FAIL 33-ok
  for i in $(seq 1 45); do EXACT=1 has "Are you OK?" && break; sleep 5; done
  shot 34-ask-again; EXACT=1 tap "I need help"; sleep 5; shot 35-help
  grep -q "^NMV HELP" $OUT/mock.log && has "Call 911" && res safety "I need help -> Call 911" ok 35-help || res safety "I need help -> Call 911" FAIL 35-help
  [ "$(crashes)" = "$c0" ] && alive && res safety "No crash" ok - || res safety "No crash" CRASH -
  adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS" | tail -200 > $OUT/logcat-safety.txt
  exit 0
fi

# 4.8: OENOD Scan opens the phone's document scanner

# Me > Stock market line switch hides the line on Home
launch; tap "Me"; sleep 3; for k in $(seq 1 8); do has "Stock market line" && break; up; done; shot 03-me-switch
if tap "Stock market line" android.widget.Switch; then sleep 2; shot 04-me-switch-off; tap "Home"; sleep 4; shot 05-home-line-off
  has "Open Markets by OENOD" && res me "Switch hides line" FAIL 05-home-line-off || res me "Switch hides line" ok 05-home-line-off
  tap "Me"; sleep 2; for k in $(seq 1 8); do has "Stock market line" && break; up; done; tap "Stock market line" android.widget.Switch; sleep 1
else res me "Stock market line switch" "NOT FOUND" 03-me-switch; fi
adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS" | tail -400 > $OUT/logcat.txt
grep -c "" $OUT/results.tsv; grep -v "	ok	" $OUT/results.tsv
