# Orethium · Web client

TypeScript frontend, wallet interface, landing pages and original design assets.

**Build 21 · Devnet only** · [Core source](https://github.com/ripon250/orethium/tree/v0.11.0-dev.21) · [Downloads](https://github.com/ripon250/orethium/releases/tag/v0.11.0-dev.21) · [Project updates](https://x.com/orethium_qt)

This focused source checkout shares build dependencies with the core. Use the integration workspace below. Use disposable credentials and test assets. Suite 04 requires both ML-DSA-65 and SLH-DSA-SHA2-192f. This release has no production approval or external audit.

## Test changes with the rest of the project

Clone the matching release next to this directory. From that checkout, verify and apply this component to a fresh integration copy. Node.js 24.21 or later, Python 3.11 or later and stable Rust are used by the project. Apple builds require Xcode.

```sh
git clone --branch v0.11.0-dev.21 --depth 1 https://github.com/ripon250/orethium.git ../orethium-base
cd ../orethium-base
python release-tools/components.py integrate web ../integration --source ../orethium-web
cd ../integration
npm ci --ignore-scripts
npm run check:typescript
```

SOURCE.json records the exact upstream Git tree and SHA-256 digest of each supplied source. Run the integration command with --edited only for changes you have reviewed. The tool refuses to overwrite an existing integration folder. Work on TypeScript sources before running npm run build:typescript.

[Operating guide](https://github.com/ripon250/orethium/blob/v0.11.0-dev.21/docs/BUILD-21.md) · [Security policy](https://github.com/ripon250/orethium/blob/v0.11.0-dev.21/SECURITY.md)
