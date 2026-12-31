import sys
p, model = sys.argv[1], sys.argv[2]
txt = open(p).read()

# 1. Copy GGUF model directly into ISO /models/
needle = '    XORRISO_ARGS+=('
inject = '    mkdir -p "$IMAGEDIR/models"\n    cp -f "' + model + '" "$IMAGEDIR/models/LFM3-1.7B-OPUS55-FRONTEND-CODER-heretic-Q4_K_M.gguf"\n'
assert needle in txt, 'XORRISO_ARGS needle not found'
txt = txt.replace(needle, inject + needle, 1)

# 2. Omit dracut network/autoinstaller modules
txt = txt.replace(
    '--force-add "vmklive autoinstaller" --omit systemd',
    '--force-add "vmklive" --omit "systemd network network-legacy autoinstaller"'
)

# 3. Add "Installer Azatoth 0.1.4 mini sur ce PC" entry to GRUB UEFI menu
grub_needle = '        write_entry "${ENTRY_TITLE}" "linux${id_sfx}" \\\n            "$BOOT_CMDLINE $cmdline" "$dtb"'
grub_add = grub_needle + '\n        write_entry "Installer Azatoth 0.1.4 mini sur ce PC" "install${id_sfx}" \\\n            "$BOOT_CMDLINE azatoth.install $cmdline" "$dtb"'
assert grub_needle in txt, 'grub write_entry needle not found'
txt = txt.replace(grub_needle, grub_add, 1)

# 4. Build UEFI efiboot.img with mkfs.vfat + mtools (no loop vfat mount required)
start_m = '    # Create EFI vfat image.'
end_m = '    rm -rf "$GRUB_EFI_TMPDIR"'
i1 = txt.index(start_m)
i2 = txt.index(end_m) + len(end_m)
new_efi = '\n'.join([
    '    # Create EFI vfat image using mkfs.vfat + mtools (no loop vfat mount required)',
    '    truncate -s 24M "$GRUB_DIR"/efiboot.img',
    '    "$VOIDTARGETDIR"/usr/bin/mkfs.vfat -F16 -S 512 -n "grub_uefi" "$GRUB_DIR/efiboot.img" >/dev/null 2>&1',
    '    mmd -i "$GRUB_DIR/efiboot.img" ::/EFI ::/EFI/BOOT',
    '    mkdir -p "$IMAGEDIR/EFI/BOOT"',
    '    build_grub_image() {',
    '        local GRUB_ARCH="$1" EFI_ARCH="$2"',
    '        xbps-uchroot "$VOIDTARGETDIR" grub-mkstandalone -- \\',
    '             --directory="/usr/lib/grub/${GRUB_ARCH}-efi" \\',
    '             --format="${GRUB_ARCH}-efi" \\',
    '             --output="/tmp/boot${EFI_ARCH,,}.efi" \\',
    '             "boot/grub/grub.cfg" || die "Failed to generate EFI loader"',
    '        mcopy -i "$GRUB_DIR/efiboot.img" "$VOIDTARGETDIR/tmp/boot${EFI_ARCH,,}.efi" "::/EFI/BOOT/BOOT${EFI_ARCH^^}.EFI"',
    '        cp -f "$VOIDTARGETDIR/tmp/boot${EFI_ARCH,,}.efi" "$IMAGEDIR/EFI/BOOT/BOOT${EFI_ARCH^^}.EFI"',
    '    }',
    '    cp -a "$IMAGEDIR"/boot "$VOIDTARGETDIR"',
    '    build_grub_image i386 ia32',
    '    build_grub_image x86_64 x64',
    '    if [ -e "$VOIDTARGETDIR"/boot/memtest86+/memtest.efi ]; then',
    '        cp "$VOIDTARGETDIR"/boot/memtest86+/memtest.efi "$BOOT_DIR"',
    '    fi',
])
txt = txt[:i1] + new_efi + txt[i2:]
open(p, 'w').write(txt)

# 5. Add "Installer Azatoth 0.1.4 mini sur ce PC" entry to BIOS Syslinux menu
import os
iso_cfg = os.path.join(os.path.dirname(p), 'isolinux', 'isolinux.cfg.in')
itxt = open(iso_cfg).read()
ineedle = 'LABEL linuxram'
iadd = '''LABEL install
MENU LABEL Installer Azatoth 0.1.4 mini sur ce PC
KERNEL /boot/vmlinuz
APPEND initrd=/boot/initrd root=live:CDLABEL=VOID_LIVE init=/sbin/init ro rd.luks=0 rd.md=0 rd.dm=0 loglevel=4 vconsole.unicode=1 vconsole.keymap=@@KEYMAP@@ locale.LANG=@@LOCALE@@ @@BOOT_CMDLINE@@ azatoth.install

LABEL linuxram'''
assert ineedle in itxt, 'isolinux needle not found'
itxt = itxt.replace(ineedle, iadd, 1)
open(iso_cfg, 'w').write(itxt)
print('PATCH_MKLIVE_OK')
