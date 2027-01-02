<script setup lang="ts">
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-vue-next'

// Full-screen viewer for the images in a post's body, ported from reissue.pub (ArticleLightbox.vue
// in rugor/reissue-web): same behaviour, Stadacona's colours and fonts. After mount,
// and again whenever the content changes, this lays a real <button> over each content image;
// clicking one opens a native <dialog> that cycles through all of them. Client-only DOM work:
// the prerendered HTML is untouched.
//  - Images in a link keep the link and stay out of the viewer.
//  - GIF images (and any without a placeholder) have no blur wrapper (.lqip-wrap); they get a span.zoom-wrap so the button
//    covers only the image, not the caption.
// Same motion as the rest of the site: the viewer fades in and out like a page change
// (--fade-page), slides change out-in with the page fade, and each photo fades in over
// its blurred placeholder (the post's own blur, reused; the .lqip script in app.vue).
// Short videos (a cover inside span.video-wrap with data-video-*): the cover shows the same way,
// with a play button; a tap swaps in the video, playing with sound, in the same frame. Nothing
// plays by itself, and a video stops when you move on or close.

interface Slide {
  src: string
  srcset: string | null
  alt: string
  caption: string
  /** The article image's blurred placeholder (CSS background-image), if it has one. */
  blur: string | null
  /** Width / height, for sizing the frame (and its blur) before the photo loads. */
  ratio: number
  /** A video: `src` etc. are its cover. */
  video: { src: string, type: string } | null
}

const FADE_MS = 350

const props = defineProps<{
  /** The element holding the post's body HTML. */
  target: HTMLElement | null
  /** The body HTML; a change means a different post, so the images are collected again. */
  contentKey: string
  /** Which images inside `target` open the viewer, in page order (default: a post's images). */
  selector?: string
}>()

const dialog = ref<HTMLDialogElement | null>(null)
const slides = ref<Slide[]>([])
const index = ref(0)
const current = computed(() => slides.value[index.value])
const several = computed(() => slides.value.length > 1)
const shown = ref(false)
/** The current slide's video has been started (it stays until the slide changes or the viewer closes). */
const playing = ref(false)
watch(index, () => (playing.value = false))
// Slides cross-fade only when moving inside the viewer. Each opening starts a fresh slide
// area (new key), so the clicked image shows at once, with no fade-out of the last one seen.
const opened = ref(0)
let closing: ReturnType<typeof setTimeout> | null = null
let buttons: HTMLButtonElement[] = []
// False when the viewer closes because the article changed: no image to go back to then.
let refocus = true

/** Close straight away (article changed, page left). */
function close() {
  if (closing) clearTimeout(closing)
  closing = null
  shown.value = false
  playing.value = false
  if (dialog.value?.open) dialog.value.close()
}

/** Close with the fade (close button, Escape). */
function hide() {
  if (!dialog.value?.open || closing) return
  shown.value = false
  const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : FADE_MS
  closing = setTimeout(close, ms)
}

function collect() {
  if (dialog.value?.open) {
    refocus = false
    close()
  }
  index.value = 0
  const root = props.target
  if (!root) {
    slides.value = []
    buttons = []
    return
  }
  // The post's featured image, then every image block in the text (in page order).
  const imgs = [...root.querySelectorAll<HTMLImageElement>(props.selector || '.post-featured img, .wp-block-image img, .wp-block-video .video-wrap img')].filter((img) => !img.closest('a'))
  const videoOf = (img: HTMLImageElement) => img.closest<HTMLElement>('.video-wrap[data-video-src]')?.dataset
  slides.value = imgs.map((img) => ({
    src: img.getAttribute('src') ?? '',
    srcset: img.getAttribute('srcset'),
    alt: img.getAttribute('alt') ?? '',
    caption: trimBreaks(img.closest('figure')?.querySelector('figcaption')?.innerHTML ?? ''),
    blur: img.parentElement?.classList.contains('lqip-wrap') ? img.parentElement.style.backgroundImage || null : null,
    ratio: ratioOf(img),
    video: videoOf(img) ? { src: videoOf(img)!.videoSrc!, type: videoOf(img)!.videoType ?? '' } : null,
  }))
  buttons = imgs.map((img, i) => {
    let wrap = img.parentElement!
    if (!wrap.classList.contains('lqip-wrap') && !wrap.classList.contains('zoom-wrap')) {
      wrap = document.createElement('span')
      wrap.className = 'zoom-wrap'
      img.before(wrap)
      wrap.append(img)
    }
    wrap.querySelector(':scope > .zoom')?.remove()
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'zoom'
    const alt = img.getAttribute('alt')
    btn.setAttribute('aria-label', `${videoOf(img) ? 'Play video' : 'View image'} ${i + 1} of ${imgs.length} full screen${alt ? `: ${alt}` : ''}`)
    btn.addEventListener('click', () => open(i))
    // A head start: the full-screen size starts loading as soon as the pointer is over the image.
    btn.addEventListener('pointerenter', () => warm(i), { passive: true })
    btn.addEventListener('pointerdown', () => warm(i), { passive: true })
    btn.addEventListener('focus', () => warm(i))
    wrap.append(btn)
    return btn
  })
}

