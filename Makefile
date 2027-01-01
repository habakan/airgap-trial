.DEFAULT_GOAL := dist
PICO := vendor/bitwasm-signer-pico
HANKO := vendor/bit-hanko
CORE := sparrow-core/target
GOLDFISH := vendor/goldfish/firmware
SEEDSIGNER := vendor/seedsigner-pico
# make 3.81, which macOS ships, picks the wrong pattern rule in Goldfish's makefile
GMAKE ?= $(shell command -v gmake || echo make)
MVN ?= mvn

.PHONY: dist pico hanko goldfish seedsigner core check-paths clean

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

# The steps and versions in seedsigner-pico's pico/README.md
seedsigner:
	git -C $(SEEDSIGNER) submodule update -q --init --depth 1 pico/third_party/micropython-pil src/seedsigner/resources/seedsigner-translations
	cd $(SEEDSIGNER) && { [ -d .venv ] || { uv venv -q -p 3.12 .venv && uv pip install -q -p .venv/bin/python -r requirements.txt && \
	  uv pip install -q -p .venv/bin/python babel==2.16.0 setuptools; }; }
	cd $(SEEDSIGNER) && .venv/bin/python setup.py -q compile_catalog
	$(call fetch,$(SEEDSIGNER)/build/micropython,https://github.com/micropython/micropython.git,0fd6c573ea815774668bbb16b8e197c8822368b2)
	git -C $(SEEDSIGNER)/build/micropython submodule update -q --init --depth 1 lib/micropython-lib lib/pico-sdk lib/mbedtls
	$(call fetch,$(SEEDSIGNER)/build/bitwasm-signer,https://github.com/habakan/bitwasm-signer.git,5cd14a1e166045a037c5585f5f24b813c6695e48)
	[ -d $(SEEDSIGNER)/build/bitwasm-signer/third_party ] || $(MAKE) -C $(SEEDSIGNER)/build/bitwasm-signer deps wamr-deps
	$(MAKE) -C $(SEEDSIGNER)/build/micropython/mpy-cross
	$(MAKE) -C $(SEEDSIGNER)/pico web BITWASM_SIGNER=$(abspath $(SEEDSIGNER)/build/bitwasm-signer)
	cd $(SEEDSIGNER) && .venv/bin/python pico/release/notices.py build/micropython build/bitwasm-signer > build/NOTICES.txt

# TeaVM lacks writeBytes, and drongo's JNI and logging classes are replaced by those in sparrow-core/src
core:
	rm -rf $(CORE) && mkdir -p $(CORE)/drongo
	cp -R vendor/drongo/src/main/java/com vendor/drongo/src/main/java/org $(CORE)/drongo/
	rm $(CORE)/drongo/org/bitcoin/Secp256k1Context.java $(CORE)/drongo/org/bitcoin/NativeSecp256k1.java
	find $(CORE)/drongo -name '*.java' ! -name Drongo.java -exec perl -pi -e 's/org\.slf4j\.Logger/trial.log.Logger/; \
	  s/(\w+)\.writeBytes\((.*)\);/{ byte[] w = $$2; $$1.write(w, 0, w.length); }/' {} +
	$(MVN) -q -B -f sparrow-core/pom.xml process-classes
	cd sparrow-core && node test.mjs

dist: pico hanko goldfish seedsigner core
	rm -rf dist && mkdir -p dist/bit-hanko dist/goldfish dist/seedsigner
	W=$(PICO)/build/web-signet; for f in signer.html send_support.js send_support.wasm \
	  jsQR.min.js jsQR-LICENSE.txt html2canvas.min.js html2canvas-LICENSE.txt; do cp $$W/$$f dist/; done
	cp site/index.html site/goldfish.html dist/
	cp $(GOLDFISH)/.pio/build/web/signer.js $(GOLDFISH)/.pio/build/web/signer.wasm dist/goldfish/
	cat vendor/goldfish/LICENSE $(GOLDFISH)/lib/quirc/LICENSE $(GOLDFISH)/src/app/fonts/LICENSE-*.txt $(DEPS)/lvgl/LICENCE.txt \
	  $(DEPS)/libwally-core/LICENSE $(DEPS)/libwally-core/src/secp256k1/COPYING > dist/goldfish/LICENSE.txt
	cp -R $(HANKO)/dist-web/. dist/bit-hanko/
	W=$(SEEDSIGNER)/build/pico/web/public/device; for f in index.html jsQR.js jsQR-LICENSE micropython.mjs micropython.wasm; do cp $$W/$$f dist/seedsigner/; done
	cp $(SEEDSIGNER)/build/NOTICES.txt dist/seedsigner/LICENSE.txt
# Testnet from the start, and no demo QR codes standing in for the camera
	perl -0pi -e 's|const inject = await fetch.*?\nif \(inject\.ok\).*?\n|mp.FS.writeFile("/settings.json", JSON.stringify({ network: "T" }));\n|s or die "settings"' dist/seedsigner/index.html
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
