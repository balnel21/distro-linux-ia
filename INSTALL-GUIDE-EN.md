> **New lightweight edition (2 GB RAM)**: for **Azatoth 0.1.3 mini** (Void Linux + IceWM + llama.cpp), see the [Azatoth 0.1.3 mini Installation Guide (EN)](azatoth/INSTALL-GUIDE-AZATOTH-EN.md).

# Mini IA Code installation guide (v0.1.2)

Mini IA Code is a small Linux distribution (Debian 12) with a French coding AI. It works **offline**. This guide explains, step by step, how to put it on a USB stick, boot from it, and optionally install it on the hard disk.

## What you need

- A Windows PC (the Rufus steps below are for Windows).
- A USB stick of at least **8 GB** (16 GB recommended if you want to keep your projects). **Everything on the stick will be erased.**
- About 3 GB of free disk space for the downloads.

## 1. Download the files

On the v0.1.2 release page on GitHub (repository `balnel21/distro-linux-ia`, *Releases*), download:

- `mini-ia-code-v0.1.2.iso.001`
- `mini-ia-code-v0.1.2.iso.002`
- `assembler-v0.1.2.bat`

Put the 3 files in the **same folder**.

## 2. Assemble the ISO with the .bat file

1. Double-click `assembler-v0.1.2.bat`.
2. It joins the two parts and creates `mini-ia-code-v0.1.2.iso`.
3. It then shows the **SHA256** checksum of the ISO and the expected checksum. **They must be identical.** If they differ, a download is incomplete: download the parts again and retry.

On Linux or macOS, without the .bat:

```
cat mini-ia-code-v0.1.2.iso.001 mini-ia-code-v0.1.2.iso.002 > mini-ia-code-v0.1.2.iso
sha256sum mini-ia-code-v0.1.2.iso
```

## 3. Write the ISO to the USB stick

### Option A: Rufus in DD mode (simplest)

1. Download Rufus from https://rufus.ie and start it.
2. Under **Device**, select your USB stick.
3. Click **SELECT** and choose `mini-ia-code-v0.1.2.iso`.
4. Click **START**. If Rufus asks for the write mode, choose **Write in DD Image mode**.
5. Accept that the stick will be erased and wait until it finishes.

With this option the stick works, but **saved projects are lost when the PC is switched off**.

### Option B: Rufus in ISO mode with persistence (to keep your projects)

1. In Rufus, select the stick and the ISO as above.
2. If a **"Persistent partition size"** slider is shown, set it (for example 4 GB or more).
3. Click **START** and choose **Write in ISO Image mode** (not DD), otherwise persistence is not created.
4. Rufus creates a partition named `persistence`. Mini IA Code boots with the `persistence` option, so saved projects are kept after a reboot.

> **Warning:** USB sticks written with **v0.1.0** never used the persistence partition, even when Rufus had created it. You must **rewrite the stick with v0.1.2** for projects to be kept.

### Option C: Ventoy

1. Install Ventoy on the stick (https://www.ventoy.net, `Ventoy2Disk.exe` on Windows).
2. Copy `mini-ia-code-v0.1.2.iso` onto the stick like an ordinary file.
3. Boot from the stick and choose the ISO in the Ventoy menu.

For persistence with Ventoy, see the persistence section of README-FR.md.

### On Linux

```
sudo dd if=mini-ia-code-v0.1.2.iso of=/dev/sdX bs=4M status=progress conv=fsync
```

Replace `/dev/sdX` with your stick (check the letter carefully: everything on it will be erased).

## 4. Boot the PC from the stick

1. Leave the stick plugged in and restart the PC.
2. Right at startup, press the **boot menu** key several times: usually **F12**, **F8**, **F11**, **Esc** or **Del**, depending on the brand (Dell: F12, HP: F9 or Esc, Lenovo: F12, Asus: Esc or F8, Acer: F12).
3. Select the USB stick in the list.
4. If the PC refuses to boot from the stick, disable **Secure Boot** in the BIOS/UEFI setup (Del or F2 at startup).

To go back to Windows: shut down, remove the stick, and switch the PC on again.

## 5. First boot

1. The Mini IA Code boot menu appears. Leave **"Live system (amd64)"** selected and press **Enter**.
2. Booting can take a few minutes, especially from a slow USB stick.
3. The **Atelier IA Code** opens full screen: the AI and the code editor on the left, the desktop (**Bureau**) on the right.
4. Wait until the status shows that the AI is ready before asking it for an application.

### Saving an application

- In the code window, click **"💾 Enregistrer sur le Bureau"** (Save to the desktop), or press **Ctrl+S**.
- If the project has no name yet, you are asked for one.
- The application then appears as an icon on the desktop. Double-click it to launch it; it opens in a window with a **"✕ Fermer"** (Close) button (or the Esc key).

Without persistence (option A), saved applications disappear at shutdown. With persistence (option B), they are still there after a reboot.

## Usage (new in v0.1.2)

**Icons always shown on the desktop**

- **Traitement de texte** (word processor): a simple editor with bold, italic, underline, headings, lists, alignment and font size.
  - **Nouveau** (New): starts an empty document.
  - **Ouvrir** (Open): lists the documents in Documents and opens one.
  - **Enregistrer** (Save, or **Ctrl+S**): saves the document to Documents; a name is asked if it has none.
  - **Transformer en application** (Turn into app): saves the document as an app with its own desktop icon.
  - **✕ Fermer** (Close): closes the window.
- **Documents**: opens a window listing the word processor documents.
- **Applications**: holds the apps removed from the desktop.
- **Corbeille** (Trash): deleted apps and documents are moved here. Open it to **Restaurer** (Restore) an item or **Vider la corbeille** (Empty the trash).

**Pin an app**: right-click an app icon, then **« Retirer du Bureau »** (Remove from desktop; it stays in the Applications folder) or **« Épingler au Bureau »** (Pin to desktop).

**Copy / paste**: **Ctrl+C**, **Ctrl+X** and **Ctrl+V** work in the word processor, the AI chat, the code editor and app windows, and between them. Right-click in these areas to get the **Couper / Copier / Coller** (Cut / Copy / Paste) menu.

**Closing windows**: every window (word processor, folders, apps) has a **« ✕ Fermer »** button. The AI panel can never be closed: it can only be collapsed with **« ◀ Réduire »** and reopened with **« ✦ IA »**.

**Keyboard**: at the top of the AI panel, the **⌨** selector chooses **AZERTY (fr)**, **QWERTY (us)** or **Español (es)**. **Alt+Shift** also switches between layouts. The choice is kept after a reboot (with persistence).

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

### Precautions when installing alongside Windows

- **Make a backup** of your important files before any installation.
- If **BitLocker** is enabled, get your **BitLocker recovery key** (Microsoft account: https://account.microsoft.com/devices/recoverykey) and turn BitLocker off before installing. Otherwise the Windows partition cannot be shrunk, and Windows may ask for this key at startup.
- **Turn off Windows Fast Startup**: Control Panel → Power Options → "Choose what the power buttons do" → uncheck "Turn on fast startup". Then **shut Windows down** completely.
- Leave at least **8 GB**, preferably **20 GB**, of free space for Mini IA Code.
- After the Windows partition is shrunk, Windows may run a disk check (**chkdsk**) on its first start: this is normal, let it finish.
- Boot the stick in the same mode (UEFI or BIOS) as Windows.

## Known limitations

- Installation was tested only in a virtual machine (QEMU), in **BIOS** mode. Installation in **UEFI has not been tested**, nor on a real Windows PC.
- If in doubt, use the USB stick: it never modifies the hard disk.
