import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import esbuild from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const outHtml = resolve(here, '..', 'ui', 'settings.html');
const outPdfExtractor = resolve(here, '..', 'scripts', 'pdf_extractor.mjs');

const bundled = await esbuild.build({
  entryPoints: [resolve(here, 'settings-app.mjs')],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  minify: true,
  write: false,
  target: ['es2022'],
});

const jsCode = bundled.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');
const template = readFileSync(resolve(here, 'settings.template.html'), 'utf8');
const placeholder = '<!-- INLINE_BUNDLE_PLACEHOLDER -->';
if (!template.includes(placeholder)) {
  throw new Error('Placeholder not found in settings.template.html');
}

const finalHtml = template.replace(placeholder, () => `<script>\n${jsCode}\n</script>`);

if (finalHtml.includes(placeholder)) {
  throw new Error('Placeholder was not replaced');
}

const scriptMatch = finalHtml.match(/<script>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  throw new Error('Inline <script> missing from built HTML');
}
new vm.Script(scriptMatch[1]);

mkdirSync(dirname(outHtml), { recursive: true });
writeFileSync(outHtml, finalHtml, 'utf8');
console.log(`Built and syntax-verified ${outHtml} (${Buffer.byteLength(finalHtml, 'utf8')} bytes)`);

const pdfBuild = await esbuild.build({
  entryPoints: [resolve(here, 'pdf-extractor-entry.mjs')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: ['node22'],
  minify: true,
  outfile: outPdfExtractor,
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
});

if (pdfBuild.errors?.length) {
  throw new Error(`Failed to build ${outPdfExtractor}`);
}
const pdfSize = readFileSync(outPdfExtractor).byteLength;
console.log(`Built standalone PDF extractor ${outPdfExtractor} (${pdfSize} bytes)`);