// Some captions start or end with a stray line break from the editor (e.g. "<br>Althea …"),
// which put the text a line lower on some slides. Dropped here; the article is left as it is.
function trimBreaks(html: string): string {
  return html.replace(/^(?:\s|&nbsp;|<br\s*\/?>)+|(?:\s|&nbsp;|<br\s*\/?>)+$/gi, '')
}

function ratioOf(img: HTMLImageElement): number {
  const w = Number(img.getAttribute('width')) || img.naturalWidth
  const h = Number(img.getAttribute('height')) || img.naturalHeight
  return w > 0 && h > 0 ? w / h : 1.5
}

/**
 * The width the viewer shows a photo at: as wide as the screen, or as wide as the screen's height
 * allows at its proportions. With this (instead of 100vw) the browser picks a smaller file for tall
 * photos, and warm() below asks for exactly the file the viewer will show.
 */
function frameSizes(ratio: number): string {
  return `min(100vw, ${Math.round(ratio * 100)}vh)`
}

// Photos already asked for (their src), so each is fetched once.
const warmed = new Set<string>()
/** Starts loading slide i's full-screen file in the background; the viewer then shows it from the cache. */
function warm(i: number) {
  const s = slides.value[(i + slides.value.length) % slides.value.length]
  if (!s || warmed.has(s.src)) return
  warmed.add(s.src)
  const img = new Image()
  img.decoding = 'async'
  img.sizes = frameSizes(s.ratio)
  if (s.srcset) img.srcset = s.srcset
  img.src = s.src
}

function open(i: number) {
  const d = dialog.value
  if (!d) return
  if (closing) clearTimeout(closing)
  closing = null
  opened.value++
  index.value = i
  warm(i)
  if (!d.open) d.showModal()
  void d.offsetHeight // start from transparent, so the fade-in runs
  shown.value = true
}

function step(n: number) {
  if (!several.value) return
  const len = slides.value.length
  index.value = (index.value + n + len) % len
}

// Escape closes on the first press. Left to the browser, Escape becomes a "cancel" that Chrome
// sometimes holds back (it limits how often a page may intercept it), so the first press could do
// nothing. Handled here instead; @cancel stays for other close requests (e.g. Android's Back).

// Back to the image it was opened from (browsers differ on doing this for <dialog>).
function onClose() {
  if (refocus) buttons[index.value]?.focus({ preventScroll: true })
  refocus = true
}

// ←/→ step through the slides, except on a playing video (its own controls use them to seek).
function arrow(e: KeyboardEvent, n: number) {
  if (e.target instanceof HTMLVideoElement) return
  e.preventDefault()
  step(n)
}

// The cover the browser chose (srcset) is the video's poster, so starting it doesn't flash.
const poster = ref('')
function play(e: MouseEvent) {
  const img = (e.currentTarget as HTMLElement).parentElement?.querySelector('img')
  poster.value = img?.currentSrc || current.value?.src || ''
  playing.value = true
}

// Swipe (and mouse drag): a horizontal move of more than 50 px; not on a video's controls.
let startX: number | null = null
function down(e: PointerEvent) {
  startX = e.target instanceof HTMLVideoElement ? null : e.clientX
}
function up(e: PointerEvent) {
  if (startX === null) return
  const dx = e.clientX - startX
  startX = null
  if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1)
}

