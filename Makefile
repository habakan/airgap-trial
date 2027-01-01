.DEFAULT_GOAL := dist
PICO := vendor/bitwasm-signer-pico
HANKO := vendor/bit-hanko
CORE := sparrow-core/target
MVN ?= mvn

.PHONY: dist pico hanko core check-paths clean

pico:
	git -C $(PICO) submodule update --init components/parts
	[ -d $(PICO)/third_party/secp256k1 ] || $(MAKE) -C $(PICO) deps-host
	cd $(PICO) && ./tools/build/toolchain.sh
	$(MAKE) -C $(PICO) check-repro
	$(MAKE) -C $(PICO) web TESTNET=1 TEST_SEED=1

hanko:
	cd $(HANKO) && pnpm install --frozen-lockfile && pnpm build:web

# TeaVM lacks writeBytes, and drongo's JNI and logging classes are replaced by those in sparrow-core/src
core:
	rm -rf $(CORE) && mkdir -p $(CORE)/drongo
	cp -R vendor/drongo/src/main/java/com vendor/drongo/src/main/java/org $(CORE)/drongo/
	rm $(CORE)/drongo/org/bitcoin/Secp256k1Context.java $(CORE)/drongo/org/bitcoin/NativeSecp256k1.java
	find $(CORE)/drongo -name '*.java' ! -name Drongo.java -exec perl -pi -e 's/org\.slf4j\.Logger/trial.log.Logger/; \
	  s/(\w+)\.writeBytes\((.*)\);/{ byte[] w = $$2; $$1.write(w, 0, w.length); }/' {} +
	$(MVN) -q -B -f sparrow-core/pom.xml process-classes
	cd sparrow-core && node test.mjs

dist: pico hanko core
	rm -rf dist && mkdir -p dist/bit-hanko
	W=$(PICO)/build/web-signet; for f in signer.html send_support.js send_support.wasm \
	  jsQR.min.js jsQR-LICENSE.txt html2canvas.min.js html2canvas-LICENSE.txt; do cp $$W/$$f dist/; done
	cp site/index.html dist/
	cp -R $(HANKO)/dist-web/. dist/bit-hanko/
	cp -R site/clips dist/
	cp $(CORE)/web/sparrow-core.wasm dist/
	cat sparrow-core/THIRD-PARTY.txt vendor/drongo/LICENSE > dist/sparrow-core-LICENSE.txt
	cp $(CORE)/runtime/org/teavm/backend/wasm/wasm-gc-module-runtime.min.js dist/teavm-runtime.js
	touch dist/.nojekyll
	$(MAKE) check-paths

# Rust and C builds can embed the builder's home directory, and everything in dist is published
check-paths:
	@if grep -rlaE '/Users/[a-zA-Z]|$(HOME)/' dist; then echo "a local path is in dist"; exit 1; fi

clean:
	rm -rf dist $(CORE)
