# System requirements — Mini IA Code 0.1.5 (Debian)

| | RAM | What works |
|---|---|---|
| **Minimum** | **4 GB** | **Discussion** mode (LFM3 1.7B) only. Code mode may start but will be very slow or stall. |
| **Minimum for coding** | **6 GB** | **Code** (Qwen3.5 4B), Discussion and Automatic modes. |
| **Recommended** | **8 GB** | Everything, with headroom for the browser, the editor and the code tester. |

## Why these numbers
Measured in a virtual machine (4,096-token context, only one model loaded at a time):

- System alone at idle: about **1.2 GB**.
- LFM3 1.7B (Discussion): about **1.2 GB**, about **2.4 GB** in total.
- Qwen3.5 4B (Code): **2.9 to 3.6 GB**, about **4.2 to 4.8 GB** in total.

## Other requirements
- CPU: 64-bit (amd64) PC; 4 cores with AVX2 recommended for good AI speed.
- Boot: BIOS or UEFI. **Secure Boot can stay enabled**.
- USB stick: **16 GB minimum** (the ISO is 4.7 GB). USB 3.0 recommended.
- Disk install: 20 GB free recommended (SSD preferred).
