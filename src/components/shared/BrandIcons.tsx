import type { ButtonHTMLAttributes, ReactNode, SVGProps } from 'react'
import { cx } from '@/lib/format'

export interface BrandIconProps extends SVGProps<SVGSVGElement> {
  size?: number
  className?: string
}

/**
 * Authentic, recognizable brand and communication icons (RAW-20/RAW-21).
 * Features official brand colors, rich gradients, crisp SVG geometry,
 * and prominent interactive buttons with hover zoom effects.
 */

export function WhatsAppIcon({ size = 18, className, ...props }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cx('shrink-0 drop-shadow-sm', className)}
      aria-label="WhatsApp"
      {...props}
    >
      <circle cx="12" cy="12" r="11" fill="#25D366" />
      <path
        d="M17.5 14.3c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1-.2.2-.6.8-.8 1-.1.1-.3.2-.5.1-.2-.1-.9-.3-1.8-1.1-.7-.6-1.1-1.3-1.3-1.6-.1-.2 0-.4.1-.5.1-.1.2-.2.3-.4.1-.1.1-.2.2-.3 0-.1 0-.3-.1-.4-.1-.1-.5-1.3-.7-1.7-.2-.4-.4-.4-.5-.4h-.4c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1.1 2.7.1.2 1.8 2.8 4.4 3.9.6.3 1.1.4 1.5.3.5-.1 1.4-.6 1.6-1.1.2-.6.2-1.1.1-1.2 0-.2-.2-.3-.4-.4z"
        fill="#FFFFFF"
      />
      <path
        d="M12 4.5a7.5 7.5 0 00-6.4 11.4L4.5 19.5l3.8-1a7.5 7.5 0 103.7-14zm0 13.6c-1.2 0-2.3-.3-3.3-.9l-.2-.1-2.3.6.6-2.2-.2-.3a6.2 6.2 0 115.4 2.9z"
        fill="#FFFFFF"
      />
    </svg>
  )
}

export function FacebookIcon({ size = 18, className, ...props }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cx('shrink-0 drop-shadow-sm', className)}
      aria-label="Facebook"
      {...props}
    >
      <circle cx="12" cy="12" r="11" fill="#1877F2" />
      <path
        d="M14.5 12.5h-2v6h-2.5v-6H8.5V10h1.5V8.5c0-1.8 1.1-2.8 2.7-2.8.8 0 1.5.1 1.7.1v2h-1.2c-.9 0-1 .4-1 1V10h2.2l-.2 2.5z"
        fill="#FFFFFF"
      />
    </svg>
  )
}

export function PhoneCallIcon({ size = 18, className, ...props }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cx('shrink-0 drop-shadow-sm', className)}
      aria-label="Phone"
      {...props}
    >
      <circle cx="12" cy="12" r="11" fill="url(#phone-grad)" />
      <path
        d="M7.7 9.8c.8 1.6 2.1 2.9 3.7 3.7l1.2-1.2c.2-.2.4-.2.6-.1 1 .3 2 .5 3.1.5.4 0 .7.3.7.7v2.4c0 .4-.3.7-.7.7C9.9 16.5 6.5 13.1 6.5 8.7c0-.4.3-.7.7-.7h2.4c.4 0 .7.3.7.7 0 1.1.2 2.1.5 3.1.1.2 0 .4-.1.6L9.5 11l-1.8-1.2z"
        fill="#FFFFFF"
      />
      <defs>
        <linearGradient id="phone-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#10B981" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function SmsIcon({ size = 18, className, ...props }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cx('shrink-0 drop-shadow-sm', className)}
      aria-label="SMS"
      {...props}
    >
      <circle cx="12" cy="12" r="11" fill="url(#sms-grad)" />
      <path
        d="M7 8h10c.6 0 1 .4 1 1v6c0 .6-.4 1-1 1h-3l-3 2.5V16H7c-.6 0-1-.4-1-1V9c0-.6.4-1 1-1zm2 3h6v1.5H9V11zm0-2h4v1.5H9V9z"
        fill="#FFFFFF"
      />
      <defs>
        <linearGradient id="sms-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0EA5E9" />
          <stop offset="1" stopColor="#6366F1" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function EmailIcon({ size = 18, className, ...props }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cx('shrink-0 drop-shadow-sm', className)}
      aria-label="Email"
      {...props}
    >
      <circle cx="12" cy="12" r="11" fill="url(#email-grad)" />
      <path
        d="M6.5 8.5C6.5 7.7 7.2 7 8 7h8c.8 0 1.5.7 1.5 1.5v7c0 .8-.7 1.5-1.5 1.5H8c-.8 0-1.5-.7-1.5-1.5v-7zm1.5.5l4 2.8 4-2.8V8H8v1zm8 6V10.2l-3.6 2.5c-.3.2-.6.2-.9 0L7.9 10.2V15h8.1z"
        fill="#FFFFFF"
      />
      <defs>
        <linearGradient id="email-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EF4444" />
          <stop offset="1" stopColor="#DC2626" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function SocialShareIcon({ size = 18, className, ...props }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cx('shrink-0 drop-shadow-sm', className)}
      aria-label="Share"
      {...props}
    >
      <circle cx="12" cy="12" r="11" fill="url(#share-grad)" />
      <path
        d="M15.5 8.5a1.8 1.8 0 11-1.8 1.8c0-.2 0-.3.1-.5L10.3 8.3a1.8 1.8 0 110 3.4l3.5 1.5a1.8 1.8 0 11-.7 1.4l-3.5-1.5a1.8 1.8 0 110-2.2l3.5-1.5a1.8 1.8 0 012.4-.9z"
        fill="#FFFFFF"
      />
      <defs>
        <linearGradient id="share-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function PdfIcon({ size = 18, className, ...props }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cx('shrink-0 drop-shadow-sm', className)}
      aria-label="PDF"
      {...props}
    >
      <rect x="3" y="3" width="18" height="18" rx="4" fill="#DC2626" />
      <path
        d="M7 8h5.5l3.5 3.5V16c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9c0-.6.4-1 1-1zm5 1v3h3l-3-3z"
        fill="#FFFFFF"
        opacity="0.9"
      />
      <text
        x="12"
        y="15"
        textAnchor="middle"
        fontSize="6"
        fontWeight="800"
        fill="#DC2626"
        fontFamily="system-ui, sans-serif"
      >
        PDF
      </text>
    </svg>
  )
}

