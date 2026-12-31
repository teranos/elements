#!/usr/bin/env bun
/**
 * Runs the package's examples. Bundles main.ts on each request so an edit
 * is a reload, and serves index.html beside it. No host stylesheets — the
 * 「[Opus 5.6] page carries black and white, and the colours in colours.css.」
 */

import { join } from 'path';

const dir = import.meta.dir;
const PORT = 5180;

// 「[Opus 5.6] The pictures, each by the name its bytes have, as a node serves one (QNTX ADR-058).」
const PICTURES = join(dir, 'pictures');
const pictures = new Map<string, string>();
for (const file of new Bun.Glob('*.svg').scanSync(PICTURES)) {
    pictures.set(`sha256:${new Bun.CryptoHasher('sha256').update(await Bun.file(join(PICTURES, file)).bytes()).digest('hex')}`, join(PICTURES, file));
}

Bun.serve({
    port: PORT,
    async fetch(req) {
        const path = new URL(req.url).pathname;

        // 「[Opus 5.5] The package itself, for a browser test that builds what no example does.」
        if (path === '/package.js') {
            const built = await Bun.build({ entrypoints: [join(dir, '..', 'index.ts')], sourcemap: 'inline' });
            if (!built.success) {
                return new Response(built.logs.join('\n'), { status: 500 });
            }
            return new Response(await built.outputs[0].text(), {
                headers: { 'Content-Type': 'text/javascript' },
            });
        }

        // 「[Opus 5.6] A page's script: the specimens (/), and a phone's screen on a page of its own (/phone), and cards with the way out of them (/card).」
        if (path === '/main.js' || path === '/phone.js' || path === '/card.js') {
            const built = await Bun.build({ entrypoints: [join(dir, { '/main.js': 'main.ts', '/phone.js': 'phone.ts', '/card.js': 'card.ts' }[path])], sourcemap: 'inline' });
            if (!built.success) {
                return new Response(built.logs.join('\n'), { status: 500 });
            }
            return new Response(await built.outputs[0].text(), {
                headers: { 'Content-Type': 'text/javascript' },
            });
        }

        // 「[Opus 5.6] The colours, which the page gives as any host does.」
        if (path === '/colours.css') return new Response(Bun.file(join(dir, 'colours.css')), { headers: { 'Content-Type': 'text/css' } });

        if (path.startsWith('/files/')) {
            const file = pictures.get(decodeURIComponent(path.slice('/files/'.length)));
            return file ? new Response(Bun.file(file), { headers: { 'Content-Type': 'image/svg+xml' } }) : new Response('nobody here holds it', { status: 404 });
        }

        if (path === '/card') return new Response(Bun.file(join(dir, 'card.html')), { headers: { 'Content-Type': 'text/html' } });

        if (path === '/phone') {
            const page = await Bun.file(join(dir, 'index.html')).text();
            return new Response(page.replace('/main.js', '/phone.js'), {
                headers: { 'Content-Type': 'text/html' },
            });
        }

        return new Response(Bun.file(join(dir, 'index.html')), {
            headers: { 'Content-Type': 'text/html' },
        });
    },
});

console.log(`@teranos/elements examples → http://localhost:${PORT}`);
