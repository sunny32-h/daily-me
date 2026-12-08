import type { SVGProps } from 'react'

/** Icon tròn, nét mảnh. */
function Base(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

export const IconHome = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <path d="M4 11.5 12 5l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5h-6v5H5.5A1.5 1.5 0 0 1 4 19z" />
  </Base>
)
export const IconPlan = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <rect x="4" y="5" width="16" height="15" rx="3.5" />
    <path d="M8 3v4M16 3v4M4 10h16" />
    <path d="M9 14.5l2 2 4-4" />
  </Base>
)
export const IconMemory = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <circle cx="9.5" cy="9.5" r="1.8" />
    <path d="M20 15.5l-4.5-4.5L6 20" />
  </Base>
)
export const IconMore = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="2" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="2" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="2" />
    <path d="M16.75 13.5c1.8 0 3.25 1.2 3.25 2.6 0 2-3.25 3.9-3.25 3.9s-3.25-1.9-3.25-3.9c0-1.4 1.45-2.6 3.25-2.6z" />
  </Base>
)
export const IconPlus = (p: SVGProps<SVGSVGElement>) => (
  <Base strokeWidth={2.4} {...p}>
    <path d="M12 6v12M6 12h12" />
  </Base>
)
export const IconCheck = (p: SVGProps<SVGSVGElement>) => (
  <Base strokeWidth={2.6} {...p}>
    <path d="M6 12.5l4 4 8-9" />
  </Base>
)
export const IconBack = (p: SVGProps<SVGSVGElement>) => (
  <Base strokeWidth={2.2} {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Base>
)
export const IconChevron = (p: SVGProps<SVGSVGElement>) => (
  <Base strokeWidth={2.2} {...p}>
    <path d="M9 5l7 7-7 7" />
  </Base>
)
