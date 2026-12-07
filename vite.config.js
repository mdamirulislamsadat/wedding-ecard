import { defineConfig } from 'vite';
import { readdirSync, rmSync } from 'node:fs';
import { events, site, receptionSite, text } from './src/event-config.js';
import { ics } from './src/lib.js';

// `--mode reception` builds the Wedding-Reception-only site: no Gaye Holud anywhere in it
// (not in the page, the code, the images or the calendar files).
export default defineConfig(({ mode }) => {
  const solo = mode === 'reception';
  const page = solo ? receptionSite : site;
  const evs = solo ? [events.reception] : Object.values(events);
  const outDir = solo ? 'dist-reception-only' : 'dist';

  // Serve /holud.ics and /reception.ics as real files (in-browser blob downloads fail inside WhatsApp's browser).
  const calendarFiles = {
    name: 'calendar-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const ev = evs.find((e) => req.url === `/${e.id}.ics`);
        if (!ev) return next();
        res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
        res.end(ics(ev));
      });
    },
    generateBundle() {
      for (const ev of evs) this.emitFile({ type: 'asset', fileName: `${ev.id}.ics`, source: ics(ev) });
    },
  };

  const variant = {
    name: 'site-variant',
    // reception-only: the code only ever sees the reception details
    load(id) {
      if (!solo || !id.replace(/\\/g, '/').endsWith('/src/event-config.js')) return;
      const only = { reception: text.reception, skip: text.skip, rotate: text.rotate };
      return `export const site = ${JSON.stringify(receptionSite)};\nexport const events = ${JSON.stringify({ reception: events.reception })};\nexport const text = ${JSON.stringify(only)};\n`;
    },
    // title, description and preview picture for this site; for reception-only, everything in index.html between
    // a <!-- holud --> and <!-- /holud --> comment pair is removed
    transformIndexHtml: (html) => (solo ? html.replace(/<!-- holud -->[\s\S]*?<!-- \/holud -->\s*/g, '') : html)
      .replaceAll('%SITE_URL%', page.url)
      .replaceAll('%TITLE%', page.title)
      .replaceAll('%DESCRIPTION%', page.description)
      .replaceAll('%OG_IMAGE%', solo ? 'og-reception.jpg' : 'og.jpg')
      .replaceAll('%OG_ALT%', solo ? 'The wedding cover with its wax seal and the wedding reception card' : 'The wedding cover with wax seal and the yellow Gaye Holud card')
      .replaceAll('%LANG%', solo ? 'en' : 'bn'),
    // the public folder is shared: drop the files that belong to the other site
    closeBundle() {
      const drop = solo ? ['og.jpg', ...readdirSync(`${outDir}/assets`).filter((f) => f.startsWith('holud-')).map((f) => `assets/${f}`)] : ['og-reception.jpg'];
      for (const f of drop) rmSync(`${outDir}/${f}`, { force: true });
    },
  };

  return { plugins: [calendarFiles, variant], build: { outDir, emptyOutDir: true } };
});
