// Cloudflare Worker: www болон http хаягийг https://mongolayan.xyz руу шилжүүлж, бусдыг dist/-ээс өгнө.
// workers.dev хаяг шилжихгүй, хэвээр ажиллана. Том файлын хавтаснууд энд ирэхгүй (wrangler.jsonc → run_worker_first).
const HOST = 'mongolayan.xyz';

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === `www.${HOST}` || (url.hostname === HOST && url.protocol === 'http:')) {
      return Response.redirect(`https://${HOST}${url.pathname}${url.search}`, 301);
    }
    // Англи хувилбар өөрийн хаягтай: /?lang=en → /en/
    if (url.pathname === '/' && url.searchParams.get('lang') === 'en') {
      url.searchParams.delete('lang');
      url.pathname = '/en/';
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
