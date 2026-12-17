# Check the claims for tetherto/qvac#6363

The rules of [#6363](https://github.com/tetherto/qvac/pull/6363) are formally verified in [LexLean](https://github.com/UOR-Foundation/lexlean), a language where the specification, the Lean proofs and the code are all one model. The TypeScript in #6363 is written by hand and tested against that model. This folder lets you re-check both. You need Node.js 22 or later.

```sh
npm install
npm run verify
```

This checks the 19 theorems with Lean on your machine, in a few seconds. It sends nothing and needs no Lean installation.

| Claim | Command | What you should see |
|---|---|---|
| The rules hold | `npm run verify` | 19 of 19 theorems proved by Lean |
| The code in #6363 follows the rules | `node verify.mjs --code <qvac>/packages/inference` | 122 download and cache cases, 22 retry cases and 1,008 groups of callers: 0 differ. The flipped file is refused |
| SDK 0.27.0 accepts a wrong file | `node verify.mjs --sdk <folder>` | ACCEPTED, and the engine got WRONG BYTES. The split model is REFUSED |
| Try the rules yourself | `npm run page` | The model opens in your browser, from your machine, with no outside server |

For `--code`, check out the pull request, then run `npm install` and `npm run build:test` in `packages/inference`. The check takes about three minutes. The expected answers are computed from the model at that moment, not read from a file.

For `--sdk`, run `npm install @qvac/sdk@0.27.0` in an empty folder and pass that folder.

## What is proved

| Rule | Where |
|---|---|
| A load that names a hash is accepted only if the hash comparison succeeded | `ownHashAlwaysMatches` |
| A load that names two different hashes is never accepted | `conflictNeverAccepted` |
| A shared download gives each caller the answer it would get alone, unless neither the caller nor the record has a hash | `joinedAnswersAsAlone` |
| A caller is refused for good when its own check failed | `ownFailureIsFinal` |
| A caller with a hash tries again when the shared download failed against the record | `hashSurvivesAWrongRecord` |
| Deleting a single-file model does not clear blocks that a running download of it reads | `runningBlocksAreKept` |

The other 13 are in `model/app/src/*Proofs.lex.tex`.

## What is not proved

- The TypeScript. It is tested against the model with a stub registry client and a stub engine.
- That SHA-256 is computed correctly, or that a file stays unchanged after its check.
- The delete rule is proved in the model for single files. Split models are covered by a test only. Its TypeScript is covered by tests in #6363, not by this folder.
- A real model download, a real engine, and the browser build of the SDK.

I work with the UOR Foundation, which maintains LexLean. Licensed under MIT or Apache-2.0.
