.DEFAULT_GOAL := dist
PICO := vendor/bitwasm-signer-pico
HANKO := vendor/bit-hanko
CORE := sparrow-core/target
GOLDFISH := vendor/goldfish/firmware
# make 3.81, which macOS ships, picks the wrong pattern rule in Goldfish's makefile
GMAKE ?= $(shell command -v gmake || echo make)
MVN ?= mvn

.PHONY: dist pico hanko goldfish core check-paths clean

pico:
	git -C $(PICO) submodule update --init components/parts
	[ -d $(PICO)/third_party/secp256k1 ] || $(MAKE) -C $(PICO) deps-host
	cd $(PICO) && ./tools/build/toolchain.sh
	$(MAKE) -C $(PICO) check-repro
	$(MAKE) -C $(PICO) web TESTNET=1 TEST_SEED=1

hanko:
	cd $(HANKO) && pnpm install --frozen-lockfile && pnpm build:web

# The libraries PlatformIO would fetch, at the commits in Goldfish's platformio.ini. LDFLAGS are its own plus ui_current,
# which tells the page when a seed is loaded
DEPS := $(GOLDFISH)/.pio/libdeps/sim
fetch = [ -d $(1) ] || { git init -q $(1) && git -C $(1) fetch -q --depth 1 $(2) $(3) && git -C $(1) checkout -q FETCH_HEAD; }
goldfish:
	$(call fetch,$(DEPS)/lvgl,https://github.com/lvgl/lvgl.git,7f07a129e8d77f4984fff8e623fd5be18ff42e74)
	$(call fetch,$(DEPS)/libwally-core,https://github.com/ElementsProject/libwally-core.git,f7b0a15b8d6fc79a5c4ed0123955dd482934483e)
	git -C $(DEPS)/libwally-core submodule update -q --init --depth 1 src/secp256k1
	$(GMAKE) -C $(GOLDFISH)/web -j4 OPT="-O2 -ffile-prefix-map=$(abspath $(GOLDFISH))=." LDFLAGS="-O2 -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=16MB -sSTACK_SIZE=1MB \
	  -sMODULARIZE=1 -sEXPORT_NAME=Signer -sENVIRONMENT=web -sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAPU16 -sFILESYSTEM=0 \
	  -sEXPORTED_FUNCTIONS=_main,__Z10ui_currentv"

# TeaVM lacks writeBytes, and drongo's JNI and logging classes are replaced by those in sparrow-core/src
core:
	rm -rf $(CORE) && mkdir -p $(CORE)/drongo
	cp -R vendor/drongo/src/main/java/com vendor/drongo/src/main/java/org $(CORE)/drongo/
	rm $(CORE)/drongo/org/bitcoin/Secp256k1Context.java $(CORE)/drongo/org/bitcoin/NativeSecp256k1.java
	find $(CORE)/drongo -name '*.java' ! -name Drongo.java -exec perl -pi -e 's/org\.slf4j\.Logger/trial.log.Logger/; \
	  s/(\w+)\.writeBytes\((.*)\);/{ byte[] w = $$2; $$1.write(w, 0, w.length); }/' {} +
	$(MVN) -q -B -f sparrow-core/pom.xml process-classes
	cd sparrow-core && node test.mjs

dist: pico hanko goldfish core
	rm -rf dist && mkdir -p dist/bit-hanko dist/goldfish
	W=$(PICO)/build/web-signet; for f in signer.html send_support.js send_support.wasm \
	  jsQR.min.js jsQR-LICENSE.txt html2canvas.min.js html2canvas-LICENSE.txt; do cp $$W/$$f dist/; done
	cp site/index.html site/goldfish.html dist/
	cp $(GOLDFISH)/.pio/build/web/signer.js $(GOLDFISH)/.pio/build/web/signer.wasm dist/goldfish/
	cat vendor/goldfish/LICENSE $(GOLDFISH)/lib/quirc/LICENSE $(GOLDFISH)/src/app/fonts/LICENSE-*.txt $(DEPS)/lvgl/LICENCE.txt \
	  $(DEPS)/libwally-core/LICENSE $(DEPS)/libwally-core/src/secp256k1/COPYING > dist/goldfish/LICENSE.txt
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
