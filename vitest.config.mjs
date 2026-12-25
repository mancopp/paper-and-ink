import { defineConfig } from 'vitest/config';

// Vitest empties stylesheets by default; the icon tests read styles.css.
export default defineConfig({ test: { css: true } });
