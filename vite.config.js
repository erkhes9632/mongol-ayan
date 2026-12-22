// Vite: three.js хэсэг (~1 MB) зөвхөн 3D горимд, нүүр хуудас нээгдсэний дараа татагддаг тул анхааруулгын босгыг өсгөв.
import { defineConfig } from 'vite';

export default defineConfig({
  build: { chunkSizeWarningLimit: 1100 },
});