// While the viewer is open, the photos either side load in the background, so stepping is instant.
watch([index, shown], () => {
  if (!shown.value || !several.value) return
  warm(index.value + 1)
  warm(index.value - 1)
})

watch([() => props.target, () => props.contentKey], collect, { flush: 'post' })
onMounted(collect)
onBeforeUnmount(() => {
  refocus = false
  close()
})
</script>

<template>
  <dialog
    ref="dialog"
    class="lightbox"
    :class="{ single: !several, shown }"
    aria-label="Image viewer"
    @keydown.esc.prevent="hide"
    @cancel.prevent="hide"
    @close="onClose"
    @keydown.left="arrow($event, -1)"
    @keydown.right="arrow($event, 1)"
  >
    <template v-if="current">
      <div class="bar">
        <span v-if="several" class="count" aria-live="polite">{{ index + 1 }} of {{ slides.length }}</span>
        <button type="button" class="close" aria-label="Close image viewer" @click="hide"><X aria-hidden="true" /></button>
      </div>
      <button v-if="several" type="button" class="prev" aria-label="Previous" @click="step(-1)"><ChevronLeft aria-hidden="true" /></button>
      <div class="stage" @pointerdown="down" @pointerup="up" @pointercancel="startX = null">
        <Transition :key="opened" name="page-fade" mode="out-in">
          <span
            :key="current.src"
            class="frame lqip-wrap"
            :style="{ '--ratio': current.ratio, backgroundImage: current.blur ?? undefined }"
          >
            <img
              class="lqip"
              :sizes="frameSizes(current.ratio)"
              :srcset="current.srcset ?? undefined"
              :src="current.src"
              :alt="current.alt"
              draggable="false"
            >
            <template v-if="current.video">
              <video v-if="playing" class="player" :poster="poster" controls playsinline autoplay>
                <source :src="current.video.src" :type="current.video.type || undefined">
              </video>
              <button v-else type="button" class="play" :aria-label="current.alt ? `Play video: ${current.alt}` : 'Play video'" @click="play">
                <Play aria-hidden="true" />
              </button>
            </template>
          </span>
        </Transition>
      </div>
      <button v-if="several" type="button" class="next" aria-label="Next" @click="step(1)"><ChevronRight aria-hidden="true" /></button>
      <!-- Every caption sits in the same cell, only the current one visible: the caption area is
           as tall as the longest, so the image area keeps its size from slide to slide. -->
      <div v-if="slides.some((s) => s.caption)" class="captions">
        <p
          v-for="(s, i) in slides"
          :key="i"
          class="caption"
          :class="{ current: i === index }"
          :aria-hidden="i === index ? undefined : 'true'"
          v-html="s.caption"
        />
      </div>
    </template>
  </dialog>
</template>

<style scoped>
/* reissue.pub's viewer in Stadacona's colours: the site's cream ground, black text, orange focus. */
.lightbox {
  box-sizing: border-box;
  width: 100vw;
  height: 100dvh;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 1rem;
  border: 0;
  background: var(--stad-paper);
  color: var(--stad-ink);
  font-family: var(--font-sans);
  opacity: 0;
  transition: opacity var(--fade-page) ease;
}
.lightbox.shown {
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  .lightbox {
    transition: none;
  }
}

.lightbox:focus {
  outline: none;
}

.lightbox[open] {
  display: grid;
  gap: 0.5rem;
  grid-template-areas: 'bar bar bar' 'prev img next' 'cap cap cap';
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-rows: auto minmax(0, 1fr) auto;
}

.lightbox::backdrop {
  background: transparent;
}

.bar {
  grid-area: bar;
  height: 44px; /* whole pixels, so the image area below starts on the pixel grid */
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.count {
  font-family: var(--font-display);
  font-size: 0.95rem;
  letter-spacing: 0.02em;
}

.close {
  margin-left: auto;
}

.prev {
  grid-area: prev;
}

.next {
  grid-area: next;
}

.lightbox button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: 9999px;
  background: none;
  color: inherit;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease;
}
.lightbox button:hover {
  background: rgb(17 17 17 / 0.08);
  color: var(--stad-orange);
}
.lightbox button:focus-visible {
  outline: 2px solid var(--stad-orange);
  outline-offset: 2px;
}
.lightbox button svg {
  width: 28px;
  height: 28px;
}
.lightbox .close svg {
  width: 24px;
  height: 24px;
}

