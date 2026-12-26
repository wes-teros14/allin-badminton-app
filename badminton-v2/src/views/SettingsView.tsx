import { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { ChevronDown } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { ListGroup, PRESS, SectionHead } from '@/components/ListGroup'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/supabase'
import { usePaymentSettings } from '@/hooks/usePaymentSettings'
import { PaymentExemptCard } from '@/components/PaymentExemptCard'
import { CheerLaterCard } from '@/components/CheerLaterCard'
import { NoCheersCard } from '@/components/NoCheersCard'
import { AnnouncerPhrasesCard } from '@/components/AnnouncerPhrasesCard'
import { WarmupsCard } from '@/components/WarmupsCard'
import { useAuth } from '@/hooks/useAuth'

const MAX_QR_BYTES = 5 * 1024 * 1024

/** One section shows at a time; `?section=` keeps the choice. Payments is the default. */
const SECTIONS = [
  { id: 'payments', label: 'Payments' },
  { id: 'cheers', label: 'Cheers' },
  { id: 'announcer', label: 'Announcer' },
  { id: 'warmups', label: 'Warmups' },
  { id: 'cooldown', label: 'Cool-down' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

/** An unknown or missing `?section=` falls back to Payments. */
function toSection(value: string | null): SectionId {
  return SECTIONS.find((s) => s.id === value)?.id ?? 'payments'
}

export function SettingsView() {
  const { phoneNumber, qrCodeUrl, isLoading } = usePaymentSettings()
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const section = toSection(searchParams.get('section'))
  const [phone, setPhone] = useState('')
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isLoading) {
      setPhone(phoneNumber ?? '')
      setQrPreviewUrl(qrCodeUrl)
    }
  }, [isLoading, phoneNumber, qrCodeUrl])

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file')
      return
    }
    if (file.size > MAX_QR_BYTES) {
      toast.error('Image is too large (max 5MB)')
      return
    }

    setPendingFile(file)
    setQrPreviewUrl(URL.createObjectURL(file))
  }

  async function handleSave() {
    setSaving(true)
    try {
      let qrUrl = qrCodeUrl

      if (pendingFile) {
        const path = 'qr-code.png'
        const { error: uploadError } = await supabase.storage
          .from('payment-qr')
          .upload(path, pendingFile, { upsert: true, cacheControl: '3600', contentType: pendingFile.type })
        if (uploadError) { toast.error(uploadError.message); return }

        const { data: publicUrlData } = supabase.storage.from('payment-qr').getPublicUrl(path)
        qrUrl = `${publicUrlData.publicUrl}?t=${Date.now()}`
      }

      // From AuthContext, not `auth.getUser()` — that is a network round trip that
      // can wait on the auth lock for seconds (see PaymentExemptCard).
      const { error } = await supabase
        .from('payment_settings')
        .update({
          phone_number: phone.trim() || null,
          qr_code_url: qrUrl,
          updated_at: new Date().toISOString(),
          updated_by: user?.id ?? null,
        } as never)
        .eq('id', 1)
      if (error) { toast.error(error.message); return }

      setPendingFile(null)
      toast.success('Payment settings saved')
    } finally {
      setSaving(false)
    }
  }

  const sectionSelect = (
    <div className="relative mt-3">
      {/* color-scheme pinned so the native popup follows the theme. */}
      <select
        value={section}
        onChange={(e) => setSearchParams({ section: e.target.value }, { replace: true })}
        aria-label="Settings section"
        className="h-12 w-full appearance-none rounded-lg border border-input bg-card pl-3.5 pr-10 text-base font-medium text-foreground [color-scheme:light] dark:[color-scheme:dark]"
      >
        {SECTIONS.map((s) => (
          <option key={s.id} value={s.id} className="bg-background text-foreground">{s.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    </div>
  )

  return (
    <div className="max-w-sm mx-auto px-4 pt-6 pb-8">
      <h1 className="text-display font-[650] tracking-[-0.025em]">Settings</h1>
      {sectionSelect}

      {/* Every section stays mounted and the others are hidden: unsaved Payments
          fields must survive a switch to another section and back. */}
      <div hidden={section !== 'payments'}>
        <SectionHead>Shown to registered players who did not pay yet</SectionHead>
        {isLoading ? (
          <div className="h-48 rounded-box bg-muted animate-pulse" />
        ) : (
          <>
            <ListGroup>
              <div className="space-y-1.5 p-3.5">
                <Label htmlFor="payment-phone">GCash / payment number</Label>
                <Input
                  id="payment-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 0917 123 4567"
                  inputMode="tel"
                  className="h-11 text-base"
                />
              </div>
              <div className="space-y-3 p-3.5">
                <p className="text-sm font-medium">QR code</p>
                {qrPreviewUrl ? (
                  <img src={qrPreviewUrl} alt="Payment QR code" className="w-48 h-48 object-contain rounded-lg border border-border mx-auto" />
                ) : (
                  <div className="w-48 h-48 rounded-lg border border-dashed border-border mx-auto flex items-center justify-center text-small text-muted-foreground">
                    No QR code uploaded
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                  aria-label="Upload QR code image"
                />
                <Button
                  type="button"
                  variant="outline"
                  className={`h-11 w-full ${PRESS}`}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {qrPreviewUrl ? 'Change QR code image' : 'Upload QR code image'}
                </Button>
              </div>
            </ListGroup>

            <Button onClick={handleSave} disabled={saving} className={`mt-3 h-11 w-full ${PRESS}`}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </>
        )}

        {/* Below Save on purpose: this list saves on every change, and above the
            button it would read as waiting for Save like the fields above. */}
        <div className="pt-6">
          <PaymentExemptCard />
        </div>
      </div>

      <div hidden={section !== 'cheers'} className="pt-5">
        <CheerLaterCard />
        <div className="pt-6">
          <NoCheersCard />
        </div>
      </div>

      <div hidden={section !== 'announcer'} className="pt-5">
        <AnnouncerPhrasesCard />
      </div>

      <div hidden={section !== 'warmups'} className="pt-5">
        <WarmupsCard routine="warmup" />
      </div>

      <div hidden={section !== 'cooldown'} className="pt-5">
        <WarmupsCard routine="cooldown" />
      </div>
    </div>
  )
}

export default SettingsView
