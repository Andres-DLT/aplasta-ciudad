#!/bin/bash
# Enciende un Android simulado en una máquina de GitHub, sin tarjeta gráfica, listo para app-android.js.
# Uso: emulador.sh [carpeta]   (carpeta: donde guarda el navegador interno nuevo; si ya está ahí, no lo saca otra vez)
#
# Es un Android 16 con el navegador interno (WebView) de la imagen más nueva, el que traen los teléfonos al día. La imagen
# nueva no sirve entera aquí: se reinicia cuando algo lee la pantalla. Con VIEJO=1 se queda el navegador interno de 2025.
set -eo pipefail
WV="${1:-$HOME/webview}"; T="${RUNNER_TEMP:-/tmp}"; ESTA=android-36; NUEVA=android-37.2
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH" ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME" "$WV"
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules > /dev/null
sudo udevadm control --reload-rules && sudo udevadm trigger --name-match=kvm
sudo apt-get update -qq && sudo apt-get install -y -qq libpulse0 libnss3 libxcursor1 > /dev/null 2>&1   # lo que pide el simulador

crea() { # imagen: la baja y arma un teléfono con ella
  local img="system-images;$1;google_apis;x86_64" c="$ANDROID_AVD_HOME/$1.avd/config.ini"
  (yes 2>/dev/null || true) | timeout 600 sdkmanager --install emulator platform-tools "$img" > "$T/sdk.log" 2>&1 || { tail -20 "$T/sdk.log"; return 1; }
  echo no | avdmanager create avd -n "$1" -k "$img" -d pixel_7 --force > /dev/null
  sed -i '/^disk.dataPartition.size/d' "$c"; echo 'disk.dataPartition.size=8G' >> "$c"   # si no, no queda lugar para instalar nada
}
prende() { # swangle es el único modo sin tarjeta gráfica que dibuja bien la ciudad
  nohup emulator -avd "$1" -no-window -no-audio -no-boot-anim -no-snapshot -no-metrics -gpu swangle -memory 4096 -cores 4 > "$T/emu-$1.log" 2>&1 < /dev/null &
  timeout 200 adb wait-for-device || { echo "el simulador no enciende"; tail -40 "$T/emu-$1.log"; return 1; }
}
listo() { for _ in $(seq 1 120); do [ "$(timeout 10 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && return 0; sleep 3; done; echo "el simulador no termina de encender"; tail -40 "$T/emu-$ESTA.log"; return 1; }

if [ -z "$VIEJO" ] && [ ! -e "$WV/WebViewGoogle.apk" ]; then
  crea $NUEVA; prende $NUEVA; sleep 3
  for f in $(adb shell 'ls /product/app/TrichromeLibrary/*.apk* /product/app/WebViewGoogle/*.apk* 2>/dev/null' | tr -d '\r'); do adb pull "$f" "$WV/$(basename "$f")" < /dev/null; done
  gunzip -f "$WV"/*.gz 2>/dev/null || true; ls -la "$WV"; adb emu kill > /dev/null || true; sleep 8; adb kill-server || true; rm -rf "$ANDROID_AVD_HOME/$NUEVA.avd"
fi

crea $ESTA; prende $ESTA; listo
# estos simuladores van lentos: sin esto, Android da por colgada la app y la cierra
adb root > /dev/null 2>&1 || true; sleep 4; timeout 90 adb wait-for-device
adb shell setprop ro.hw_timeout_multiplier 20 || true; echo "paciencia de Android: x$(adb shell getprop ro.hw_timeout_multiplier | tr -d '\r')"
adb shell 'setprop sys.boot_completed 0; stop; sleep 2; start'; sleep 5; listo
if [ -z "$VIEJO" ]; then for f in TrichromeLibrary WebViewGoogle; do echo "$f: $(adb install -r -d "$WV/$f.apk" 2>&1 | tail -1)"; done; sleep 4; fi
echo "Android $(adb shell getprop ro.build.version.release | tr -d '\r')"; adb shell dumpsys webviewupdate | grep -i "current webview package" || true; adb shell df -h /data | tail -1
for s in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $s 0; done
adb shell wm size 432x960; adb shell wm density 168   # el mismo teléfono con la sexta parte de los pixeles
adb shell settings put secure immersive_mode_confirmations confirmed   # el aviso de Android de «pantalla completa», que sale solo la primera vez
adb shell svc power stayon true; sleep 5