/* The image area. The frame inside is the largest box of the photo's shape that fits, so its
   blurred placeholder is exactly where the photo will appear. */
.stage {
  grid-area: img;
  min-height: 0;
  display: grid;
  place-items: start;
  container-type: size;
  touch-action: pan-y pinch-zoom;
  user-select: none;
  -webkit-user-select: none;
}

.frame {
  /* Whole pixels, and its own compositing layer for good (will-change): otherwise the browser
     redraws the photo snapped to the pixel grid when a fade ends, a visible 1 px jump in size. */
  --w: round(down, min(100cqw, 100cqh * var(--ratio)), 1px);
  --h: round(down, var(--w) / var(--ratio), 1px);
  width: var(--w);
  height: var(--h);
  /* Centred by whole-pixel margins (place-items: center would land on half pixels). */
  margin: round(down, (100cqh - var(--h)) / 2, 1px) 0 0 round(down, (100cqw - var(--w)) / 2, 1px);
  border-radius: var(--radius);
  overflow: hidden;
  box-shadow: 0 10px 30px rgb(17 17 17 / 0.15);
  will-change: opacity;
  max-width: none;
}

/* The fade between photos (--fade-viewer, quicker than a page change). main.css's blur-up rule (.lqip-wrap once its photo has loaded) sets its
   own `transition`, which would otherwise cancel this one, so the photos would just swap. */
@media (prefers-reduced-motion: no-preference) {
  .frame.page-fade-enter-active,
  .frame.page-fade-leave-active {
    transition: opacity var(--fade-viewer) ease;
  }
}

.frame img {
  width: 100%;
  height: 100%;
  max-width: none;
  will-change: opacity;
  margin: 0;
}

/* Videos: the player fills the frame (the video's own shape), over its cover. */
.frame {
  position: relative;
}
.frame .player {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #000;
}
.lightbox .play {
  position: absolute;
  top: 50%;
  left: 50%;
  translate: -50% -50%;
  width: clamp(4rem, 12cqmin, 6rem);
  height: clamp(4rem, 12cqmin, 6rem);
  background: var(--stad-ink);
  color: #fff;
  box-shadow: 0 6px 20px rgb(17 17 17 / 0.3);
}
.lightbox .play:hover {
  background: var(--stad-orange);
  color: #fff;
}
.lightbox .play svg {
  width: 42%;
  height: 42%;
  margin-left: 6%;
  fill: currentColor;
}

.captions {
  grid-area: cap;
  display: grid;
}

.caption {
  grid-area: 1 / 1;
  visibility: hidden;
  max-width: 48rem;
  margin: 0 auto;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--muted-foreground);
}
.caption.current {
  visibility: visible;
}
.caption :deep(a) {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* Phones: the arrows go under the image so it gets the full width. */
@media (max-width: 600px) {
  .lightbox[open] {
    grid-template-areas: 'bar bar' 'img img' 'cap cap' 'prev next';
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto minmax(0, 1fr) auto auto;
  }
  .lightbox.single[open] {
    grid-template-rows: auto minmax(0, 1fr) auto;
  }
  .prev {
    justify-self: start;
  }
  .next {
    justify-self: end;
  }
}
</style>

<style>
/* Not scoped: the image buttons live in the CMS HTML that PostView renders. */
:is(.post-content, .image-grid) .lqip-wrap,
:is(.post-content, .image-grid) .zoom-wrap {
  position: relative;
}

:is(.post-content, .image-grid) .zoom-wrap {
  display: block;
  width: fit-content;
  max-width: 100%;
}

:is(.post-content, .image-grid) .zoom {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}
:is(.post-content, .image-grid) .zoom:focus-visible {
  outline: 2px solid var(--stad-orange);
  outline-offset: 3px;
}

html:has(.lightbox[open]) {
  overflow: hidden;
}
</style>
