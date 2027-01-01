// Checks the built wasm against PSBTs made with @scure/btc-signer from a public test seed
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { load } from "./target/runtime/org/teavm/backend/wasm/wasm-gc-module-runtime.min.js";

const read = path => readFileSync(new URL(path, import.meta.url));
const { unsigned, signed, signedTrimmed, tampered, tamperedTrimmed, otherTransaction } = JSON.parse(read("vectors.json"));
const core = (await load(new Uint8Array(read("target/web/sparrow-core.wasm")))).exports;

const parts = core.encode(signed, 70).split("\n");
assert.ok(parts.length > 1 && parts.every(part => /^UR:CRYPTO-PSBT\/[0-9A-Z/-]+$/.test(part)));
assert.equal(core.receive(parts[0]), "");
assert.ok(core.percent() > 0);
core.reset();
assert.equal(core.percent(), 0);
assert.equal(parts.map(part => core.receive(part)).find(Boolean), signed);

const merged = core.combine(unsigned, signed);
assert.equal(core.combine(unsigned, merged), merged);
assert.throws(() => core.combine(unsigned, tampered), /does not verify/);
// SeedSigner and Goldfish return only the transaction and its signatures
assert.equal(core.combine(unsigned, signedTrimmed), merged);
assert.throws(() => core.combine(unsigned, tamperedTrimmed), /does not verify/);
assert.throws(() => core.combine(unsigned, otherTransaction), /another transaction/);
assert.throws(() => core.combine(unsigned, unsigned), /not fully signed/);
assert.throws(() => core.combine(unsigned, "00"), /truncated|magic/);
console.log("sparrow-core: ok");
