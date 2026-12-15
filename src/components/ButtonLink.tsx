import { Link, type LinkProps } from 'react-router'
import { cn } from '@/lib/utils'

type ButtonLinkProps = LinkProps & { variant?: 'primary' | 'secondary' }

/** Link com cara de botão (navega; para ação na mesma tela, use Button). */
export function ButtonLink({ variant = 'primary', className, ...props }: ButtonLinkProps) {
  return (
    <Link
      {...props}
      className={cn(
        'inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-semibold',
        'focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:outline-none',
        variant === 'primary' && 'bg-blue-700 text-white hover:bg-blue-800',
        variant === 'secondary' &&
          'border border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800',
        className,
      )}
    />
  )
}
