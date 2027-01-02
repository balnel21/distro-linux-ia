> ⚠️ **OBSOLETE — Mini IA Code (Debian).** Kept for anyone curious who wants to try the early versions. Use [Azatoth 8](https://github.com/balnel21/distro-linux-ia/releases/tag/v0.2.1) (Void based). The old Debian ISOs and patches have been removed from MEGA; see the [GitHub releases](https://github.com/balnel21/distro-linux-ia/releases) for files still available there.

> **Lightweight edition (2 GB RAM)**: for **Azatoth mini** (Void Linux + IceWM + llama.cpp), see the [Azatoth Installation Guide (EN)](azatoth/INSTALL-GUIDE-AZATOTH-EN.md).

# Mini IA Code 0.1.6.1 installation guide

Mini IA Code is a small Linux distribution (Debian 12) with a French coding AI. It works **offline**. This guide explains, step by step, how to put it on a USB stick, boot from it, and optionally install it on the hard disk.

Version 0.1.6.1 targets PCs with **8 GB of RAM**. It includes two local AI models, served by **llama.cpp**:

- **Qwen3.5 4B** for code;
- **LFM3 1.7B** for conversation.

Only one model is loaded at a time.

## What you need

Minimum:

- A 64-bit (amd64) PC, BIOS or UEFI.
- A USB stick of at least **8 GB** (16 GB recommended), because the ISO is 4.7 GB. **Everything on the stick will be erased.**
- About 5 GB of free disk space to download the ISO (4.7 GB).

RAM: **4 GB** limited config (Discussion only), **6 GB** minimum config (Code), **8 GB recommended**. Details in the [product sheet](debian/SYSTEM-REQUIREMENTS-EN.md).

Recommended:

- **8 GB of RAM**.
- A USB stick of 16 GB or more, especially to use persistence and keep your projects.

Memory measured in an 8 GB virtual machine:

- About **1.2 GB** used at idle, right after boot.
- **llama-server**: about **2.9 to 3.0 GB** with Qwen3.5 4B (Code), and about **1.2 GB** with LFM3 1.7B (Discussion). Only one model is loaded at a time.

**Secure Boot can stay enabled**: Mini IA Code 0.1.6.1 boots through Debian's signed chain (shim signed by Microsoft, then GRUB signed by Debian). No key enrollment is needed.

## 1. Download the ISO

The full Mini IA Code 0.1.6.1 ISO is available **only on MEGA**, in the **Linux Azatoth** folder:

- `mini-ia-code-0.1.6.1.iso`

On GitHub (repository `balnel21/distro-linux-ia`, *Releases*, tag `v0.1.6.1`) you will only find:

- `mini-ia-code-0.1.6.1.iso.sha256`: the SHA256 checksum of the ISO;
- `verifier-mini-ia-code-0.1.6.bat`: a Windows script that checks the ISO;
- `mini-ia-code-0.1.6-sources.zip`: the sources and the guides.

**[Download mini-ia-code-0.1.6.1.iso from MEGA](https://mega.nz/#!qgAElb6R!fqBqFoSGTmzAj9znpyszBilujbYCEB-9rUrQVYZaZWQ)**

## 2. Check the ISO

On Windows, put `mini-ia-code-0.1.6.1.iso` and `verifier-mini-ia-code-0.1.6.bat` in the **same folder**, then double-click the .bat file. It shows the expected checksum and the checksum of the file: **OK** if the ISO is intact.

On Linux or macOS:

```
sha256sum mini-ia-code-0.1.6.1.iso
```

Compare the result with the contents of `mini-ia-code-0.1.6.1.iso.sha256`.

SHA256 of `mini-ia-code-0.1.6.1.iso` (4,744,806,400 bytes):

```
dd81b4189d62e76f8b7f90cc8505ff52e4b927e4e5513d76ba302043c0fdc070
```

## 3. Write the ISO to the USB stick

### Option A: Rufus in DD mode (simplest)

1. Download Rufus from https://rufus.ie and start it.
2. Under **Device**, select your USB stick.
3. Click **SELECT** and choose `mini-ia-code-0.1.6.1.iso`.
4. Click **START**. If Rufus asks for the write mode, choose **Write in DD Image mode**.
5. Accept that the stick will be erased and wait until it finishes.

With this option the stick works, but **saved projects are lost when the PC is turned off**.

### Option B: Rufus in ISO mode with persistence (to keep your projects)

1. In Rufus, select the stick and the ISO as above.
2. If a **"Persistent partition size"** slider is offered, set it (for example 4 GB or more).
3. Click **START** and choose **Write in ISO Image mode** (not DD), otherwise persistence is not created.
4. Rufus creates a partition named `persistence`. Mini IA Code boots with the `persistence` option, so saved projects are kept after a reboot.

### Option C: Ventoy

1. Install Ventoy on the stick (https://www.ventoy.net, `Ventoy2Disk.exe` on Windows).
2. Copy `mini-ia-code-0.1.6.1.iso` onto the stick, like an ordinary file.
3. Boot from the stick and choose the ISO in the Ventoy menu.

For persistence with Ventoy, see the "Keeping your applications" section of README-FR.md.

### On Linux

```
sudo dd if=mini-ia-code-0.1.6.1.iso of=/dev/sdX bs=4M status=progress conv=fsync
```

Replace `/dev/sdX` with your stick (check the letter carefully: everything on it will be erased).

## 4. Boot the PC from the stick

1. Leave the stick plugged in and restart the PC.
2. Right at startup, press the **boot menu** key several times: often **F12**, **F8**, **F11**, **Esc** or **Del** depending on the brand (Dell: F12, HP: F9 or Esc, Lenovo: F12, Asus: Esc or F8, Acer: F12).
3. Choose the USB stick in the list. On UEFI, choose the **UEFI** entry of the stick if both are offered.
4. **Secure Boot** can stay enabled. There is no key to enroll: shim and GRUB are Debian's, already trusted by Secure Boot PCs.

To go back to Windows: turn the PC off, remove the stick, turn it on again.

## 5. First boot

1. The Mini IA Code boot menu appears. Leave **"Live system (amd64)"** selected and press **Enter**.
2. Booting can take a few minutes, especially from a slow USB stick.
3. **Atelier IA Code** opens full screen: the AI and the code editor on the left, the **Desktop** on the right.
4. Wait until the status says the AI is ready (**"IA prête"**) before asking it for an application.

### Saving an application

- In the code pane, click **"💾 Enregistrer sur le Bureau"** (Save to the Desktop), or press **Ctrl+S**.
- If the project has no name yet, you are asked for one.
- The application then appears as an icon on the Desktop. Double-click it to launch it; it opens in a window with a **"✕ Fermer"** (Close) button (or the Esc key).

Without persistence (option A), saved applications disappear at shutdown. With persistence (option B), they are still there after a reboot.

## Usage

**AI modes**: in the AI panel, three buttons choose the model:

- **Code**: Qwen3.5 4B, to write or fix HTML, CSS and JavaScript.
- **Discussion**: LFM3 1.7B, to ask questions and chat.
- **Automatique** (Automatic): the default. A coding request uses the code model, a conversational question uses the conversation model. Switching models takes a few seconds.

**Code tester**: the **Testeur de code** icon is always on the Desktop. It opens the code preview and JavaScript errors in a separate desktop application, which you can close. The **"Tester le code"** button in the AI panel opens it too.

**CopyQ clipboard**: CopyQ starts automatically and keeps the history of the last 100 copied items. Open the terminal with **Ctrl+Alt+T** and type `copyq show` to show this history. Choose an item to put it back in the clipboard, then paste it with **Ctrl+V**.

**Icons always on the Desktop**

- **Word processor**: a small text editor with bold, italic, underline, headings, lists, alignment and text size.
  - **Nouveau** (New): starts an empty document.
  - **Ouvrir** (Open): lists the documents in the Documents folder and opens one.
  - **Enregistrer** (Save, or **Ctrl+S**): saves the document in Documents; a name is asked if it has none.
  - **Transformer en application** (Turn into an application): saves the document as an application, with its own Desktop icon.
  - **✕ Fermer** (Close): closes the window.
- **Documents**: opens a window listing the word processor documents.
- **Applications**: contains the applications removed from the Desktop.
- **Corbeille** (Trash): a deleted application or document is moved there. Open it to **Restore** an item or **Empty the trash**.

**Pinning an application**: right-click an application icon, then **"Retirer du Bureau"** (Remove from Desktop; it stays in the Applications folder) or **"Épingler au Bureau"** (Pin to Desktop).

**Copy / paste**: **Ctrl+C**, **Ctrl+X** and **Ctrl+V** work across the whole system, from one application to another: word processor, AI chat, code editor, code tester and application windows. A right-click shows the **Cut / Copy / Paste** menu.

**Closing windows**: every window (word processor, folders, applications, tester) has a **"✕ Fermer"** button. The AI panel can never be closed: it can only be collapsed with **"◀ Réduire"** and reopened with **"✦ IA"**.

**Keyboard**: at the top of the AI panel, the **⌨** selector lets you choose **AZERTY (fr)**, **QWERTY (us)** or **Español (es)**. **Alt+Shift** also switches layouts. The choice is kept after a reboot (with persistence).

Everything is stored in the projects folder, so it is kept with persistence.

## 6. Install Mini IA Code on the hard disk (optional)

The USB stick is enough to use Mini IA Code without changing the PC. If you want to install it on the disk:

1. Boot from the stick and, in the boot menu, choose **"Installer Mini IA Code sur ce PC"** (Install Mini IA Code on this PC).
2. The installer asks for the mode:
   - **"Utiliser tout le disque"** (Use the whole disk): **everything on the disk is erased**, including Windows and your files. For a dedicated PC.
   - **"Installer à côté de Windows"** (Install alongside Windows): Windows is kept. Its partition is shrunk to make room, and at startup a menu offers **Mini IA Code** or **Windows**.
3. Answer the questions on screen and confirm only when you are sure about the chosen disk.
4. At the end, reboot and remove the stick.

You can also start the installer from the desktop with **Ctrl+Alt+I**.

Once installed, the account is: user `ia`, password `live`.

On UEFI, a full install writes the signed bootloader and a fallback copy in `EFI/BOOT`, together with its `grub.cfg`, so the disk boots even if the firmware has no saved boot entry. Installing alongside Windows does not touch `EFI/BOOT`, which Windows may use: it only adds the **MiniIACode** boot entry.

### Precautions when installing alongside Windows

- **Make a backup** of your important files before any installation.
- If **BitLocker** is enabled, get your **BitLocker recovery key** (Microsoft account: https://account.microsoft.com/devices/recoverykey) and turn BitLocker off before installing. Otherwise the Windows partition cannot be shrunk, and Windows may ask for this key at startup.
- **Turn off Windows Fast Startup**: Control Panel → Power Options → "Choose what the power buttons do" → uncheck "Turn on fast startup". Then **shut Windows down** completely.
- Leave at least **8 GB**, preferably **20 GB**, of free space for Mini IA Code.
- After the Windows partition is shrunk, Windows may run a disk check (**chkdsk**) on its first start: this is normal, let it finish.
- Boot the stick in the same mode (UEFI or BIOS) as Windows.

## Known limitations

- Boot and installation were tested in a virtual machine (QEMU): live BIOS, live UEFI with Secure Boot enabled, and a full install to a blank disk in UEFI with Secure Boot enabled, then booting the installed disk without the stick. Installation alongside Windows and installation on a real PC have not been tested.
- The code tester may show a JavaScript error from its default sample when the HTML is replaced: this is cosmetic only.
- If in doubt, use the USB stick: it never modifies the hard disk.

---

## Rebuild the ISO from source

The ready-to-use ISO is available only on MEGA ("Linux Azatoth" folder; the older 0.1.5 ISO has been removed from MEGA). If you want to rebuild the 0.1.6.1 ISO from scratch on Debian 12 (amd64), the GitHub repository includes the full `live-build` configuration and the self-contained build script:

```bash
./debian/scripts/construire-iso-0.1.6.1.sh --preflight
sudo ./debian/scripts/construire-iso-0.1.6.1.sh
```

See [`debian/README.md`](debian/README.md) for details (automatic Hugging Face model downloads with SHA-256 verification and `llama.cpp` `b13876`).
