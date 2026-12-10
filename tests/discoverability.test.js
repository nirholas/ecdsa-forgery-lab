// Tests for the discoverability layer: the files crawlers and AI assistants
// read (seo/plugin.js) and the markdown negotiation in worker/index.js.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import worker, { acceptQuality, wantsMarkdown } from '../worker/index.js';
import { generatedFiles, renderIndexHtml } from '../seo/plugin.js';

const site = JSON.parse(readFileSync(new URL('../content/site.json', import.meta.url), 'utf8'));
const faq = JSON.parse(readFileSync(new URL('../content/faq.json', import.meta.url), 'utf8'));
const html = renderIndexHtml(readFileSync(new URL('../index.html', import.meta.url), 'utf8'));
const files = generatedFiles();

const jsonLd = () => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

describe('index.html', () => {
	it('leaves no template token or marker behind', () => {
		expect(html).not.toMatch(/%SITE_\w+%/);
		expect(html).not.toMatch(/<!-- @\w+ -->/);
	});

	it('carries the title, description, canonical URL and social image', () => {
		expect(html).toContain(`<title>${site.title.replace(/'/g, '&#39;')}</title>`);
		expect(html).toContain(`<link rel="canonical" href="${site.url}/" />`);
		expect(html).toContain(`<meta property="og:image" content="${site.url}/og.png" />`);
		expect(site.description.length).toBeLessThanOrEqual(170);
	});

	it('shows every FAQ answer on the page, matching the FAQPage JSON-LD word for word', () => {
		const faqPage = jsonLd()['@graph'].find((n) => n['@type'] === 'FAQPage');
		expect(faqPage.mainEntity).toHaveLength(faq.length);
		faqPage.mainEntity.forEach((q, i) => {
			expect(q.name).toBe(faq[i].q);
			expect(q.acceptedAnswer.text).toBe(faq[i].a);
			expect(html).toContain(faq[i].a.replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
		});
	});

	it('declares the app, its source and a how-to in one JSON-LD graph', () => {
		const types = jsonLd()['@graph'].map((n) => n['@type']);
		expect(types).toEqual(expect.arrayContaining(['WebSite', 'WebApplication', 'SoftwareSourceCode', 'FAQPage', 'HowTo']));
	});
});

describe('crawler and AI files', () => {
	it('emits every file a crawler or assistant looks for', () => {
		for (const name of ['index.md', 'llms.txt', '.well-known/llms.txt', 'llms-full.txt', 'robots.txt', 'sitemap.xml', 'site.webmanifest', 'humans.txt', `${site.indexNowKey}.txt`, '_headers']) {
			expect(files[name], name).toBeTruthy();
		}
	});

	it('llms.txt follows the llmstxt.org shape: H1, summary quote, linked sections', () => {
		const lines = files['llms.txt'].split('\n');
		expect(lines[0]).toBe(`# ${site.name}`);
		expect(lines[2]).toBe(`> ${site.summary}`);
		expect(files['llms.txt']).toContain(`(${site.url}/llms-full.txt)`);
		expect(files['.well-known/llms.txt']).toBe(files['llms.txt']);
	});

	it('llms-full.txt carries the guide, the FAQ and the real chain data', () => {
		const full = files['llms-full.txt'];
		expect(full.startsWith(files['index.md'])).toBe(true);
		for (const { q } of faq) expect(full).toContain(`### ${q}`);
		expect(full).toContain('04678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb649f6bc3f4cef38c4f35504e51ec112de5c384df7ba0b8d578a4c702b6bf11d5f');
		expect(full).toContain('f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16');
		expect(full).toContain('Verifies against the block 9 key: yes');
	});

	it('robots.txt allows everyone, names AI crawlers and points at the sitemap', () => {
		const robots = files['robots.txt'];
		expect(robots).not.toMatch(/Disallow:\s*\//);
		for (const bot of ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']) expect(robots).toContain(`User-agent: ${bot}`);
		expect(robots).toContain(`Sitemap: ${site.url}/sitemap.xml`);
	});

	it('sitemap lists the canonical URL and the manifest parses', () => {
		expect(files['sitemap.xml']).toContain(`<loc>${site.url}/</loc>`);
		expect(JSON.parse(files['site.webmanifest']).name).toBe(site.name);
	});

	it('the IndexNow key file holds exactly the key', () => {
		expect(files[`${site.indexNowKey}.txt`]).toBe(site.indexNowKey);
	});
});

describe('markdown negotiation', () => {
	it('gives browsers HTML', () => {
		expect(wantsMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8')).toBe(false);
		expect(wantsMarkdown('*/*')).toBe(false);
		expect(wantsMarkdown(null)).toBe(false);
	});

	it('gives agents that ask for markdown the markdown twin', () => {
		expect(wantsMarkdown('text/markdown')).toBe(true);
		expect(wantsMarkdown('text/markdown, text/html;q=0.9')).toBe(true);
		expect(wantsMarkdown('text/html, text/markdown;q=0.5')).toBe(false);
		expect(wantsMarkdown('text/markdown;q=0')).toBe(false);
	});

	it('takes the q-value from the most specific matching range', () => {
		expect(acceptQuality('text/*;q=0.3, text/html;q=0.7, */*;q=0.1', 'text/html')).toBe(0.7);
		expect(acceptQuality('text/*;q=0.3, */*;q=0.1', 'text/html')).toBe(0.3);
		expect(acceptQuality('image/png', 'text/html')).toBe(0);
	});

	it('the Worker serves /index.md for markdown and the page otherwise', async () => {
		const seen = [];
		const env = {
			ASSETS: {
				fetch: async (req) => {
					seen.push(new URL(req.url).pathname);
					return new Response('body', { headers: { 'Content-Type': 'text/html' } });
				},
			},
		};
		const md = await worker.fetch(new Request(`${site.url}/`, { headers: { Accept: 'text/markdown' } }), env);
		expect(md.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
		expect(md.headers.get('Vary')).toBe('Accept');
		const page = await worker.fetch(new Request(`${site.url}/`, { headers: { Accept: 'text/html' } }), env);
		expect(page.headers.get('Link')).toContain('</llms.txt>');
		expect(seen).toEqual(['/index.md', '/']);
	});
});
