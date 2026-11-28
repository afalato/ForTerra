// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

interface ResponsivePictureProps {
  /** Base path without extension or size suffix, e.g. "/img/colture/vigneto" */
  basePath: string;
  alt: string;
  width: number;
  height: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
  pictureClassName?: string;
  widths?: number[];
}

export const ResponsivePicture: React.FC<ResponsivePictureProps> = ({
  basePath,
  alt,
  width,
  height,
  sizes = '(max-width: 768px) 100vw, 50vw',
  priority = false,
  className = '',
  pictureClassName = '',
  widths = [640, 1280, 1920],
}) => {
  const avifSrcSet = widths.map((w) => `${basePath}-${w}w.avif ${w}w`).join(', ');
  const webpSrcSet = widths.map((w) => `${basePath}-${w}w.webp ${w}w`).join(', ');
  const jpgSrcSet = widths.map((w) => `${basePath}-${w}w.jpg ${w}w`).join(', ');

  return (
    <picture className={pictureClassName}>
      <source type="image/avif" srcSet={avifSrcSet} sizes={sizes} />
      <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />
      <img
        src={`${basePath}.jpg`}
        srcSet={jpgSrcSet}
        sizes={sizes}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : undefined}
        className={className}
      />
    </picture>
  );
};
