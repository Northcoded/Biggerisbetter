import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds to one self-contained dist/index.html that can be opened or hosted anywhere.
export default defineConfig({ base: './', plugins: [viteSingleFile()] });
