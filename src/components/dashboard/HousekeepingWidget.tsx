'use client'

import React from 'react'
import Link from 'next/link'
import { CheckCircle2, Clock, AlertTriangle, Search, UserCheck, ArrowRight } from 'lucide-react'
import type { HousekeepingOverview } from '@/services/dashboard.service'

interface HousekeepingWidgetProps {
  data: HousekeepingOverview
}

export default function HousekeepingWidget({ data }: HousekeepingWidgetProps) {
  const items = [
    {
      title: 'Dirty Rooms',
      value: data.requiresCleaning,
      icon: AlertTriangle,
      cardClass: 'bg-rose-50/65 border-rose-200/80 hover:border-rose-300',
      iconBg: 'bg-white/90 border border-rose-200/80',
      iconColor: 'text-rose-600',
      href: '/housekeeping?status=pending',
    },
    {
      title: 'In Progress Cleaning',
      value: data.inProgress,
      icon: Clock,
      cardClass: 'bg-amber-50/65 border-amber-200/80 hover:border-amber-300',
      iconBg: 'bg-white/90 border border-amber-200/80',
      iconColor: 'text-amber-600',
      href: '/housekeeping?status=in_progress',
    },
    {
      title: 'Clean & Inspected',
      value: data.completed,
      icon: CheckCircle2,
      cardClass: 'bg-emerald-50/65 border-emerald-200/80 hover:border-emerald-300',
      iconBg: 'bg-white/90 border border-emerald-200/80',
      iconColor: 'text-emerald-600',
      href: '/housekeeping?status=completed',
    },
    {
      title: 'Awaiting Inspection',
      value: data.awaitingInspection,
      icon: Search,
      cardClass: 'bg-[#EFF6FF]/85 border-[#BFDBFE] hover:border-[#60A5FA]',
      iconBg: 'bg-white/90 border border-[#BFDBFE]',
      iconColor: 'text-[#1868DB]',
      href: '/housekeeping?status=inspected',
    },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.title}
              href={item.href}
              className={`flex items-center gap-3 p-3 rounded-md border transition-all shadow-2xs group cursor-pointer ${item.cardClass}`}
            >
              <div className={`p-2 rounded-md ${item.iconBg} shrink-0`}>
                <Icon className={`h-4 w-4 ${item.iconColor}`} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-gray-500 font-medium truncate">{item.title}</p>
                <p className="text-lg font-medium text-gray-900 group-hover:text-[#1868DB] mt-0.5">
                  {item.value}
                </p>
              </div>
            </Link>
          )
        })}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
        <div className="flex items-center gap-1.5 text-gray-500 font-medium">
          <UserCheck className="h-4 w-4 text-[#1868DB]" />
          <span>Active Housekeepers on Duty: <strong className="text-gray-900">{data.assignedStaffCount ?? 4}</strong></span>
        </div>
        <Link
          href="/housekeeping"
          className="flex items-center gap-1 text-[#1868DB] font-medium hover:text-[#1355B5] cursor-pointer"
        >
          <span>Housekeeping Board</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  )
}
