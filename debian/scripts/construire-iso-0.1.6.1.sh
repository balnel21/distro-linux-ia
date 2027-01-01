#!/bin/bash
# Construit l'ISO « Mini IA Code 0.1.6.1 » (Debian 12 live, amd64) de zéro avec live-build.
# - Télécharge automatiquement les modèles GGUF depuis Hugging Face (avec vérification SHA-256) s'ils ne sont pas déjà en cache.
# - Télécharge ou compile llama.cpp (version épinglée b13876) s'il n'est pas déjà présent.
# - Inclut tous les correctifs 0.1.6 + 0.1.6.1 (extinction, démarrage rapide, 150 firmwares Bluetooth, Secure Boot Debian).
#
# Usage :
#   ./construire-iso-0.1.6.1.sh --preflight   # Vérifie la config, les outils et le cache sans lancer lb build
#   sudo ./construire-iso-0.1.6.1.sh          # Construction complète de l'ISO
set -euo pipefail

VERSION="0.1.6.1"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DEBIAN_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
CFG_SRC="$DEBIAN_DIR/config"

MODELES="${MODELES:-/workspace/mini-distro-ia/build-cache-models}"
LLAMA="${LLAMA:-/workspace/bench-models/r8g/llama-b13876}"
LLAMA_TAG="b13876"
TRAVAIL="${TRAVAIL:-/tmp/mini-ia-code-0.1.6.1-lb}"
SORTIE="${SORTIE:-/workspace/livraison/mini-ia-code-0.1.6.1}"
DISTRO="${DISTRO:-bookworm}"

QWEN_FILE="Qwen3.5-4B-Q4_K_M.gguf"
QWEN_URL="https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/main/Qwen3.5-4B-Q4_K_M.gguf"
QWEN_SHA256="00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4"

LFM_FILE="LFM3-1.7B-Q4_K_M.gguf"
LFM_URL="https://huggingface.co/LiquidAI/LFM3-1.7B-GGUF/resolve/main/LFM3-1.7B-Q4_K_M.gguf"
LFM_SHA256="3793e1e6e2266919d6e015287221b41100175a98eddaba92e111aed3b05c93c4"

PREFLIGHT=0
for arg in "$@"; do
  case "$arg" in
    --preflight|--dry-run) PREFLIGHT=1 ;;
    -h|--help)
      sed -n '2,10p' "$0"
      exit 0 ;;
    *) echo "Option inconnue : $arg" >&2; exit 1 ;;
  esac
done

verifier_sha256() {
  local f="$1" attendu="$2"
  local got
  got="$(sha256sum "$f" | awk '{print $1}')"
  if [ "$got" != "$attendu" ]; then
    echo "ERREUR SHA-256 sur $f :" >&2
    echo "  attendu : $attendu" >&2
    echo "  obtenu  : $got" >&2
    return 1
  fi
  echo "  [OK] $(basename "$f") SHA-256 vérifié"
}

telecharger_modele() {
  local dest="$1" url="$2" sha="$3"
  mkdir -p "$(dirname "$dest")"
  if [ -f "$dest" ]; then
    echo "== Modèle déjà présent : $dest"
    verifier_sha256 "$dest" "$sha" && return 0
    echo "   Fichier corrompu, nouveau téléchargement..."
    rm -f "$dest"
  fi
  echo "== Téléchargement de $(basename "$dest") depuis Hugging Face..."
  curl -fL --retry 3 --continue-at - -o "$dest.part" "$url"
  mv "$dest.part" "$dest"
  verifier_sha256 "$dest" "$sha"
}

preparer_llama() {
  if [ -x "$LLAMA/llama-server" ]; then
    echo "== llama.cpp ($LLAMA_TAG) déjà présent : $LLAMA"
    return 0
  fi
  echo "== Préparation de llama.cpp ($LLAMA_TAG) dans $LLAMA..."
  mkdir -p "$LLAMA"
  local tgz="/tmp/llama-${LLAMA_TAG}-bin-ubuntu-x64.tar.gz"
  local rel_url="https://github.com/ggml-org/llama.cpp/releases/download/${LLAMA_TAG}/llama-${LLAMA_TAG}-bin-ubuntu-x64.tar.gz"
  if curl -fL --retry 2 -o "$tgz" "$rel_url" 2>/dev/null; then
    tar -xzf "$tgz" -C "$LLAMA" --strip-components=1 2>/dev/null || tar -xzf "$tgz" -C "$LLAMA"
    rm -f "$tgz"
    [ -x "$LLAMA/llama-server" ] && return 0
  fi
  echo "   Archive binaire indisponible, compilation depuis les sources git ($LLAMA_TAG)..."
  for tool in git cmake g++; do
    command -v "$tool" >/dev/null 2>&1 || { echo "Outil manquant pour compiler llama.cpp : $tool" >&2; exit 1; }
  done
  local build_dir="/tmp/llama-cpp-src-${LLAMA_TAG}"
  rm -rf "$build_dir"
  git clone --depth 1 --branch "$LLAMA_TAG" https://github.com/ggml-org/llama.cpp.git "$build_dir"
  cmake -S "$build_dir" -B "$build_dir/build" -DCMAKE_BUILD_TYPE=Release -DGGML_CPU_ALL_VARIANTS=ON -DGGML_BACKEND_DL=ON -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF
  cmake --build "$build_dir/build" --target llama-server -j"$(nproc)"
  cp -a "$build_dir/build/bin/llama-server" "$build_dir/build/bin"/lib*.so* "$LLAMA/"
  cp -a "$build_dir/LICENSE" "$LLAMA/LICENSE" 2>/dev/null || true
  rm -rf "$build_dir"
}

