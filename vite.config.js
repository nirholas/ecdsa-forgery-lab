import { defineConfig } from 'vite';
import seo from './seo/plugin.js';

// Relative base so the built site works from any path: a subfolder, or opened
// from dist/ behind any static server. The seo plugin fills index.html's meta
// tags and JSON-LD and emits robots.txt, sitemap.xml, llms.txt and friends.
export default defineConfig({
	base: './',
	build: { target: 'es2022' },
	plugins: [seo()],
});
