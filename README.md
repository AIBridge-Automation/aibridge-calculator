# AIBridge Calculator

Preparation baseline for the **AIBridge Automation** multi-stage supervised calculator test project (`baldwinmb3-ops/aibridge-calculator`).

## Purpose

This repository is the test project for proving that the ChatGPT Supervisor can coordinate successive isolated Cursor worker assignments through GitHub, independently verify committed results and test evidence, and advance across stages without manual prompt relaying or PowerShell restarts between stages.

## Current Status

- **Stage:** Preparation baseline only (`CALC-AUTO-PREP-01`).
- **Application code:** None yet. Calculator features will be implemented in subsequent supervised stage assignments on chained `aibridge/*` branches without merging into `main`.
- **Governance:** Independent offline verification, strict allowed-file enforcement, credential isolation, restricted worker egress, and verified-to-committed file byte integrity apply to all stages.