echo "== Pré-vérification Mini IA Code $VERSION"
[ -d "$CFG_SRC/includes.chroot" ] || { echo "Dossier config introuvable : $CFG_SRC" >&2; exit 1; }
for cmd in lb curl sha256sum; do
  if command -v "$cmd" >/dev/null 2>&1; then
    echo "  [OK] outil $cmd"
  else
    echo "  [MANQUANT] outil $cmd (installer live-build, curl, coreutils)" >&2
    [ "$PREFLIGHT" = 0 ] && exit 1
  fi
done
[ -f "$CFG_SRC/includes.chroot/etc/ia-code/version" ] && echo "  [OK] version config : $(cat "$CFG_SRC/includes.chroot/etc/ia-code/version")"
[ ! -e "$CFG_SRC/includes.chroot/etc/ia-code/diagnostic" ] && echo "  [OK] drapeau diagnostic absent"
echo "  [OK] firmwares Bluetooth dans includes.chroot : $(find "$CFG_SRC/includes.chroot/usr/lib/firmware" \( -type f -o -type l \) 2>/dev/null | wc -l) entrées"

if [ "$PREFLIGHT" = 1 ]; then
  [ -f "$MODELES/$QWEN_FILE" ] && verifier_sha256 "$MODELES/$QWEN_FILE" "$QWEN_SHA256" || echo "  [INFO] $QWEN_FILE sera téléchargé depuis $QWEN_URL"
  [ -f "$MODELES/$LFM_FILE" ] && verifier_sha256 "$MODELES/$LFM_FILE" "$LFM_SHA256" || echo "  [INFO] $LFM_FILE sera téléchargé depuis $LFM_URL"
  [ -x "$LLAMA/llama-server" ] && echo "  [OK] llama-server présent ($LLAMA)" || echo "  [INFO] llama.cpp ($LLAMA_TAG) sera téléchargé/compilé"
  echo "== PREFLIGHT OK (aucune construction lancée)"
  exit 0
fi

if [ "$(id -u)" -ne 0 ]; then
  echo "Ce script doit être lancé en root : sudo $0" >&2
  exit 1
fi

telecharger_modele "$MODELES/$QWEN_FILE" "$QWEN_URL" "$QWEN_SHA256"
telecharger_modele "$MODELES/$LFM_FILE" "$LFM_URL" "$LFM_SHA256"
preparer_llama

echo "== Configuration live-build ($DISTRO) pour Mini IA Code $VERSION"
rm -rf "$TRAVAIL"; mkdir -p "$TRAVAIL"; cd "$TRAVAIL"
lb config --distribution "$DISTRO" --architectures amd64 --binary-images iso-hybrid   --archive-areas "main contrib non-free-firmware"   --debian-installer none --apt-recommends false   --bootloaders "syslinux,grub-efi" --uefi-secure-boot enable   --bootappend-live "boot=live components username=ia hostname=mini-ia-code persistence quiet loglevel=2 udev.log_level=3 rd.udev.log_level=3 vt.global_cursor_default=0 noeject noprompt live-config.nocomponents=locales,tzdata,keyboard-configuration,openssh-server,anacron,ssl-cert splash"   --iso-application "Mini IA Code $VERSION" --iso-volume "MINI_IA_CODE_0_1_6_1"   --chroot-squashfs-compression-type xz   --memtest none --win32-loader false

# Copie de la configuration complète du dépôt (listes de paquets, hooks, includes.chroot)
cp -a --no-preserve=ownership "$CFG_SRC/package-lists" config/
cp -a --no-preserve=ownership "$CFG_SRC/hooks" config/
cp -a --no-preserve=ownership "$CFG_SRC/includes.chroot" config/
chmod 755 config/hooks/normal/*

# Binaires llama.cpp (llama-server + backends CPU dynamiques)
INC=config/includes.chroot
mkdir -p "$INC/opt/llama" "$INC/opt/modeles"
cp -a --no-preserve=ownership "$LLAMA"/llama-server "$LLAMA"/lib*.so* "$INC/opt/llama/"
cp -a --no-preserve=ownership "$LLAMA/LICENSE" "$INC/opt/llama/LICENSE-llama.cpp" 2>/dev/null || true

# Modèles GGUF stockés SANS compression dans /modeles à la racine de l'ISO
mkdir -p config/includes.binary/modeles
cp "$MODELES/$QWEN_FILE" "$MODELES/$LFM_FILE" config/includes.binary/modeles/

echo "== Construction de l'ISO Mini IA Code $VERSION"
lb build

ISO=$(ls -1 *.iso 2>/dev/null | head -1)
[ -n "$ISO" ] || { echo "Échec : aucune ISO produite" >&2; exit 1; }
mkdir -p "$SORTIE"
mv "$ISO" "$SORTIE/mini-ia-code-${VERSION}.iso"
cd "$SORTIE"
ls -lh "mini-ia-code-${VERSION}.iso"
sha256sum "mini-ia-code-${VERSION}.iso" > "mini-ia-code-${VERSION}.iso.sha256"
cat "mini-ia-code-${VERSION}.iso.sha256"
