# Mini IA Code 0.1.5 — Product sheet

A small Linux distribution (Debian 12) with a French coding AI, **100% offline**. It boots from a USB stick without touching Windows, and can also be installed on the disk.

- **Coding AI**: Qwen3.5 4B. **Chat AI**: LFM3 1.7B. Only one model loaded at a time, with Code, Discussion and Automatic modes.
- Code tester in its own window, editor, system-wide copy/paste (CopyQ).
- **Secure Boot**: works while enabled.
- Download: 4.7 GB ISO, available on MEGA.

## System requirements

| | Limited config | Minimum config | Recommended config |
|---|---|---|---|
| **Use** | Discussion only | Code + discussion | Code + discussion, comfortable |
| **RAM** | 4 GB | 6 GB | 8 GB or more |
| **CPU** | 64-bit (amd64), 2 cores | 64-bit, 4 cores | 64-bit, 4+ cores with AVX2 (Ryzen, recent Intel Core) |
| **USB stick** | 8 GB | 8 GB | 16 GB or more, USB 3.0 |
| **Disk (if installed)** | 15 GB | 15 GB | 20 GB or more, SSD |
| **Boot** | BIOS or UEFI | BIOS or UEFI | UEFI, Secure Boot on or off |

**Limited config**: Discussion mode works normally. Code mode may start but will be very slow or stall due to lack of memory.

**8 GB stick**: the ISO takes 4.7 GB, leaving about 2.5 GB to save your projects, plenty for web apps.

## Where these numbers come from
Measured in an 8 GB virtual machine (4,096-token context):

- system alone at idle: about 1.2 GB,
- with LFM3 1.7B (Discussion): about 2.4 GB in total,
- with Qwen3.5 4B (Code): about 4.2 to 4.8 GB in total.
