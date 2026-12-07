import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import { articleHeadings } from './scripts/article-headings.mjs';
const visitorTarget=process.env.BUILDER_DEV_VISITOR_ORIGIN;
if(visitorTarget){const u=new URL(visitorTarget);if(u.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(u.hostname)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw new Error('Visitor dev proxy must be an HTTP loopback origin');}
export default defineConfig({
  vite:{server:{proxy:visitorTarget?{'^/api/visitor-context[.]json$':{target:visitorTarget,changeOrigin:false}}:{}}},
  output: 'static', site: process.env.SITE_URL || 'https://bendavisbuilds.com', trailingSlash: 'always',
  build: { inlineStylesheets: 'never' }, integrations: [mdx()],
  markdown: { processor: satteri({ hastPlugins: [articleHeadings] }), shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false, wrap: false } },
});
