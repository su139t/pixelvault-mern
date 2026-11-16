
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const createCactus = require('./ai/cactus/cactus.js');

function allocateString(Module, value, allocations) {
    const bytes = Buffer.from(value + '\0', 'utf8');
    const ptr = Module._malloc(bytes.length);

    if (!ptr) {
        throw new Error('WASM string allocation failed');
    }

    allocations.push(ptr);
    Module.HEAPU8.set(bytes, ptr);

    return ptr;
}

function getCactusError(Module) {
    const errorPtr = Module._cactus_last_error();

    return errorPtr
        ? Module.UTF8ToString(errorPtr)
        : '(none)';
}

async function main() {
    let Module;
    const allocations = [];

    try {
        // 1. Initialize WASM module
        console.log('Initializing Cactus WASM...');

        Module = await createCactus({
            noInitialRun: true
        });

        console.log('Cactus WASM initialized.');

        // 2. Load Mirage model
        const modelPath = path.resolve(
            'ai/cactus/models/mirage.cact'
        );

        if (!fs.existsSync(modelPath)) {
            throw new Error(`Model file not found: ${modelPath}`);
        }

        console.log('Reading Mirage model...');

        const model = fs.readFileSync(modelPath);

        const modelPtr = Module._malloc(model.length);

        if (!modelPtr) {
            throw new Error('Model memory allocation failed');
        }

        allocations.push(modelPtr);
        Module.HEAPU8.set(model, modelPtr);

        console.log('Loading Mirage model...');

        const loadResult = Module._cactus_load(
            modelPtr,
            BigInt(model.length)
        );

        console.log('Model load result:', loadResult);

        if (loadResult !== 0) {
            throw new Error(
                `Mirage model loading failed: ${getCactusError(Module)}`
            );
        }

        // 3. Check model capabilities
        const capabilities = Module._cactus_models();

        console.log('Model capabilities:', capabilities);

        if ((capabilities & 4) === 0) {
            throw new Error(
                'Vision capability not found. Expected CACTUS_VISION (4).'
            );
        }

        console.log('Mirage vision capability detected.');

        // 4. Prepare image
        const imagePath = path.resolve('test-image.png');

        if (!fs.existsSync(imagePath)) {
            throw new Error(`Image file not found: ${imagePath}`);
        }

        console.log('Preparing image...');

        const { data, info } = await sharp(imagePath)
            .rotate()
            .resize({
                width: 768,
                height: 768,
                fit: 'inside',
                withoutEnlargement: true
            })
            .removeAlpha()
            .toColourspace('srgb')
            .raw()
            .toBuffer({
                resolveWithObject: true
            });

        if (
            info.channels !== 3 ||
            !info.width ||
            !info.height ||
            data.length !== info.width * info.height * 3
        ) {
            throw new Error('Invalid RGB image data');
        }

        console.log('Image dimensions:', `${info.width}x${info.height}`);
        console.log('Image channels:', info.channels);
        console.log('RGB buffer size:', data.length);

        // 5. Allocate WASM memory for image and output
        const rgbPtr = Module._malloc(data.length);

        if (!rgbPtr) {
            throw new Error('Image memory allocation failed');
        }

        allocations.push(rgbPtr);

        const outputCapacity = 16384;
        const outputPtr = Module._malloc(outputCapacity);

        if (!outputPtr) {
            throw new Error('Output memory allocation failed');
        }

        allocations.push(outputPtr);

        // Copy RGB image into WASM memory
        Module.HEAPU8.set(data, rgbPtr);

        // Clear output buffer
        Module.HEAPU8.fill(
            0,
            outputPtr,
            outputPtr + outputCapacity
        );

        // 6. Prepare Mirage arguments
        const optionsPtr = allocateString(
            Module,
            '{}',
            allocations
        );

        const languagePtr = allocateString(
            Module,
            'en',
            allocations
        );

        const keywordsPtr = allocateString(
            Module,
            '',
            allocations
        );

        // 7. Run Mirage vision inference
        console.log('\nRunning Mirage inference...');
        console.log('Please wait...\n');

        const describeResult = Module._cactus_describe(
            rgbPtr,
            info.width,
            info.height,
            optionsPtr,
            languagePtr,
            keywordsPtr,
            outputPtr,
            outputCapacity
        );

        // 8. Read inference output
        const output = Module.UTF8ToString(outputPtr);

        console.log('Describe return code:', describeResult);
        let parsedOutput;
        try {
            parsedOutput = JSON.parse(output);
        } catch {
            throw new Error('Mirage returned invalid JSON');
        }

        if (!parsedOutput || typeof parsedOutput !== 'object' || Array.isArray(parsedOutput)) {
            throw new Error('Mirage output must be a JSON object');
        }

        console.log('\nMirage JSON response validated.');
        console.log('Response fields:', Object.keys(parsedOutput).join(', '));

        // 9. Check final Cactus error
        const finalError = getCactusError(Module);

        console.log('\nFinal Cactus error:', finalError);

        if (finalError && finalError !== '(none)') {
            throw new Error(`Cactus reported an inference error: ${finalError}`);
        }

        if (!output) {
            throw new Error(
                `Mirage returned an empty description. Cactus error: ${finalError}`
            );
        }

        console.log('\nMirage inference completed with non-empty output.');

    } catch (error) {
        console.error('\nMirage test failed:', error.message);
        process.exitCode = 1;

    } finally {
        // 10. Free allocated WASM memory
        if (Module) {
            for (const ptr of allocations.reverse()) {
                Module._free(ptr);
            }

            console.log('\nWASM memory allocations released.');
        }
    }
}

main().catch(error => {
    console.error('Unexpected error:', error);
    process.exitCode = 1;
});
