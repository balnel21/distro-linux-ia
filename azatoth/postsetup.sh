#!/bin/bash
set -euo pipefail
ROOTFS="$1"
echo "[postsetup] Azatoth 0.1.4 mini — rootfs: $ROOTFS"

# 1. Copier l'interface web
mkdir -p "$ROOTFS/usr/share/azatoth/web"
cp -a /workspace/azatoth/web/* "$ROOTFS/usr/share/azatoth/web/"

# 2. Copier llama-server et ses backends CPU dynamiques (AVX2 + fallback x64/SSE4.2)
mkdir -p "$ROOTFS/opt/azatoth/llama"
LLAMA_SRC="/tmp/azatoth-cache/llama-bin"
cp -a "$LLAMA_SRC/llama-server" "$ROOTFS/opt/azatoth/llama/"
cp -a "$LLAMA_SRC"/libllama.so* "$LLAMA_SRC"/libllama-server-impl.so* "$LLAMA_SRC"/libllama-common.so* "$ROOTFS/opt/azatoth/llama/" 2>/dev/null || true
cp -a "$LLAMA_SRC"/libggml.so* "$LLAMA_SRC"/libggml-base.so* "$LLAMA_SRC"/libmtmd.so* "$ROOTFS/opt/azatoth/llama/" 2>/dev/null || true
for arch in x64 sse42 sandybridge ivybridge haswell piledriver alderlake icelake skylakex zen4; do
  cp -a "$LLAMA_SRC/libggml-cpu-${arch}.so" "$ROOTFS/opt/azatoth/llama/" 2>/dev/null || true
done
chmod +x "$ROOTFS/opt/azatoth/llama/llama-server"

# 3. Compiler azatoth-view et azatoth-server dans le chroot Void puis retirer les outils de dev
cp /etc/resolv.conf "$ROOTFS/etc/resolv.conf" 2>/dev/null || true
cp /workspace/azatoth/src/azatoth-view.c /workspace/azatoth/src/azatoth-server.c "$ROOTFS/tmp/"

export PATH="/tmp/xbps-static/usr/bin:/tmp/xbps-static/usr/sbin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
XBPS_ARCH=x86_64 xbps-install -y -r "$ROOTFS" -R https://repo-default.voidlinux.org/current \
  gcc pkg-config libwebkit2gtk41-devel gtk+3-devel libX11-devel

chroot "$ROOTFS" /bin/sh -e -c '
  gcc -O2 -pthread -o /usr/local/bin/azatoth-server /tmp/azatoth-server.c -lm
  gcc -O2 -o /usr/local/bin/azatoth-view /tmp/azatoth-view.c $(pkg-config --cflags --libs gtk+-3.0 webkit2gtk-4.1 x11)
  strip /usr/local/bin/azatoth-server /usr/local/bin/azatoth-view
  chmod 755 /usr/local/bin/azatoth-server /usr/local/bin/azatoth-view
'

# Retirer les paquets de compilation pour garder l'ISO sans outils de dev
XBPS_ARCH=x86_64 xbps-remove -Ry -r "$ROOTFS" gcc pkg-config libwebkit2gtk41-devel gtk+3-devel libX11-devel || true
XBPS_ARCH=x86_64 xbps-remove -Ooy -r "$ROOTFS" || true
rm -f "$ROOTFS/tmp/azatoth-view.c" "$ROOTFS/tmp/azatoth-server.c"

# 4. Choisir un thème IceWM propre disponible
for t in Azatoth/default.theme CrystalBlue/default.theme Infadel2/default.theme Iced/default.theme default/default.theme; do
  if [ -f "$ROOTFS/usr/share/icewm/themes/$t" ]; then
    echo "Theme=\"$t\"" > "$ROOTFS/etc/skel/.icewm/theme"
    echo "[postsetup] IceWM theme: $t"
    break
  fi
done

# 5. Locales fr / en / es uniquement
if [ -f "$ROOTFS/etc/default/libc-locales" ]; then
  sed -i 's/^\([^#]\)/#\1/' "$ROOTFS/etc/default/libc-locales"
  sed -i -E 's/^#(fr_FR\.UTF-8|en_US\.UTF-8|es_ES\.UTF-8)/\1/' "$ROOTFS/etc/default/libc-locales"
  chroot "$ROOTFS" env -i PATH=/usr/bin:/usr/sbin:/bin:/sbin xbps-reconfigure -f glibc-locales || true
fi

chown -R root:root "$ROOTFS/etc/sudoers.d" "$ROOTFS/etc/profile.d" "$ROOTFS/etc/skel" "$ROOTFS/usr/local/bin" "$ROOTFS/etc/rc.local" 2>/dev/null || true
chmod 0750 "$ROOTFS/etc/sudoers.d" 2>/dev/null || true
chmod 0440 "$ROOTFS/etc/sudoers.d/azatoth-installer" 2>/dev/null || true

# 6. Branding Azatoth 0.1.4 mini
echo "azatoth" > "$ROOTFS/etc/hostname"
echo "Azatoth 0.1.4 mini (\l)" > "$ROOTFS/etc/issue"

# 7. Alléger l'image : supprimer docs, man, info, headers, locales inutiles, caches
rm -rf "$ROOTFS/usr/share/man" "$ROOTFS/usr/share/doc" "$ROOTFS/usr/share/info" \
       "$ROOTFS/usr/share/gtk-doc" "$ROOTFS/usr/include" "$ROOTFS/var/cache/xbps"/*
if [ -d "$ROOTFS/usr/share/locale" ]; then
  find "$ROOTFS/usr/share/locale" -mindepth 1 -maxdepth 1 \
    ! -name 'fr' ! -name 'fr_*' ! -name 'en' ! -name 'en_*' ! -name 'es' ! -name 'es_*' \
    ! -name 'locale.alias' -exec rm -rf {} +
fi

# Vérification rapide des binaires clés
ls -lh "$ROOTFS/usr/local/bin/azatoth-server" "$ROOTFS/usr/local/bin/azatoth-view" "$ROOTFS/opt/azatoth/llama/llama-server"
if [ -x "$ROOTFS/usr/bin/python3" ]; then
  echo "[postsetup] ATTENTION: python3 présent dans le rootfs"
else
  echo "[postsetup] OK: aucun python3 dans le rootfs"
fi
