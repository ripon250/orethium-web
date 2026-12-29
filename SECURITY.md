# Security policy

Orethium 0.11 is experimental developer software. No version is approved here for real funds. Independent security review, production infrastructure and a public network launch are outstanding.

## Reporting a concern

Please keep sensitive findings, indicators and affected user details out of public issues, pull requests and social media. In this repository open **Security → Report a vulnerability** if GitHub makes it available. Otherwise ask for a confidential reporting channel without describing the issue. Keep details offline until a maintainer provides a verified channel. [@orethium_qt](https://x.com/orethium_qt) is for public updates only.

Include the affected version and commit, platform, expected behavior, observed behavior and a minimal test using disposable data. Redact private keys, phrases, PINs, raw wallet exports, passwords, IP addresses, local account names and session identifiers. Never send an actual wallet file. Test only your own isolated installation.

There is no funded bounty, guarantee of response time or permission to test third-party services. See the [local review policy](release/SECURITY.md) for the proposed triage process.

## What to verify

- Start a new Devnet with its own keys and preserve the printed genesis pin separately.
- Check the [hybrid signature requirements](docs/QUANTUM-SECURITY.md) and verify release files using an independently trusted development key pin.
- Review [release limitations](release/MAINNET.md) before changing a network configuration.
- Keep test keys and the recovery material for separate savings approvals independent of real wallets.
