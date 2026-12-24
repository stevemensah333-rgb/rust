// The still poster of the landing's 3D coast (V3.2 G08): one frame of the
// real coast world (buildCoastWorld, via CoastScene3D), rendered offline by
// scripts/render-hero.mjs and bundled as WebP, so the town is on screen at
// once while the lazy 3D chunk loads. It is framed at the 3D camera's
// break-even aspect, so `object-fit: contain` lines it up with the live
// scene that replaces it. Phones get a smaller file of the same frame.
// Decoration only: the stage around it carries the text equivalent.
import heroDesktop from '../../assets/landing/hero-coast.webp'
import heroMobile from '../../assets/landing/hero-coast-mobile.webp'

/** Pixel size of the desktop file; its aspect is the 3D camera's break-even 1.2 / 0.74. */
export const POSTER_SIZE = { width: 1622, height: 1000 } as const

export function CoastPoster() {
  return (
    <picture className="coast-poster" data-testid="coast-poster">
      <source media="(max-width: 34rem)" srcSet={heroMobile} type="image/webp" />
      <img src={heroDesktop} alt="" width={POSTER_SIZE.width} height={POSTER_SIZE.height} decoding="async" fetchPriority="high" />
    </picture>
  )
}
