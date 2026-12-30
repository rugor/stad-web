// The newsletter form's rules (zod 4, used by vee-validate in NewsletterForm.vue) and the CMS's routes
// (cms/mu-plugins/stad-headless/subscribe.php). The CMS checks the address again.
import { z } from 'zod'

const INVALID = 'Please enter a valid email address, like name@example.com.'

export const newsletterSchema = z.object({
  email: z
    .string({ error: 'Please enter your email address.' })
    .trim()
    .min(1, 'Please enter your email address.')
    .max(190, 'That email address is too long.')
    .pipe(z.email({ error: INVALID }))
    // As the CMS: no spreadsheet formulas (an address starting with = + - @).
    .refine((v) => !/^[=+\-@]/.test(v), INVALID),
})

export type NewsletterValues = z.infer<typeof newsletterSchema>

/**
 * The schema in vee-validate's TypedSchema shape (vee-validate's own zod adapter, @vee-validate/zod,
 * is for zod 3; the dev tools already use zod 4). Errors are grouped by field.
 */
export const newsletterTypedSchema = {
  __type: 'VVTypedSchema' as const,
  async parse(values: unknown) {
    const r = newsletterSchema.safeParse(values)
    if (r.success) return { value: r.data, errors: [] }
    const byPath = new Map<string, string[]>()
    for (const i of r.error.issues) {
      const path = i.path.join('.')
      byPath.set(path, [...(byPath.get(path) ?? []), i.message])
    }
    return { errors: [...byPath].map(([path, errors]) => ({ path, errors })) }
  },
  cast: (values: Partial<NewsletterValues>) => values,
}

export const subscribeUrl = (cmsUrl: string) => `${cmsUrl.replace(/\/$/, '')}/wp-json/stad/v1/subscribe`
export const unsubscribeUrl = (cmsUrl: string) => `${cmsUrl.replace(/\/$/, '')}/wp-json/stad/v1/unsubscribe`

/** What to tell the visitor when the CMS refuses or can't be reached ("signed up", "unsubscribed"). */
export function subscribeErrorMessage(status: number | undefined, done = 'signed up'): string {
  if (status === 400) return 'Please enter a valid email address, like name@example.com.'
  if (status === 429) return 'Too many tries from this connection. Please wait a few minutes and try again.'
  return `Something went wrong and you weren’t ${done}. Please try again in a moment.`
}
