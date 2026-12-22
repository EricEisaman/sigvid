import { cn } from '@/shared/ui/cn'

interface SigVidLogoProps {
  variant?: 'full' | 'icon'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeConfig = {
  sm: {
    icon: 'w-5 h-5',
    text: 'text-base',
    gap: 'gap-1.5',
  },
  md: {
    icon: 'w-7 h-7',
    text: 'text-xl',
    gap: 'gap-2',
  },
  lg: {
    icon: 'w-10 h-10',
    text: 'text-3xl',
    gap: 'gap-3',
  },
}

function SigmaIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
    >
      <rect x="16" y="16" width="480" height="480" rx="104" fill="#0b2f6b" />
      <path
        d="M356 122H158l92 134-92 134h198"
        fill="none"
        stroke="#ffffff"
        strokeWidth={52}
        strokeLinejoin="round"
        strokeLinecap="square"
      />
      <circle cx="420" cy="96" r="30" fill="#2bb3e6" />
    </svg>
  )
}

export function SigVidLogo({ variant = 'full', size = 'md', className }: SigVidLogoProps) {
  const config = sizeConfig[size]

  if (variant === 'icon') {
    return <SigmaIcon className={cn(config.icon, className)} />
  }

  return (
    <div className={cn('flex items-center', config.gap, className)}>
      <SigmaIcon className={cn(config.icon)} />
      <span className={cn(config.text, 'font-semibold tracking-tight text-foreground')}>
        SigVid
      </span>
    </div>
  )
}
