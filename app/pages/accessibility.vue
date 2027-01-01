<script setup lang="ts">
// Accessibility statement. Written here, not in WordPress, because it describes the site's code:
// update it when that changes (contrast fix, captions, an audit). Linked under "More" in the
// header, phone menu and footer (morePages in app/utils/nav.ts).
const REVIEWED = 'December 31, 2026'
useSeo({ title: 'Accessibility', description: 'How well this site meets the Web Content Accessibility Guidelines (WCAG 2.2 AA), and where it falls short.' }, { path: '/accessibility/' })
usePageClass('page')
</script>

<template>
  <article>
    <section class="bg-orange text-ink">
      <div class="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
        <h1 class="text-4xl uppercase md:text-6xl">Accessibility</h1>
      </div>
    </section>
    <div class="mx-auto max-w-3xl px-4 py-10 md:py-16">
      <div class="prose prose-neutral max-w-none prose-headings:font-display prose-headings:font-normal prose-a:text-orange prose-a:underline-offset-4 hover:prose-a:text-orange-dark">
        <p>
          We want everyone to be able to use this site. We aim for the Web Content Accessibility
          Guidelines (WCAG) 2.2 at level AA. <strong>We don't fully meet it yet</strong>, and
          this page says plainly where we do and don't.
        </p>

        <h2>What works</h2>
        <ul>
          <li><strong>Keyboard.</strong> Everything works without a mouse: menus, search, the image viewer and the video player. The focused item is always outlined, a "Skip to content" link comes first, and Escape closes menus and the viewer.</li>
          <li><strong>Screen readers.</strong> Pages have headings, landmarks and a set language. Buttons and links have names, and images have text descriptions.</li>
          <li><strong>Motion.</strong> If your device is set to reduce motion, the fades and slides are turned off.</li>
          <li><strong>Any screen size.</strong> The layout fits phones to desktops and still works zoomed in.</li>
          <li><strong>Nothing plays by itself.</strong> Videos start only when you press Play, with the usual controls.</li>
          <li><strong>The map</strong> of our buildings has the addresses written underneath it.</li>
        </ul>

        <h2>Where we fall short</h2>
        <ul>
          <li><strong>Colour contrast.</strong> Black text on our orange, and orange text on black, have a contrast of 3.3:1. That's fine for large headings, but small text needs 4.5:1. This affects the menu links in the orange header and the orange "current page" marker in the dark menus.</li>
          <li><strong>No captions on video.</strong> Our clips are short and have no speech, but they have no captions or text versions.</li>
          <li><strong>Image descriptions and documents are written by volunteers.</strong> Some descriptions may be missing or thin, and documents we link to from other organizations may not be accessible.</li>
          <li><strong>Not formally audited.</strong> We tested with an automated checker (axe) and by hand with a keyboard. People who use assistive technology haven't tested the site, and no expert has audited it.</li>
        </ul>

        <h2>Tell us</h2>
        <p>
          If something on this site is hard for you to use, please tell us and we'll fix it or get
          you the information another way.
        </p>
        <p><ContactEmail /></p>
        <p class="text-sm text-muted-foreground">Last reviewed {{ REVIEWED }}.</p>
      </div>
    </div>
  </article>
</template>
