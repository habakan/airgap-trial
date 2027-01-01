# Airgap trial

Try an air-gapped Bitcoin transaction in the browser with a public test seed, on [Mutinynet](https://mutinynet.com/), a signet with a block about every 30 seconds. Never use it for coins with value.

**[Open the trial](https://habakan.github.io/airgap-trial/)** · [with BitHanko](https://habakan.github.io/airgap-trial/?signer=bit-hanko) · [with SeedSigner](https://habakan.github.io/airgap-trial/?signer=seedsigner) · [with Goldfish](https://habakan.github.io/airgap-trial/?signer=goldfish)

| Pico | BitHanko |
|---|---|
| <img src="docs/walkthrough-pico.gif" alt="Walkthrough with the Pico signer" width="400"> | <img src="docs/walkthrough-bit-hanko.gif" alt="Walkthrough with BitHanko" width="400"> |

| SeedSigner | Goldfish |
|---|---|
| <img src="docs/walkthrough-seedsigner.gif" alt="Walkthrough with SeedSigner" width="400"> | <img src="docs/walkthrough-goldfish.gif" alt="Walkthrough with Goldfish" width="400"> |

The walkthroughs stop before broadcasting, and play at 1.5× speed.

The page is a demo wallet with a signer beside it: Pico, BitHanko, SeedSigner or [Goldfish](https://goldfish.getalby.com/), Alby's signer. The two exchange the transaction only as QR codes. The BitHanko demo itself is not modified: the page answers its camera request with whatever part of the wallet's QR is inside the phone's aiming frame, and decodes the signed QR it displays.

SeedSigner is [seedsigner-pico](https://github.com/habakan/seedsigner-pico), an unofficial port of SeedSigner's Python to the Pico 2, running in the browser on MicroPython. It starts on testnet here. It is not affiliated with the SeedSigner project.

Goldfish runs its own unmodified firmware, built for the browser from Alby's repository. `site/goldfish.html` replaces the page that Goldfish ships for it, so that the camera sees the wallet instead of sample pictures. The case is redrawn, and this trial is not affiliated with Alby. Real Goldfish and BitHanko cameras face away from the screen; here the camera looks to the left.

The wallet exchanges and checks PSBTs with Sparrow's own code. Sparrow's libraries, drongo at the commit Sparrow 2.5.7 uses and hummingbird 1.7.6, are compiled from Java to WebAssembly with TeaVM. They split the PSBT into the animated QR, reassemble the signed one, and verify its signatures before the page offers to broadcast. The rest of the wallet is not Sparrow: building the transaction, the camera and the screens belong to this page. Taproot signatures are not supported, because drongo verifies them with a native library.

The wallet's layout, labels and signing steps follow Sparrow 2.5.7, so what you learn here carries over to it. It is a redrawn demo, not affiliated with Sparrow Wallet, and leaves out what it does not support.

## Layout

| Path | What it is |
|---|---|
| `site/index.html` | The trial page |
| `sparrow-core` | Builds Sparrow's libraries for the browser, with stand-ins for the few Java classes TeaVM lacks |
| `vendor/drongo` | Sparrow's Bitcoin library |
| `vendor/bitwasm-signer-pico` | Firmware built for the browser, embedded as the signer |
| `vendor/bit-hanko` | The BitHanko testnet demo, embedded as another signer |
| `vendor/seedsigner-pico` | SeedSigner on the Pico, and its page for the browser |
| `vendor/goldfish`, `site/goldfish.html` | Goldfish's firmware, and the page that runs it here |

Only testnet builds belong in `dist`. The installable BitHanko web app stays out, because it holds real seeds.

## Build

Needs Emscripten, Rust through rustup, CMake, Ninja, uv, pnpm, Node 22 or later, JDK 25, Maven and GNU Make 4 (on macOS, `brew install make`).

```sh
git clone --recurse-submodules --shallow-submodules https://github.com/habakan/airgap-trial
cd airgap-trial
make
python3 -m http.server -d dist
```

The build fails if a local path ends up in `dist`.

## Walkthrough video

`walkthrough/record.mjs` drives the trial with the Pico or BitHanko signer in headless Chromium and records it, from loading the test SeedQR to scanning the signed transaction back into the wallet. It does not broadcast. Serve `dist` first, then:

```sh
cd walkthrough && pnpm install
CHROME=<path to a Chromium binary> node record.mjs pico http://localhost:8000/   # or bit-hanko
```

With `CLIPS=1` it hides the captions and writes where each step happens; `node clips.mjs pico` then cuts the short clips the page's guide plays into `site/clips/`. The video lands in `walkthrough/out/`; the GIFs in `docs/` were made from it with ffmpeg at 640 px and 6 fps. The run needs a confirmed UTXO on one of the test wallets; `mutinynet-cli onchain <address>` gets one from the [faucet](https://faucet.mutinynet.com/).

## Hosting

Publish this from an origin that does not also serve a signer holding real seeds. Pages under one `github.io` account share an origin, and so share browser storage.

## License

MIT. See `LICENSE`. Third-party files in `dist` keep their own licenses, which are published next to them.
