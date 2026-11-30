#!/usr/bin/env bash
# tv-clean.sh — чистка и ускорение Android TV по сети через ADB.
# Всё обратимо: заморозка откатывается командой unfreeze.
#
# Использование:
#   ./tv-clean.sh <IP[:порт]> status
#   ./tv-clean.sh <IP[:порт]> speedup
#   ./tv-clean.sh <IP[:порт]> reset
#   ./tv-clean.sh <IP[:порт]> cache
#   ./tv-clean.sh <IP[:порт]> freeze <файл-со-списком>
#   ./tv-clean.sh <IP[:порт]> unfreeze <файл-со-списком>
#   ./tv-clean.sh <IP[:порт]> shell "<любая adb shell команда>"

set -euo pipefail

RED=$'\e[31m'; GRN=$'\e[32m'; YEL=$'\e[33m'; DIM=$'\e[2m'; RST=$'\e[0m'
info() { printf '%s==>%s %s\n' "$GRN" "$RST" "$*"; }
warn() { printf '%s[!]%s %s\n' "$YEL" "$RST" "$*"; }
die()  { printf '%s[x]%s %s\n' "$RED" "$RST" "$*" >&2; exit 1; }

command -v adb >/dev/null || die "adb не найден. Установите Android Platform Tools."

TARGET="${1:-}"; ACTION="${2:-}"; ARG="${3:-}"
[ -n "$TARGET" ] && [ -n "$ACTION" ] || die "См. использование в шапке скрипта."

case "$TARGET" in
  *:*) ;;                        # IP уже с портом — оставляем как есть
  *)   TARGET="$TARGET:5555" ;;  # по умолчанию стандартный порт ADB
esac

# Пакеты, которые нельзя трогать ни при каких условиях.
PROTECTED=(
  "com.google.android.tvlauncher"      # лаунчер (Android TV Home)
  "com.google.android.apps.tv.launcherx"  # лаунчер Google TV
  "com.android.providers.tv"           # TV Storage — каналы/тюнер
  "com.android.tv.settings"            # сами настройки
  "com.android.systemui"               # шторка/панели
  "com.google.android.gms"             # Google Play Services
  "com.google.android.gsf"             # сервисы Google
  "com.android.vending"                # Play Store (нужен для обновлений)
  "com.google.android.webview"         # WebView — на нём куча приложений
  "com.android.providers.settings"     # настройки системы
  "com.android.settings"
  "com.google.android.tv.remote.service"  # пульт/Google TV Remote
)

connect() {
  info "Подключаюсь к $TARGET ..."
  adb connect "$TARGET" >/dev/null 2>&1 || true
  sleep 1
  local devs
  devs=$(adb devices | awk -v t="$TARGET" '$1==t && $2=="device"{print $1}')
  if [ -z "$devs" ]; then
    adb devices
    die "Нет подключения. На ТВ подтвердите запрос «Разрешить отладку», проверьте IP и что отладка включена."
  fi
  info "Подключено."
}

sh_() { adb -s "$TARGET" shell "$@"; }

is_protected() {
  local p
  for p in "${PROTECTED[@]}"; do
    [ "$p" = "$1" ] && return 0
  done
  return 1
}

read_list() {
  local f="$1"
  [ -f "$f" ] || die "Файл не найден: $f"
  grep -vE '^\s*(#|$)' "$f" | sed -E 's/\s+#.*$//; s/^\s+|\s+$//g' | sort -u
}

do_status() {
  info "Модель:";        sh_ getprop ro.product.model
  info "Производитель:"; sh_ getprop ro.product.manufacturer
  info "Android:";       sh_ getprop ro.build.version.release
  info "Сборка:";        sh_ getprop ro.build.display.id
  echo
  info "Память (RAM):";  sh_ cat /proc/meminfo | grep -E 'MemTotal|MemAvailable'
  echo
  info "Хранилище:";     sh_ df -h /data 2>/dev/null | tail -2
  echo
  info "Масштаб анимаций:"
  printf '  окна:        %s\n' "$(sh_ settings get global window_animation_scale)"
  printf '  переходы:    %s\n' "$(sh_ settings get global transition_animation_scale)"
  printf '  длительность:%s\n' "$(sh_ settings get global animator_duration_scale)"
  echo
  local d
  d=$(sh_ pm list packages -d | sed 's/^package://' | sort)
  if [ -n "$d" ]; then
    info "Уже отключённые пакеты:"; echo "$d" | sed 's/^/  /'
  else
    info "Отключённых пакетов нет."
  fi
  echo
  local n
  n=$(sh_ pm list packages | wc -l)
  info "Всего пакетов: $n  (сохранить список: adb shell pm list packages > installed-all.txt)"
}

