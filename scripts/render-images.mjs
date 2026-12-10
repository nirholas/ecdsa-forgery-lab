// Renders the social card (public/og.png) and the app icons from HTML, using
// the site's own fonts and colours, with Playwright's Chromium. The card shows
// a real forgery against the genesis block key, computed by src/core.js.
//
//   npm run images
//
// Rerun after changing the title, colours or icon; commit the PNGs it writes.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { SATOSHI_KEYS, parseSecpPublicKey, forgeEcdsa, verifyEcdsaHash, nobleVerifyHash, toHex32 } from '../src/core.js';

const root = fileURLToPath(new URL('..', import.meta.url));
// Inlined as data URLs: a page loaded with setContent may not read file:// fonts.
const font = (pkg, file) => `data:font/woff2;base64,${readFileSync(`${root}node_modules/@fontsource/${pkg}/files/${file}`).toString('base64')}`;

const FONTS = `
@font-face { font-family: 'Space Grotesk'; font-weight: 700; src: url(${font('space-grotesk', 'space-grotesk-latin-700-normal.woff2')}); }
@font-face { font-family: 'Inter'; font-weight: 500; src: url(${font('inter', 'inter-latin-500-normal.woff2')}); }
@font-face { font-family: 'JetBrains Mono'; font-weight: 400; src: url(${font('jetbrains-mono', 'jetbrains-mono-latin-400-normal.woff2')}); }
* { box-sizing: border-box; margin: 0; }
body { background: #0a0a0a; }
`;

function forgedValues() {
	const genesis = SATOSHI_KEYS.find((k) => k.id === 'block0');
	const P = parseSecpPublicKey(genesis.pubkey);
	const f = forgeEcdsa(P);
	if (!verifyEcdsaHash({ ...f, P }).valid || !nobleVerifyHash({ ...f, P })) throw new Error('Forgery did not verify; refusing to render a card that would lie.');
	const short = (n) => {
		const h = toHex32(n);
		return `${h.slice(0, 20)}…${h.slice(-8)}`;
	};
	return { pub: `${genesis.pubkey.slice(0, 20)}…${genesis.pubkey.slice(-8)}`, r: short(f.r), s: short(f.s), z: short(f.z) };
}

function ogHtml() {
	const v = forgedValues();
	const row = (k, val) => `<div class="row"><span class="k">${k}</span><span class="v">${val}</span></div>`;
	return `<!doctype html><html><head><style>${FONTS}
	.card { width: 1200px; height: 630px; padding: 64px 72px; display: grid; grid-template-columns: 1.05fr 1fr; gap: 56px; align-items: center;
		background: radial-gradient(900px 500px at 85% 20%, rgba(251,191,36,0.10), transparent 60%), #0a0a0a; color: #e8e8e8; font-family: 'Inter'; }
	.kicker { font: 500 20px 'Inter'; color: #fbbf24; letter-spacing: 0.04em; text-transform: uppercase; margin-bottom: 22px; }
	h1 { font: 700 56px/1.05 'Space Grotesk'; color: #fff; letter-spacing: -0.02em; }
	h1 span { color: #fbbf24; }
	.sub { margin-top: 24px; font: 500 23px/1.4 'Inter'; color: #b8b8b8; }
	.exhibit { position: relative; border: 1px solid rgba(255,255,255,0.14); border-radius: 18px; background: rgba(255,255,255,0.03); padding: 30px 30px 26px; }
	.label { font: 500 15px 'Inter'; color: #888; text-transform: uppercase; letter-spacing: 0.08em; margin: 6px 0 18px; padding-right: 130px; }
	.row { display: grid; grid-template-columns: 74px 1fr; gap: 12px; padding: 11px 0; border-top: 1px solid rgba(255,255,255,0.08); }
	.k { font: 500 17px 'Inter'; color: #888; }
	.v { font: 400 17px 'JetBrains Mono'; color: #e8e8e8; }
	.stamp { position: absolute; top: 20px; right: 22px; transform: rotate(-8deg); border: 3px solid #fbbf24; color: #fbbf24; border-radius: 8px;
		padding: 4px 14px; font: 700 26px 'Space Grotesk'; letter-spacing: 0.08em; }
	.verdict { margin-top: 18px; font: 500 18px 'Inter'; color: #fbbf24; }
	</style></head><body><div class="card">
		<div>
			<p class="kicker">Satoshi signature forgery lab</p>
			<h1>Forge Satoshi's genesis block signature. <span>It proves nothing.</span></h1>
			<p class="sub">Valid against his key, made without his private key. See why, and check any claim yourself.</p>
		</div>
		<div class="exhibit">
			<p class="stamp">VALID</p>
			<p class="label">Exhibit A &middot; genesis block key</p>
			${row('Key', v.pub)}${row('r', v.r)}${row('s', v.s)}${row('Hash z', v.z)}${row('Message', '<span style="font-family:Inter;color:#f87171">none exists</span>')}
			<p class="verdict">Verifies over a bare hash only.</p>
		</div>
	</div></body></html>`;
}

const iconHtml = (size) => `<!doctype html><html><head><style>${FONTS} html,body{width:${size}px;height:${size}px;overflow:hidden}</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}"><rect width="32" height="32" fill="#0a0a0a"/><path d="M10 8h12v3.5h-8v2.75h7v3.5h-7v2.75h8V24H10z" fill="#fbbf24"/></svg></body></html>`;

const browser = await chromium.launch();
try {
	const shots = [
		{ file: 'public/og.png', html: ogHtml(), width: 1200, height: 630 },
		{ file: 'public/icon-512.png', html: iconHtml(512), width: 512, height: 512 },
		{ file: 'public/icon-192.png', html: iconHtml(192), width: 192, height: 192 },
		{ file: 'public/apple-touch-icon.png', html: iconHtml(180), width: 180, height: 180 },
	];
	for (const { file, html, width, height } of shots) {
		const page = await browser.newPage({ viewport: { width, height } });
		await page.setContent(html, { waitUntil: 'load' });
		await page.evaluate(() => document.fonts.ready);
		await page.screenshot({ path: root + file, type: 'png' });
		await page.close();
		console.log(`wrote ${file}`);
	}
} finally {
	await browser.close();
}
