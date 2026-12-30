<script setup lang="ts">
import { ChevronLeft, ChevronRight, X } from 'lucide-vue-next'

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

interface Slide {
  src: string
  srcset: string | null
  alt: string
  caption: string
  /** The article image's blurred placeholder (CSS background-image), if it has one. */
  blur: string | null
  /** Width / height, for sizing the frame (and its blur) before the photo loads. */
  ratio: number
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
  const imgs = [...root.querySelectorAll<HTMLImageElement>(props.selector || '.post-featured img, .wp-block-image img')].filter((img) => !img.closest('a'))
  slides.value = imgs.map((img) => ({
    src: img.getAttribute('src') ?? '',
    srcset: img.getAttribute('srcset'),
    alt: img.getAttribute('alt') ?? '',
    caption: trimBreaks(img.closest('figure')?.querySelector('figcaption')?.innerHTML ?? ''),
    blur: img.parentElement?.classList.contains('lqip-wrap') ? img.parentElement.style.backgroundImage || null : null,
    ratio: ratioOf(img),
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
    btn.setAttribute('aria-label', `View image ${i + 1} of ${imgs.length} full screen${alt ? `: ${alt}` : ''}`)
    btn.addEventListener('click', () => open(i))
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

function open(i: number) {
  const d = dialog.value
  if (!d) return
  if (closing) clearTimeout(closing)
  closing = null
  opened.value++
  index.value = i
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

// Swipe (and mouse drag): a horizontal move of more than 50 px.
let startX: number | null = null
function down(e: PointerEvent) {
  startX = e.clientX
}
function up(e: PointerEvent) {
  if (startX === null) return
  const dx = e.clientX - startX
  startX = null
  if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1)
}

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
    @keydown.left.prevent="step(-1)"
    @keydown.right.prevent="step(1)"
  >
    <template v-if="current">
      <div class="bar">
        <span v-if="several" class="count" aria-live="polite">{{ index + 1 }} of {{ slides.length }}</span>
        <button type="button" class="close" aria-label="Close image viewer" @click="hide"><X aria-hidden="true" /></button>
      </div>
      <button v-if="several" type="button" class="prev" aria-label="Previous image" @click="step(-1)"><ChevronLeft aria-hidden="true" /></button>
      <div class="stage" @pointerdown="down" @pointerup="up" @pointercancel="startX = null">
        <Transition :key="opened" name="page-fade" mode="out-in">
          <span
            :key="current.src"
            class="frame lqip-wrap"
            :style="{ '--ratio': current.ratio, backgroundImage: current.blur ?? undefined }"
          >
            <img
              class="lqip"
              sizes="100vw"
              :srcset="current.srcset ?? undefined"
              :src="current.src"
              :alt="current.alt"
              draggable="false"
            >
          </span>
        </Transition>
      </div>
      <button v-if="several" type="button" class="next" aria-label="Next image" @click="step(1)"><ChevronRight aria-hidden="true" /></button>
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

.frame img {
  width: 100%;
  height: 100%;
  max-width: none;
  will-change: opacity;
  margin: 0;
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
