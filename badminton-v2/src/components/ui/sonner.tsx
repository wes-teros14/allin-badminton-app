"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheck as CircleCheckIcon, Info as InfoIcon, TriangleAlert as TriangleAlertIcon, OctagonX as OctagonXIcon, LoaderCircle as Loader2Icon } from "@/components/icons"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
