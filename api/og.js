// Vercel Serverless Function — Dynamic OG Meta Tags for Social Media Crawlers

const API_BASE = process.env.API_URL || "https://api.almuhtada.org/api";
const SITE_URL = "https://almuhtada.org";
const DEFAULT_TITLE =
  "Pesantren Riset Al-Muhtada - Mencetak Muslim Intelektual Unggul";
const DEFAULT_DESC =
  "Pesantren Riset Al-Muhtada adalah pesantren mahasiswa di Semarang yang berfokus mencetak muslim intelektual berakhlak mulia, berprestasi, dan terampil riset.";
const DEFAULT_IMAGE = `${SITE_URL}/logo1.png`;

function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getFullImageUrl(imgPath) {
  if (!imgPath) return DEFAULT_IMAGE;
  // Jika path gambar relatif dari backend (misal /storage/...)
  let cleanPath = imgPath.trim();
  if (cleanPath.startsWith("http://") || cleanPath.startsWith("https://")) {
    return cleanPath;
  }
  const serverBase = API_BASE.replace(/\/api\/?$/, "");
  return `${serverBase}${cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`}`;
}

function getImageMimeType(imageUrl) {
  const pathname = imageUrl.split("?")[0].toLowerCase();
  if (pathname.endsWith(".png")) return "image/png";
  if (pathname.endsWith(".webp")) return "image/webp";
  if (pathname.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function buildHtml({ title, description, image, url, type, keywords, publishedTime, modifiedTime, authorName, categories, tags }) {
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  const i = escapeHtml(image);
  const u = escapeHtml(url);
  const k = escapeHtml(keywords);
  const a = escapeHtml(authorName);
  const pt = escapeHtml(publishedTime);
  const mt = escapeHtml(modifiedTime);
  const section = escapeHtml(Array.isArray(categories) ? categories[0] : categories);
  const tagList = Array.isArray(tags) ? tags : tags ? [tags] : [];
  const imageType = getImageMimeType(image);

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": type === "article" ? "NewsArticle" : "WebSite",
    headline: title,
    description,
    image,
    ...(type === "article" && {
      datePublished: publishedTime,
      dateModified: modifiedTime,
      author: { "@type": "Person", name: authorName || "Admin Al-Muhtada" },
      publisher: { "@type": "Organization", name: "Pesantren Riset Al-Muhtada", url: SITE_URL },
    }),
    mainEntityOfPage: url,
  }).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${t}</title>
  <meta name="description" content="${d}" />
  ${k ? `<meta name="keywords" content="${k}" />` : ""}
  <link rel="canonical" href="${u}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />

  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="${type}" />
  <meta property="og:locale" content="id_ID" />
  <meta property="og:url" content="${u}" />
  <meta property="og:title" content="${t}" />
  <meta property="og:description" content="${d}" />
  <meta property="og:image" content="${i}" />
  <meta property="og:image:secure_url" content="${i}" />
  <meta property="og:image:type" content="${imageType}" />
  <meta property="og:image:alt" content="${t}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:site_name" content="Pesantren Riset Al-Muhtada" />
  ${pt ? `<meta property="article:published_time" content="${pt}" />` : ""}
  ${mt ? `<meta property="article:modified_time" content="${mt}" />` : ""}
  ${section ? `<meta property="article:section" content="${section}" />` : ""}
  ${tagList.map((tag) => `<meta property="article:tag" content="${escapeHtml(tag)}" />`).join("")}

  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:url" content="${u}" />
  <meta name="twitter:title" content="${t}" />
  <meta name="twitter:description" content="${d}" />
  <meta name="twitter:image" content="${i}" />

  <script type="application/ld+json">${jsonLd}</script>
</head>
<body>
  <p><a href="${u}">${t}</a></p>
</body>
</html>`;
}

export default async function handler(req, res) {
  let slug = req.query.slug || "";
  
  if (!slug && req.url) {
    const cleanUrl = req.url.split("?")[0];
    const urlParts = cleanUrl.split("/").filter(Boolean);
    const detailIndex = urlParts.indexOf("detail-news");
    if (detailIndex !== -1 && urlParts[detailIndex + 1]) {
      slug = urlParts[detailIndex + 1];
    } else if (urlParts.length > 0) {
      const lastPart = urlParts[urlParts.length - 1];
      if (lastPart !== "og" && lastPart !== "api") {
        slug = lastPart;
      }
    }
  }

  if (!slug) {
    return res.status(200).send(
      buildHtml({
        title: DEFAULT_TITLE,
        description: DEFAULT_DESC,
        image: DEFAULT_IMAGE,
        url: SITE_URL,
        type: "website",
      })
    );
  }

  try {
    const apiUrl = `${API_BASE}/posts/${slug}`;
    const apiRes = await fetch(apiUrl);
    if (!apiRes.ok) throw new Error(`API responded ${apiRes.status}`);

    const json = await apiRes.json();
    const post = json.data || json;

    const title = post.title
      ? `${post.title} | Pesantren Riset Al-Muhtada`
      : DEFAULT_TITLE;
    const description =
      post.meta_description ||
      post.excerpt ||
      post.summary ||
      (post.content
        ? post.content.replace(/<[^>]*>/g, "").slice(0, 160)
        : DEFAULT_DESC);
    const image = getFullImageUrl(post.featured_image);
    const url = `${SITE_URL}/detail-news/${slug}`;
    const keywords = [
      post.title,
      ...(post.categories ? post.categories.map((c) => c.name) : []),
      ...(post.tags ? post.tags.map((t) => t.name) : []),
    ].join(", ");
    const publishedTime = post.published_at || post.createdAt || null;
    const modifiedTime = post.updatedAt || null;
    const authorName =
      post.author?.display_name ||
      post.author?.name ||
      post.author?.username ||
      (post.editor ? post.editor.display_name : null);
    const categories = post.categories
      ? post.categories.map((c) => c.name)
      : [];
    const tags = post.tags ? post.tags.map((t) => t.name) : [];

    return res.status(200).send(
      buildHtml({
        title,
        description,
        image,
        url,
        type: "article",
        keywords,
        publishedTime,
        modifiedTime,
        authorName,
        categories,
        tags,
      })
    );
  } catch (err) {
    console.error("OG fetch error:", err);
    return res.status(200).send(
      buildHtml({
        title: DEFAULT_TITLE,
        description: DEFAULT_DESC,
        image: DEFAULT_IMAGE,
        url: `${SITE_URL}/detail-news/${slug}`,
        type: "article",
      })
    );
  }
};
