interface ImageVariant {
  width: number;
  url: string;
}

interface ResponsiveImageProps {
  src: string;
  alt: string;
  variants?: ImageVariant[];
  width?: number | string;
  height?: number | string;
  priority?: boolean;
  sizes?: string;
  className?: string;
}

export function ResponsiveImage({
  src,
  alt,
  variants = [],
  width,
  height,
  priority = false,
  sizes = "(max-width: 640px) 100vw, 320px",
  className = "",
}: ResponsiveImageProps) {
  const srcSet = variants
    .map((item) => `${item.url} ${item.width}w`)
    .join(", ");

  return (
    <img
      src={src}
      srcSet={srcSet || undefined}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      className={className}
      style={{
        width: "100%",
        height: "auto",
        objectFit: "cover",
      }}
    />
  );
}

export default ResponsiveImage;
