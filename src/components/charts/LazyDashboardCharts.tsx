'use client'

import dynamic from 'next/dynamic'

const ChartSkeleton = () => (
  <div className="h-[260px] w-full animate-pulse rounded-md bg-gray-100" />
)

export const LazyRevenueChart = dynamic(() => import('./RevenueChart'), {
  ssr: false,
  loading: ChartSkeleton,
})

export const LazyOccupancyChart = dynamic(() => import('./OccupancyChart'), {
  ssr: false,
  loading: ChartSkeleton,
})

export const LazyBookingSourcesChart = dynamic(() => import('./BookingSourcesChart'), {
  ssr: false,
  loading: ChartSkeleton,
})

export const LazyBookingTrendsChart = dynamic(() => import('./BookingTrendsChart'), {
  ssr: false,
  loading: ChartSkeleton,
})