do_speedup() {
  info "Анимации → 0.5x"
  sh_ settings put global window_animation_scale 0.5
  sh_ settings put global transition_animation_scale 0.5
  sh_ settings put global animator_duration_scale 0.5
  info "Пересборка кэша приложений (может занять пару минут)..."
  sh_ cmd package bg-dexopt-job >/dev/null 2>&1 || sh_ pm bg-dexopt-job >/dev/null 2>&1 || \
    warn "bg-dexopt-job недоступен на этой прошивке — пропускаю."
  info "Готово. Отклик интерфейса должен возрасти сразу."
}

do_reset() {
  info "Анимации → 1.0x (как было)"
  sh_ settings put global window_animation_scale 1.0
  sh_ settings put global transition_animation_scale 1.0
  sh_ settings put global animator_duration_scale 1.0
}

do_cache() {
  info "Читаю занятое место приложений..."
  # берём 12 самых «тяжёлых» пользовательских пакетов и чистим у них кэш
  local pkgs
  pkgs=$(sh_ du -sm /data/data/* 2>/dev/null | sort -rn | head -30 | awk '{print $2}' \
        | sed 's#/data/data/##' | grep -vE '^(com\.android\.|com\.google\.android\.gms|system)' || true)
  if [ -z "$pkgs" ]; then
    warn "Не удалось получить список (нет прав). Чищу кэш вручную из списка ниже."
    pkgs=$(sh_ pm list packages -3 | sed 's/^package://')
  fi
  local p
  for p in $pkgs; do
    is_protected "$p" && continue
    printf '  %-55s ' "$p"
    if sh_ pm clear --cache-only "$p" >/dev/null 2>&1; then
      echo "кэш очищен"
    elif sh_ pm clear "$p" >/dev/null 2>&1; then
      echo "данные очищены (кэш-онли не поддерживается)"
    else
      echo "—"
    fi
  done
  info "Готово."
}

do_freeze() {
  local list
  list=$(read_list "$1")
  [ -n "$list" ] || die "Список пуст: $1"
  local p count=0 skip=0
  while IFS= read -r p; do
    [ -z "$p" ] && continue
    if is_protected "$p"; then
      warn "ПРОПУСК (защищённый пакет): $p"; skip=$((skip+1)); continue
    fi
    printf '  замораживаю %-55s ' "$p"
    if sh_ pm disable-user --user 0 "$p" >/dev/null 2>&1; then
      echo "ok"; count=$((count+1))
    else
      echo "не удалось (уже отключён или нет прав)"
    fi
  done <<< "$list"
  echo
  info "Заморожено: $count, пропущено защищённых: $skip"
  info "Откат: $0 ${TARGET%:5555} unfreeze $1"
  info "Перезагрузка: adb -s $TARGET reboot"
}

do_unfreeze() {
  local list
  list=$(read_list "$1")
  local p count=0
  while IFS= read -r p; do
    [ -z "$p" ] && continue
    printf '  возвращаю %-55s ' "$p"
    if sh_ pm enable "$p" >/dev/null 2>&1; then echo "ok"; count=$((count+1)); else echo "—"; fi
  done <<< "$list"
  echo
  info "Возвращено: $count"
  info "Перезагрузка: adb -s $TARGET reboot"
}

case "$ACTION" in
  status)   connect; do_status ;;
  speedup)  connect; do_speedup ;;
  reset)    connect; do_reset ;;
  cache)    connect; do_cache ;;
  freeze)   [ -n "$ARG" ] || die "Укажите файл со списком пакетов."; connect; do_freeze "$ARG" ;;
  unfreeze) [ -n "$ARG" ] || die "Укажите файл со списком пакетов."; connect; do_unfreeze "$ARG" ;;
  shell)    connect; sh_ "$ARG" ;;
  *) die "Неизвестное действие: $ACTION" ;;
esac
