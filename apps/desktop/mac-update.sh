# Swaps the Mac app for the one in a downloaded .dmg, then opens it. Run by mac-update.cjs as the app closes.
# bash mac-update.sh <file.dmg> <Kingdom Chess.app> <process id of the running app>
# If anything goes wrong the old app stays in place, and the .dmg opens so the player can drag the new one in.
dmg=$1 app=$2 pid=$3 new="$2.new" old="$2.old" mnt=$(mktemp -d)
for _ in $(seq 150); do kill -0 "$pid" 2>/dev/null || break; sleep .2; done
rm -rf "$new" "$old"
swap() {
  hdiutil attach "$dmg" -nobrowse -readonly -mountpoint "$mnt" >/dev/null || return 1
  local src; src=$(find "$mnt" -maxdepth 1 -name '*.app' | head -n1)
  [ -n "$src" ] && ditto "$src" "$new"; local ok=$?
  hdiutil detach "$mnt" -force >/dev/null
  [ $ok = 0 ] && [ -d "$new" ] && mv "$app" "$old" || return 1
  mv "$new" "$app" || { mv "$old" "$app"; return 1; }
}
if swap; then rm -rf "$old" "$dmg"; open "$app"; else rm -rf "$new"; open "$app"; open "$dmg"; fi
rmdir "$mnt" 2>/dev/null
