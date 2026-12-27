<script setup lang="ts">
// Mark the document as script-enabled before first paint, so fade-in effects only hide content
// when there is JavaScript to show it again.
useHead({
  script: [{ key: 'js-flag', tagPosition: 'head', innerHTML: 'document.documentElement.setAttribute("data-js","")' }],
})

// Blur-up fade-in (styles in main.css). Runs in <head> before any image is parsed: marks the page
// so photos with class "lqip" start transparent over their blurred placeholder, and adds
// "lqip-loaded" to each one when it has loaded (or failed), which fades it in:
//  - a capturing load/error listener on the document (load events don't bubble);
//  - plus a check whenever content is added: on in-site navigation Vue builds the new page
//    before attaching it, so a cached photo can finish loading while detached, and that load
//    event never reaches the document. Any attached photo that is already complete is marked.
const LQIP_SCRIPT = `(function(){var d=document,r=d.documentElement;r.classList.add('lqip-js');`
  + `function done(el){el.classList.add('lqip-loaded')}`
  + `['load','error'].forEach(function(t){d.addEventListener(t,function(e){var el=e.target;if(el&&el.classList&&el.classList.contains('lqip'))done(el)},true)});`
  + `function sweep(){var l=d.querySelectorAll('img.lqip:not(.lqip-loaded)');for(var i=0;i<l.length;i++)if(l[i].complete&&l[i].currentSrc)done(l[i])}`
  + `new MutationObserver(sweep).observe(r,{childList:true,subtree:true})})()`
useHead({
  script: [{ key: 'lqip', tagPosition: 'head', innerHTML: LQIP_SCRIPT }],
})

// Page classes on <body>, per page (usePageClass), applied when the new page is inserted.
const pageClass = usePageClassState()
useHead({ bodyAttrs: { class: pageClass } })

// Page change: plain opacity fade, the old page out then the new one in (main.css; none under
// reduced motion). The header stays put. Scrolling and the body class wait for the new page to
// be inserted, while still invisible (utils/pageEnter.ts).
// The search panel's code loads the first time someone opens search.
const searchOpen = useSearchOpen()
const searchUsed = ref(false)
watch(searchOpen, (v) => v && (searchUsed.value = true))

const pageTransition = {
  name: 'page-fade',
  mode: 'out-in' as const,
  onBeforeLeave: signalPageLeave,
  onAfterLeave: signalPageLeft,
  onBeforeEnter: signalPageEnter,
}
</script>

<template>
  <NuxtLayout>
    <NuxtPage :transition="pageTransition" />
  </NuxtLayout>
  <LazySearchDialog v-if="searchUsed" />
</template>
