# Stockfish corresponding source and notices

This directory contains two upstream engine builds and one NVChess adapter. See also the repository's `THIRD_PARTY_NOTICES.md` and `LICENSE`. These source pointers identify the exact upstream revisions of the distributed artifacts, not merely the latest version of the projects. The full GPLv3 license is in the upstream source releases and the repository root. The matching upstream source archives and build instructions are listed here to accompany the corresponding object code; source-access checks below support public source admission, not a declaration that object-code distribution has been qualified.

## Stockfish.js 17.1, the current JS and WASM

Copyright 2025 Chess.com, LLC. Based on Stockfish by T. Romstad, M. Costalba, J. Kiiski, G. Linscott and other contributors. Net by Linmiao Xu (linrock). License GPLv3.

- Exact revision: [`nmrugg/stockfish.js@602fd7e1a571a2be71f242942db90483731f2a1f`](https://github.com/nmrugg/stockfish.js/tree/602fd7e1a571a2be71f242942db90483731f2a1f)
- [Complete revision source archive](https://codeload.github.com/nmrugg/stockfish.js/tar.gz/602fd7e1a571a2be71f242942db90483731f2a1f) (independently retrieved and SHA-256 verified: 147,882,277 bytes, `d524c31d77e2f929febe14e89bd3b20353a4269233a5010a006fd38be6c01d0a`), [source tree](https://github.com/nmrugg/stockfish.js/tree/602fd7e1a571a2be71f242942db90483731f2a1f/src), [AUTHORS](https://github.com/nmrugg/stockfish.js/blob/602fd7e1a571a2be71f242942db90483731f2a1f/AUTHORS), and [Copying.txt](https://github.com/nmrugg/stockfish.js/blob/602fd7e1a571a2be71f242942db90483731f2a1f/Copying.txt).
- [Build script](https://github.com/nmrugg/stockfish.js/blob/602fd7e1a571a2be71f242942db90483731f2a1f/build.js), [build helpers](https://github.com/nmrugg/stockfish.js/tree/602fd7e1a571a2be71f242942db90483731f2a1f/scripts), [network retrieval script](https://github.com/nmrugg/stockfish.js/blob/602fd7e1a571a2be71f242942db90483731f2a1f/scripts/net.sh), [Makefile](https://github.com/nmrugg/stockfish.js/blob/602fd7e1a571a2be71f242942db90483731f2a1f/src/Makefile), and [upstream build instructions](https://github.com/nmrugg/stockfish.js/blob/602fd7e1a571a2be71f242942db90483731f2a1f/README.md). Emscripten 3.1.7; the script documents `./build.js --all --only-lite` (lite multithreaded WASM). This is the upstream recipe, not a claim of a newly reproduced byte-identical build.
- [Lite net definitions](https://github.com/nmrugg/stockfish.js/blob/602fd7e1a571a2be71f242942db90483731f2a1f/src/lite_nets.h) name `nn-9067e33176e8.nnue` and no small network; [network artifact from official Stockfish infrastructure](https://tests.stockfishchess.org/api/nn/nn-9067e33176e8.nnue). Independently retrieved: 6,617,595 bytes, SHA-256 `9067e33176e8c5edb7aa8db6a3aedd012f84a1f39872e86357c6c2d0993f314d`; preserve network provenance.
- `stockfish.js` and `stockfish.wasm` byte-match `stockfish@17.1.0` package `src/stockfish-17.1-lite-51f59da.js` and `.wasm` respectively; SHA-256 `394c34ebd14658021daaaf5155a730308fc5ec6907ad852cd05e7f1c9f211dcd` and `2bf3dcc265a1db90d229e35aa4ce4a904c74f0ec6e5851703eaeca6ab6913e97`.

## Stockfish.wasm 0.10.0, retained historical worker and engine history

Niklas Fiekas's Stockfish WebAssembly port and original Stockfish contributors. GPL-3.0; this port predates NNUE and does not support NNUE or Syzygy tablebases according to the upstream README.

- Exact revision: [`niklasf/stockfish.wasm@a3675c0c24e031581d6e7b43bf38aeb01cf4a112`](https://github.com/niklasf/stockfish.wasm/tree/a3675c0c24e031581d6e7b43bf38aeb01cf4a112)
- [Complete revision source archive](https://codeload.github.com/niklasf/stockfish.wasm/tar.gz/a3675c0c24e031581d6e7b43bf38aeb01cf4a112) (verified 136,373 bytes, SHA-256 `01ed4e7262eb72f2a3b4f5412a61b047e3f304a4060f40bcad820901cd621719`), [source tree](https://github.com/niklasf/stockfish.wasm/tree/a3675c0c24e031581d6e7b43bf38aeb01cf4a112/src), [AUTHORS](https://github.com/niklasf/stockfish.wasm/blob/a3675c0c24e031581d6e7b43bf38aeb01cf4a112/AUTHORS) and [Copying.txt](https://github.com/niklasf/stockfish.wasm/blob/a3675c0c24e031581d6e7b43bf38aeb01cf4a112/Copying.txt).
- [Build scripts in package.json](https://github.com/niklasf/stockfish.wasm/blob/a3675c0c24e031581d6e7b43bf38aeb01cf4a112/package.json), [Makefile](https://github.com/niklasf/stockfish.wasm/blob/a3675c0c24e031581d6e7b43bf38aeb01cf4a112/src/Makefile), [preamble.js](https://github.com/niklasf/stockfish.wasm/blob/a3675c0c24e031581d6e7b43bf38aeb01cf4a112/preamble.js), [upstream build instructions](https://github.com/niklasf/stockfish.wasm/blob/a3675c0c24e031581d6e7b43bf38aeb01cf4a112/Readme.md). The exact package recipe uses Emscripten `^2.0.13`, `npm run-script prepare`, `make ARCH=wasm build -j` and the upstream preamble/copy steps.
- Retained `stockfish.worker.js` matches the 0.10.0 package (`f435a8e0569a485cf3d915522e1c3d7799d4d54d2d37539abd14923759c0b1c7` SHA-256); the historical older engine WASM also matches the 0.10.0 artifact. It is not the current Stockfish.js 17.1 build.

## NVChess integration

`worker.js` is the local adapter, supplied as source in this repository. No engine executable or behavior was changed by adding this file.

## Deployment gate

Public source admission records the independent download of exact current and historical upstream archives, the NNUE network, and build instructions. It does not assert a reproduced binary build or confirm that a deployed site serves these documents. Before any beta distribution or production promotion, independently verify the deployed corresponding-source path (including `/stockfish/SOURCE.md`, exact source/archive/network links and required notices) and a visible, accessible source-code link from the user interface; keep the correct source available alongside the object code. Do not promote if these checks fail.
