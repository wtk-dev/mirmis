'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { UserButton } from '@clerk/nextjs'
import { cn } from '@/lib/utils'
import { LayoutDashboard, Plus, Database, Key, Settings } from 'lucide-react'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/dashboard/connect', label: 'Connect data', icon: Plus },
  { href: '/dashboard/schema', label: 'Schema', icon: Database },
  { href: '/dashboard/mcp', label: 'MCP endpoint', icon: Key },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
]

export function DashboardNav() {
  const pathname = usePathname()
  return (
    <aside className="w-56 border-r min-h-screen flex flex-col py-6 px-4">
      <div className="font-bold text-lg mb-8 px-2">Mirmis</div>
      <nav className="flex-1 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-2 py-2 rounded-md text-sm transition-colors',
                active
                  ? 'bg-accent text-accent-foreground font-medium'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
              )}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>
          )
        })}
      </nav>
      <div className="px-2">
        <UserButton afterSignOutUrl="/" />
      </div>
    </aside>
  )
}
