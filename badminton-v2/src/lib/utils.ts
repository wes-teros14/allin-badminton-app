import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/**
 * The app's own type scale (index.css @theme: --text-cap … --text-score). Plain twMerge reads an unknown
 * `text-*` class as a colour, so `text-body` and `text-primary-foreground` would drop each other. This tells
 * it they are font sizes.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["cap", "small", "body", "lead", "title", "display", "score"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
