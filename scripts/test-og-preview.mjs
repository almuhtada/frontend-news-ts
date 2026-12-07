const argumentsList = process.argv.slice(2);
const useLocalHandler = argumentsList.includes("--local");
const targetUrl = argumentsList.find((argument) => argument !== "--local");
const WHATSAPP_USER_AGENT = "meta-externalagent/1.1";
const DEFAULT_SITE_TITLE =
  "Pesantren Riset Al-Muhtada - Mencetak Muslim Intelektual Unggul";

if (!targetUrl) {
  console.error("Usage: npm run test:og -- [--local] <article-url>");
  process.exit(1);
}

function findMetaContent(html, property) {
  const tagPattern = new RegExp(
    `<meta\\s+[^>]*(?:property|name)=["']${property}["'][^>]*>`,
    "i",
  );
  const tag = html.match(tagPattern)?.[0];
  return tag?.match(/content=["']([^"']*)["']/i)?.[1] ?? "";
}

function getImageDimensions(buffer, contentType) {
  if (contentType.includes("png") && buffer.length >= 24) {
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
    };
  }

  if (contentType.includes("jpeg") || contentType.includes("jpg")) {
    let offset = 2;
    while (offset < buffer.length) {
      if (buffer[offset] !== 0xff) break;
      const marker = buffer[offset + 1];
      const length = buffer.readUInt16BE(offset + 2);
      const isStartOfFrame = marker >= 0xc0 && marker <= 0xc3;
      if (isStartOfFrame) {
        return {
          height: buffer.readUInt16BE(offset + 5),
          width: buffer.readUInt16BE(offset + 7),
        };
      }
      offset += 2 + length;
    }
  }

  return null;
}

async function fetchOrFail(url, label) {
  const response = await fetch(url, {
    headers: { "user-agent": WHATSAPP_USER_AGENT },
    redirect: "follow",
  });
  if (!response.ok) {
    throw new Error(`${label} returned HTTP ${response.status}`);
  }
  return response;
}

async function getLocalOgHtml(url) {
  const { default: handler } = await import("../api/og.js");
  const slug = new URL(url).pathname.split("/").filter(Boolean).at(-1);

  return new Promise((resolve) => {
    const response = {
      statusCode: 200,
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      send(html) {
        resolve({ statusCode: this.statusCode, html });
      },
    };

    handler({ query: { slug }, url: new URL(url).pathname }, response);
  });
}

try {
  const localResult = useLocalHandler ? await getLocalOgHtml(targetUrl) : null;
  if (localResult && localResult.statusCode >= 400) {
    throw new Error(`Local OG handler returned HTTP ${localResult.statusCode}`);
  }
  const html = localResult
    ? localResult.html
    : await (await fetchOrFail(targetUrl, "Article page")).text();
  const title = findMetaContent(html, "og:title");
  const imageUrl = findMetaContent(html, "og:image");
  const declaredImageType = findMetaContent(html, "og:image:type");
  const declaredWidth = findMetaContent(html, "og:image:width");
  const declaredHeight = findMetaContent(html, "og:image:height");

  if (!title) throw new Error("Missing og:title");
  if (!imageUrl) throw new Error("Missing og:image");
  if (title === DEFAULT_SITE_TITLE) {
    throw new Error(
      "Crawler received the SPA fallback instead of article metadata. Check the Vercel user-agent rewrite.",
    );
  }

  const image = await fetchOrFail(imageUrl, "og:image");
  const contentType = image.headers.get("content-type") || "";
  if (!contentType.startsWith("image/")) {
    throw new Error(`og:image is not an image (received ${contentType || "no Content-Type"})`);
  }

  const imageBuffer = Buffer.from(await image.arrayBuffer());
  const dimensions = getImageDimensions(imageBuffer, contentType);

  console.log(`Open Graph preview is valid for WhatsApp/Meta crawler (${useLocalHandler ? "local handler" : "production"})`);
  console.log(`Title: ${title}`);
  console.log(`Image: ${imageUrl}`);
  console.log(`Image response: ${image.status} ${contentType} (${imageBuffer.length} bytes)`);
  if (dimensions) {
    console.log(`Image dimensions: ${dimensions.width}×${dimensions.height}`);
  }
  if (declaredImageType && declaredImageType !== contentType) {
    console.warn(`Warning: og:image:type (${declaredImageType}) differs from the file (${contentType})`);
  }
  if (
    dimensions &&
    declaredWidth &&
    declaredHeight &&
    (Number(declaredWidth) !== dimensions.width || Number(declaredHeight) !== dimensions.height)
  ) {
    console.warn(
      `Warning: declared image dimensions (${declaredWidth}×${declaredHeight}) differ from the file`,
    );
  }
} catch (error) {
  console.error(`Open Graph preview test failed: ${error.message}`);
  process.exit(1);
}
