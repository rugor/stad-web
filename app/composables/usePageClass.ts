// The old theme's <body> classes, per page (see app.vue).

export const usePageClassState = () => useState<string>('page-class', () => '')

/**
 * Set this page's body classes. During an in-site navigation they switch when the new page is
 * inserted (still invisible), not while the old page is fading out with the old classes' styles.
 */
export function usePageClass(cls: MaybeRefOrGetter<string>) {
  const state = usePageClassState()
  const apply = () => (state.value = toValue(cls))
  if (import.meta.server) return apply()
  whenPageEntered(apply)
}
