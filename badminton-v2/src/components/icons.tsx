/**
 * The icons on controls. Import them from here, not from `lucide-react`: the pixel skin shows the owner's pixel icon with the same name
 * (lib/pixelIcons.ts), and the classic skin and the live board show the lucide one.
 *
 * Two files keep lucide, because their look is fixed: `AnnouncerButton` (live board) and `PhotoViewer`.
 */
// By name, so that the build leaves out the rest of the library.
import {
  Check as LucideCheck,
  X as LucideX,
  Plus as LucidePlus,
  Ellipsis as LucideEllipsis,
  ChevronDown as LucideChevronDown,
  ChevronUp as LucideChevronUp,
  ChevronLeft as LucideChevronLeft,
  ChevronRight as LucideChevronRight,
  Pencil as LucidePencil,
  Trash2 as LucideTrash2,
  RefreshCw as LucideRefreshCw,
  Search as LucideSearch,
  Upload as LucideUpload,
  Download as LucideDownload,
  Share2 as LucideShare2,
  Copy as LucideCopy,
  Lock as LucideLock,
  Star as LucideStar,
  Clock as LucideClock,
  CalendarPlus as LucideCalendarPlus,
  Image as LucideImage,
  ImagePlus as LucideImagePlus,
  Camera as LucideCamera,
  Receipt as LucideReceipt,
  Paperclip as LucidePaperclip,
  Trophy as LucideTrophy,
  Megaphone as LucideMegaphone,
  Flame as LucideFlame,
  Snowflake as LucideSnowflake,
  Mic as LucideMic,
  Play as LucidePlay,
  Square as LucideSquare,
  CircleCheck as LucideCircleCheck,
  Info as LucideInfo,
  CircleAlert as LucideCircleAlert,
  TriangleAlert as LucideTriangleAlert,
  OctagonX as LucideOctagonX,
  LoaderCircle as LucideLoaderCircle,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react'
import { PIXEL_ICONS } from '@/lib/pixelIcons'
import { usePixel } from '@/lib/skin'

type Name = keyof typeof PIXEL_ICONS

const paths = Object.fromEntries(
  Object.entries(PIXEL_ICONS).map(([name, rows]) => [name, rows.map((row, y) => [...row].map((cell, x) => (cell === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')]),
) as Record<Name, string>

/**
 * The size comes from the class that sizes the lucide icon (`h-4`, `size-3.5`, `h-[18px]`), changed to one that keeps the cells even:
 * 1 px, 1.5 px, 2 px or 3 px for each cell.
 */
export function pixelIconSize(className = ''): number {
  const size = /(?:^|\s)(?:size|h)-(?:\[(\d+)px\]|([\d.]+))/.exec(className)
  const px = size ? (size[1] ? Number(size[1]) : Number(size[2]) * 4) : 16
  return px <= 12 ? 10 : px <= 14 ? 15 : px < 24 ? 20 : 30
}

/** Toasts are outside the live board but show on it, and the board keeps its look. */
const isOnLiveBoard = () => window.location.pathname.startsWith('/live-board')

function icon(name: Name, Classic: LucideIcon) {
  function Icon({ className, strokeWidth, ...props }: LucideProps) {
    if (!usePixel() || isOnLiveBoard()) return <Classic className={className} strokeWidth={strokeWidth} {...props} />
    const size = pixelIconSize(className)
    return (
      <svg viewBox="0 0 10 10" shapeRendering="crispEdges" fill="currentColor" className={`shrink-0 ${className ?? ''}`} {...props} style={{ width: size, height: size }}>
        <path d={paths[name]} />
      </svg>
    )
  }
  Icon.displayName = name
  return Icon
}

export const Check = /* @__PURE__ */ icon('Check', LucideCheck)
export const X = /* @__PURE__ */ icon('X', LucideX)
export const Plus = /* @__PURE__ */ icon('Plus', LucidePlus)
export const Ellipsis = /* @__PURE__ */ icon('Ellipsis', LucideEllipsis)
export const ChevronDown = /* @__PURE__ */ icon('ChevronDown', LucideChevronDown)
export const ChevronUp = /* @__PURE__ */ icon('ChevronUp', LucideChevronUp)
export const ChevronLeft = /* @__PURE__ */ icon('ChevronLeft', LucideChevronLeft)
export const ChevronRight = /* @__PURE__ */ icon('ChevronRight', LucideChevronRight)
export const Pencil = /* @__PURE__ */ icon('Pencil', LucidePencil)
export const Trash2 = /* @__PURE__ */ icon('Trash2', LucideTrash2)
export const RefreshCw = /* @__PURE__ */ icon('RefreshCw', LucideRefreshCw)
export const Search = /* @__PURE__ */ icon('Search', LucideSearch)
export const Upload = /* @__PURE__ */ icon('Upload', LucideUpload)
export const Download = /* @__PURE__ */ icon('Download', LucideDownload)
export const Share2 = /* @__PURE__ */ icon('Share2', LucideShare2)
export const Copy = /* @__PURE__ */ icon('Copy', LucideCopy)
export const Lock = /* @__PURE__ */ icon('Lock', LucideLock)
export const Star = /* @__PURE__ */ icon('Star', LucideStar)
export const Clock = /* @__PURE__ */ icon('Clock', LucideClock)
export const CalendarPlus = /* @__PURE__ */ icon('CalendarPlus', LucideCalendarPlus)
export const Image = /* @__PURE__ */ icon('Image', LucideImage)
export const ImagePlus = /* @__PURE__ */ icon('ImagePlus', LucideImagePlus)
export const Camera = /* @__PURE__ */ icon('Camera', LucideCamera)
export const Receipt = /* @__PURE__ */ icon('Receipt', LucideReceipt)
export const Paperclip = /* @__PURE__ */ icon('Paperclip', LucidePaperclip)
export const Trophy = /* @__PURE__ */ icon('Trophy', LucideTrophy)
export const Megaphone = /* @__PURE__ */ icon('Megaphone', LucideMegaphone)
export const Flame = /* @__PURE__ */ icon('Flame', LucideFlame)
export const Snowflake = /* @__PURE__ */ icon('Snowflake', LucideSnowflake)
export const Mic = /* @__PURE__ */ icon('Mic', LucideMic)
export const Play = /* @__PURE__ */ icon('Play', LucidePlay)
export const Square = /* @__PURE__ */ icon('Square', LucideSquare)
export const CircleCheck = /* @__PURE__ */ icon('CircleCheck', LucideCircleCheck)
export const Info = /* @__PURE__ */ icon('Info', LucideInfo)
export const CircleAlert = /* @__PURE__ */ icon('CircleAlert', LucideCircleAlert)
export const TriangleAlert = /* @__PURE__ */ icon('TriangleAlert', LucideTriangleAlert)
export const OctagonX = /* @__PURE__ */ icon('OctagonX', LucideOctagonX)
export const LoaderCircle = /* @__PURE__ */ icon('LoaderCircle', LucideLoaderCircle)
