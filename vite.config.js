import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds to one self-contained dist/index.html that can be opened or hosted anywhere.
export default defineConfig({ base: './', build: { target: 'es2022' }, assetsInclude: ['**/*.hdr', '**/*.bin'], plugins: [viteSingleFile()] });