export function PrinterIcon({ size = 18, className, ...props }: BrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cx('shrink-0 drop-shadow-sm', className)}
      aria-label="Print"
      {...props}
    >
      <circle cx="12" cy="12" r="11" fill="url(#print-grad)" />
      <path
        d="M8 8V6h8v2H8zm8 7.5v2.5H8v-2.5h8zm1-5.5a.8.8 0 100 1.6.8.8 0 000-1.6zm-10-1h10c.8 0 1.5.7 1.5 1.5v3.5c0 .6-.4 1-1 1h-1v-2H8v2H7c-.6 0-1-.4-1-1v-3.5c0-.8.7-1.5 1.5-1.5z"
        fill="#FFFFFF"
      />
      <defs>
        <linearGradient id="print-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#4338CA" />
        </linearGradient>
      </defs>
    </svg>
  )
}

/**
 * High-visibility interactive brand pill button with smooth hover zoom effect (RAW-21).
 */
export interface BrandPillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  brand: 'whatsapp' | 'facebook' | 'phone' | 'sms' | 'email' | 'share' | 'pdf' | 'print'
  label?: ReactNode
  compact?: boolean
}

export function BrandPill({ brand, label, compact = false, className, ...props }: BrandPillProps) {
  const brandConfig = {
    whatsapp: {
      icon: <WhatsAppIcon size={compact ? 16 : 18} />,
      label: label ?? 'WhatsApp',
      bg: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700 hover:border-emerald-500 shadow-emerald-500/10',
    },
    facebook: {
      icon: <FacebookIcon size={compact ? 16 : 18} />,
      label: label ?? 'Facebook',
      bg: 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200 border-blue-300 dark:border-blue-700 hover:border-blue-500 shadow-blue-500/10',
    },
    phone: {
      icon: <PhoneCallIcon size={compact ? 16 : 18} />,
      label: label ?? 'Call',
      bg: 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200 border-teal-300 dark:border-teal-700 hover:border-teal-500 shadow-teal-500/10',
    },
    sms: {
      icon: <SmsIcon size={compact ? 16 : 18} />,
      label: label ?? 'SMS',
      bg: 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200 border-sky-300 dark:border-sky-700 hover:border-sky-500 shadow-sky-500/10',
    },
    email: {
      icon: <EmailIcon size={compact ? 16 : 18} />,
      label: label ?? 'Email',
      bg: 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200 border-rose-300 dark:border-rose-700 hover:border-rose-500 shadow-rose-500/10',
    },
    share: {
      icon: <SocialShareIcon size={compact ? 16 : 18} />,
      label: label ?? 'Share',
      bg: 'bg-purple-50 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200 border-purple-300 dark:border-purple-700 hover:border-purple-500 shadow-purple-500/10',
    },
    pdf: {
      icon: <PdfIcon size={compact ? 16 : 18} />,
      label: label ?? 'PDF',
      bg: 'bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-200 border-red-300 dark:border-red-700 hover:border-red-500 shadow-red-500/10',
    },
    print: {
      icon: <PrinterIcon size={compact ? 16 : 18} />,
      label: label ?? 'Print',
      bg: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 border-indigo-300 dark:border-indigo-700 hover:border-indigo-500 shadow-indigo-500/10',
    },
  }[brand]

  return (
    <button
      type="button"
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold select-none cursor-pointer',
        'transition-all duration-200 ease-out hover:scale-110 active:scale-95 hover:shadow-md',
        compact ? 'px-2 py-0.5 text-2xs' : 'px-3 py-1 text-xs',
        brandConfig.bg,
        className
      )}
      {...props}
    >
      {brandConfig.icon}
      <span>{brandConfig.label}</span>
    </button>
  )
}
