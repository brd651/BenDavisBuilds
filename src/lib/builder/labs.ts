export type LabRecord = { slug: string; title: string; summary: string; url: string; tags?: string[] };
export type LabFeed = { version: 1; updatedAt: string; projects: LabRecord[] };
export function safeText(value: string): string { return value.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '').slice(0, 4000); }
export function publicUrl(value: string, base: string): string {
  const url = new URL(value, base), origin = new URL(base);
  if (url.protocol !== 'https:' || url.origin !== origin.origin || url.username || url.password) throw new Error('Unapproved Labs link');
  return url.href;
}
export function validateFeed(value: unknown, base: string): LabFeed {
  if (!value || typeof value !== 'object') throw new Error('Invalid feed');
  const v = value as Record<string, unknown>;
  if (v.version !== 1 || typeof v.updatedAt !== 'string' || !Number.isFinite(Date.parse(v.updatedAt)) || !Array.isArray(v.projects) || v.projects.length > 100) throw new Error('Expected a version 1 published projects feed');
  const seen = new Set<string>();
  const projects = v.projects.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new Error('Invalid record');
    const r = item as Record<string, unknown>;
    if (typeof r.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.slug) || seen.has(r.slug) || typeof r.title !== 'string' || !r.title.trim() || typeof r.summary !== 'string' || typeof r.url !== 'string') throw new Error('Invalid project metadata');
    seen.add(r.slug);
    if (r.tags !== undefined && (!Array.isArray(r.tags) || r.tags.length > 20 || r.tags.some(t => typeof t !== 'string'))) throw new Error('Invalid tags');
    return {slug:r.slug,title:safeText(r.title),summary:safeText(r.summary),url:publicUrl(r.url,base),tags:(r.tags as string[] | undefined)?.map(safeText)};
  });
  return {version:1, updatedAt:v.updatedAt, projects};
}
export function createLabsProvider(config: {baseUrl: string; feedUrl: string}) {
  let cache: {data:LabFeed; expires:number} | undefined;
  let active: AbortController | undefined;
  return {
    async load(signal?: AbortSignal): Promise<{data:LabFeed; cached:boolean}> {
      if (!config.feedUrl) throw new Error('Labs published data feed is not configured.');
      if (cache && Date.now() < cache.expires) return {data:cache.data,cached:true};
      const endpoint = new URL(config.feedUrl);
      if(endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) throw new Error('Invalid feed URL');
      active?.abort(); active = new AbortController();
      const controller = active;
      const cancel = () => controller.abort(); signal?.addEventListener('abort',cancel,{once:true});
      const timer = setTimeout(cancel,4000);
      try {
        if (signal?.aborted) throw new Error('Cancelled');
        const response = await fetch(endpoint,{signal:controller.signal,credentials:'omit',redirect:'error'});
        if (!response.ok) throw new Error('Feed unavailable');
        const body = await response.text();
        if (body.length > 250_000) throw new Error('Feed too large');
        const data = validateFeed(JSON.parse(body), config.baseUrl);
        cache={data,expires:Date.now()+60_000}; return {data,cached:false};
      } finally {clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
    },
    dispose(){active?.abort();cache=undefined;},
  };
}
