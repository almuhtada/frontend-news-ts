// Vercel Edge Middleware for Vanilla Vite / SPA
export const config = {
  matcher: '/detail-news/:path*',
};

export default async function middleware(request: Request) {
  const userAgent = request.headers.get('user-agent') || '';
  const isBot = /whatsapp|facebookexternalhit|meta-externalagent|twitterbot|telegrambot/i.test(userAgent);

  const url = new URL(request.url);
  const pathname = url.pathname;

  if (isBot && pathname.startsWith('/detail-news/')) {
    const slug = pathname.split('/').pop();
    try {
      const apiRes = await fetch(`https://api.almuhtada.org/api/posts/slug/${slug}`);
      if (apiRes.ok) {
        const post = await apiRes.json();
        const title = post.meta_title || post.title || 'Pesantren Riset Al-Muhtada';
        const description = (post.meta_description || post.excerpt || '').replace(/<[^>]*>/g, '').slice(0, 160);
        const image = post.featured_image ? `https://api.almuhtada.org${post.featured_image.startsWith('/') ? '' : '/'}${post.featured_image}` : 'https://almuhtada.org/logo1.png';

        const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${image}">
  <meta property="og:url" content="${request.url}">
  <meta property="og:type" content="article">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${image}">
</head>
<body></body>
</html>`;

        return new Response(html, {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      }
    } catch (e) {
      console.error('Middleware error:', e);
    }
  }

  return fetch(request);
}
