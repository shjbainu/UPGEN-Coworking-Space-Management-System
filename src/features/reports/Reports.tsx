import { useState, useEffect } from 'react'
import { TrendingUp, TrendingDown, DollarSign, FileText } from 'lucide-react'
import { supabase } from '../../config/supabaseClient'
import pdfMake from 'pdfmake/build/pdfmake'
import * as pdfFonts from 'pdfmake/build/vfs_fonts'
import './Reports.css'

// Initialize pdfMake with fonts
if (pdfFonts && (pdfFonts as any).pdfMake && (pdfFonts as any).pdfMake.vfs) {
  pdfMake.vfs = (pdfFonts as any).pdfMake.vfs
}

const Reports = () => {
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year'>('month')
  const [loading, setLoading] = useState(true)
  const [reportType, setReportType] = useState<'summary' | 'totalRevenue' | 'bookingRevenue' | 'serviceRevenue' | 'occupancyRate'>('summary')
  
  // Report data states
  const [totalRevenue, setTotalRevenue] = useState({ current: 0, previous: 0, change: 0 })
  const [bookingRevenue, setBookingRevenue] = useState({ current: 0, previous: 0, change: 0 })
  const [serviceRevenue, setServiceRevenue] = useState({ current: 0, previous: 0, change: 0 })
  const [occupancyRate, setOccupancyRate] = useState({ current: 0, previous: 0, change: 0 })
  
  // Detailed report data
  const [totalRevenueDetails, setTotalRevenueDetails] = useState<any[]>([])
  const [bookingRevenueDetails, setBookingRevenueDetails] = useState<any[]>([])
  const [serviceRevenueDetails, setServiceRevenueDetails] = useState<any[]>([])
  const [occupancyRateDetails, setOccupancyRateDetails] = useState<any[]>([])
  

  // Helper function to get date range based on period
  const getDateRange = (period: 'week' | 'month' | 'year', isPrevious: boolean = false) => {
    const now = new Date()
    let start: Date
    let end: Date

    if (period === 'week') {
      const dayOfWeek = now.getDay()
      const diff = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1) // Monday
      start = new Date(now.setDate(diff))
      start.setHours(0, 0, 0, 0)
      if (isPrevious) {
        start.setDate(start.getDate() - 7)
      }
      end = new Date(start)
      end.setDate(end.getDate() + 6)
      end.setHours(23, 59, 59, 999)
    } else if (period === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1)
      start.setHours(0, 0, 0, 0)
      if (isPrevious) {
        start.setMonth(start.getMonth() - 1)
      }
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      end.setHours(23, 59, 59, 999)
      if (isPrevious) {
        end = new Date(now.getFullYear(), now.getMonth(), 0)
        end.setHours(23, 59, 59, 999)
      }
    } else { // year
      start = new Date(now.getFullYear(), 0, 1)
      start.setHours(0, 0, 0, 0)
      if (isPrevious) {
        start.setFullYear(start.getFullYear() - 1)
      }
      end = new Date(now.getFullYear(), 11, 31)
      end.setHours(23, 59, 59, 999)
      if (isPrevious) {
        end = new Date(now.getFullYear() - 1, 11, 31)
        end.setHours(23, 59, 59, 999)
      }
    }

    return { start: start.toISOString(), end: end.toISOString() }
  }

  // Calculate hours between two dates
  const getHours = (startDate: string, endDate: string): number => {
    const start = new Date(startDate)
    const end = new Date(endDate)
    const diffMs = end.getTime() - start.getTime()
    return diffMs / (1000 * 60 * 60) // Convert to hours
  }

  // Fetch total revenue from invoices
  const fetchTotalRevenue = async (period: 'week' | 'month' | 'year') => {
    const currentRange = getDateRange(period, false)
    const previousRange = getDateRange(period, true)

    try {
      // Current period
      const { data: currentInvoices } = await supabase
        .from('hóa đơn')
        .select('total, create_date')
        .gte('create_date', currentRange.start.split('T')[0])
        .lte('create_date', currentRange.end.split('T')[0])

      const currentTotal = (currentInvoices || []).reduce((sum, inv) => sum + (Number(inv.total) || 0), 0)

      // Previous period
      const { data: previousInvoices } = await supabase
        .from('hóa đơn')
        .select('total, create_date')
        .gte('create_date', previousRange.start.split('T')[0])
        .lte('create_date', previousRange.end.split('T')[0])

      const previousTotal = (previousInvoices || []).reduce((sum, inv) => sum + (Number(inv.total) || 0), 0)

      const change = previousTotal > 0 ? ((currentTotal - previousTotal) / previousTotal) * 100 : 0

      setTotalRevenue({
        current: currentTotal,
        previous: previousTotal,
        change: Number(change.toFixed(1))
      })
    } catch (error) {
      console.error('Error fetching total revenue:', error)
    }
  }

  // Fetch booking revenue (from spaces)
  const fetchBookingRevenue = async (period: 'week' | 'month' | 'year') => {
    const currentRange = getDateRange(period, false)
    const previousRange = getDateRange(period, true)

    try {
      // Fetch bookings in current period
      const { data: currentBookings } = await supabase
        .from('đặt chỗ')
        .select('booking_id, checkin, checkout')
        .gte('checkin', currentRange.start)
        .lte('checkin', currentRange.end)

      // Fetch booking details
      const bookingIds = (currentBookings || []).map(b => b.booking_id)
      let currentBookingRevenue = 0

      if (bookingIds.length > 0) {
        const { data: bookingDetails } = await supabase
          .from('chi tiết đặt chỗ')
          .select('booking_id, space_id')
          .in('booking_id', bookingIds)

        // Fetch spaces to get space_type_id
        const spaceIds = [...new Set((bookingDetails || []).map(bd => bd.space_id).filter(Boolean))]
        if (spaceIds.length > 0) {
          const { data: spaces } = await supabase
            .from('không gian')
            .select('space_id, space_type_id')
            .in('space_id', spaceIds)

          // Fetch space types to get prices
          const spaceTypeIds = [...new Set((spaces || []).map(s => s.space_type_id).filter(Boolean))]
          if (spaceTypeIds.length > 0) {
            const { data: spaceTypes } = await supabase
              .from('loại không gian')
              .select('space_type_id, unit_price_hourly')
              .in('space_type_id', spaceTypeIds)

            const priceMap: Record<string, number> = {}
            ;(spaceTypes || []).forEach(st => {
              priceMap[String(st.space_type_id)] = Number(st.unit_price_hourly || 0)
            })

            const spaceTypeMap: Record<string, string> = {}
            ;(spaces || []).forEach(s => {
              spaceTypeMap[String(s.space_id)] = String(s.space_type_id)
            })

            // Calculate revenue for each booking
            ;(currentBookings || []).forEach(booking => {
              const hours = getHours(booking.checkin, booking.checkout)
              const details = (bookingDetails || []).filter(bd => bd.booking_id === booking.booking_id)
              details.forEach(detail => {
                const spaceTypeId = spaceTypeMap[String(detail.space_id)]
                const pricePerHour = priceMap[spaceTypeId] || 0
                currentBookingRevenue += Math.round(pricePerHour * hours)
              })
            })
          }
        }
      }

      // Previous period
      const { data: previousBookings } = await supabase
        .from('đặt chỗ')
        .select('booking_id, checkin, checkout')
        .gte('checkin', previousRange.start)
        .lte('checkin', previousRange.end)

      const prevBookingIds = (previousBookings || []).map(b => b.booking_id)
      let previousBookingRevenue = 0

      if (prevBookingIds.length > 0) {
        const { data: prevBookingDetails } = await supabase
          .from('chi tiết đặt chỗ')
          .select('booking_id, space_id')
          .in('booking_id', prevBookingIds)

        const prevSpaceIds = [...new Set((prevBookingDetails || []).map(bd => bd.space_id).filter(Boolean))]
        if (prevSpaceIds.length > 0) {
          const { data: prevSpaces } = await supabase
            .from('không gian')
            .select('space_id, space_type_id')
            .in('space_id', prevSpaceIds)

          const prevSpaceTypeIds = [...new Set((prevSpaces || []).map(s => s.space_type_id).filter(Boolean))]
          if (prevSpaceTypeIds.length > 0) {
            const { data: prevSpaceTypes } = await supabase
              .from('loại không gian')
              .select('space_type_id, unit_price_hourly')
              .in('space_type_id', prevSpaceTypeIds)

            const prevPriceMap: Record<string, number> = {}
            ;(prevSpaceTypes || []).forEach(st => {
              prevPriceMap[String(st.space_type_id)] = Number(st.unit_price_hourly || 0)
            })

            const prevSpaceTypeMap: Record<string, string> = {}
            ;(prevSpaces || []).forEach(s => {
              prevSpaceTypeMap[String(s.space_id)] = String(s.space_type_id)
            })

            ;(previousBookings || []).forEach(booking => {
              const hours = getHours(booking.checkin, booking.checkout)
              const details = (prevBookingDetails || []).filter(bd => bd.booking_id === booking.booking_id)
              details.forEach(detail => {
                const spaceTypeId = prevSpaceTypeMap[String(detail.space_id)]
                const pricePerHour = prevPriceMap[spaceTypeId] || 0
                previousBookingRevenue += Math.round(pricePerHour * hours)
              })
            })
          }
        }
      }

      const change = previousBookingRevenue > 0 ? ((currentBookingRevenue - previousBookingRevenue) / previousBookingRevenue) * 100 : 0

      setBookingRevenue({
        current: currentBookingRevenue,
        previous: previousBookingRevenue,
        change: Number(change.toFixed(1))
      })
    } catch (error) {
      console.error('Error fetching booking revenue:', error)
    }
  }

  // Fetch service revenue
  const fetchServiceRevenue = async (period: 'week' | 'month' | 'year') => {
    const currentRange = getDateRange(period, false)
    const previousRange = getDateRange(period, true)

    try {
      // Fetch bookings in current period
      const { data: currentBookings } = await supabase
        .from('đặt chỗ')
        .select('booking_id')
        .gte('checkin', currentRange.start)
        .lte('checkin', currentRange.end)

      const bookingIds = (currentBookings || []).map(b => b.booking_id)
      let currentServiceRevenue = 0

      if (bookingIds.length > 0) {
        // Fetch invoices to get booking_service_id
        const { data: invoices } = await supabase
          .from('hóa đơn')
          .select('booking_service_id')
          .in('booking_id', bookingIds)
          .not('booking_service_id', 'is', null)

        const serviceIds = (invoices || []).map(inv => inv.booking_service_id).filter(Boolean)
        if (serviceIds.length > 0) {
          // Fetch service details
          const { data: serviceDetails } = await supabase
            .from('chi tiết booking dịch vụ')
            .select('service_id, service_quantity')
            .in('booking_service_id', serviceIds)

          // Fetch services to get prices
          const serviceIdsList = [...new Set((serviceDetails || []).map(sd => sd.service_id).filter(Boolean))]
          if (serviceIdsList.length > 0) {
            const { data: services } = await supabase
              .from('dịch vụ')
              .select('service_id, unit_price')
              .in('service_id', serviceIdsList)

            const priceMap: Record<string, number> = {}
            ;(services || []).forEach(s => {
              priceMap[String(s.service_id)] = Number(s.unit_price || 0)
            })

            ;(serviceDetails || []).forEach(detail => {
              const price = priceMap[String(detail.service_id)] || 0
              const quantity = Number(detail.service_quantity || 0)
              currentServiceRevenue += price * quantity
            })
          }
        }
      }

      // Previous period
      const { data: previousBookings } = await supabase
        .from('đặt chỗ')
        .select('booking_id')
        .gte('checkin', previousRange.start)
        .lte('checkin', previousRange.end)

      const prevBookingIds = (previousBookings || []).map(b => b.booking_id)
      let previousServiceRevenue = 0

      if (prevBookingIds.length > 0) {
        const { data: prevInvoices } = await supabase
          .from('hóa đơn')
          .select('booking_service_id')
          .in('booking_id', prevBookingIds)
          .not('booking_service_id', 'is', null)

        const prevServiceIds = (prevInvoices || []).map(inv => inv.booking_service_id).filter(Boolean)
        if (prevServiceIds.length > 0) {
          const { data: prevServiceDetails } = await supabase
            .from('chi tiết booking dịch vụ')
            .select('service_id, service_quantity')
            .in('booking_service_id', prevServiceIds)

          const prevServiceIdsList = [...new Set((prevServiceDetails || []).map(sd => sd.service_id).filter(Boolean))]
          if (prevServiceIdsList.length > 0) {
            const { data: prevServices } = await supabase
              .from('dịch vụ')
              .select('service_id, unit_price')
              .in('service_id', prevServiceIdsList)

            const prevPriceMap: Record<string, number> = {}
            ;(prevServices || []).forEach(s => {
              prevPriceMap[String(s.service_id)] = Number(s.unit_price || 0)
            })

            ;(prevServiceDetails || []).forEach(detail => {
              const price = prevPriceMap[String(detail.service_id)] || 0
              const quantity = Number(detail.service_quantity || 0)
              previousServiceRevenue += price * quantity
            })
          }
        }
      }

      const change = previousServiceRevenue > 0 ? ((currentServiceRevenue - previousServiceRevenue) / previousServiceRevenue) * 100 : 0

      setServiceRevenue({
        current: currentServiceRevenue,
        previous: previousServiceRevenue,
        change: Number(change.toFixed(1))
      })
    } catch (error) {
      console.error('Error fetching service revenue:', error)
    }
  }

  // Fetch occupancy rate
  const fetchOccupancyRate = async (period: 'week' | 'month' | 'year') => {
    const currentRange = getDateRange(period, false)
    const previousRange = getDateRange(period, true)

    try {
      // Get total spaces
      const { data: allSpaces } = await supabase
        .from('không gian')
        .select('space_id')
      
      const totalSpaces = (allSpaces || []).length

      // Current period: Get booked spaces
      const { data: currentBookings } = await supabase
        .from('đặt chỗ')
        .select('booking_id')
        .gte('checkin', currentRange.start)
        .lte('checkin', currentRange.end)

      const currentBookingIds = (currentBookings || []).map(b => b.booking_id)
      let currentBookedSpaces = 0

      if (currentBookingIds.length > 0) {
        const { data: currentDetails } = await supabase
          .from('chi tiết đặt chỗ')
          .select('space_id')
          .in('booking_id', currentBookingIds)

        const uniqueSpaces = new Set((currentDetails || []).map(d => d.space_id).filter(Boolean))
        currentBookedSpaces = uniqueSpaces.size
      }

      const currentOccupancy = totalSpaces > 0 ? (currentBookedSpaces / totalSpaces) * 100 : 0

      // Previous period
      const { data: previousBookings } = await supabase
        .from('đặt chỗ')
        .select('booking_id')
        .gte('checkin', previousRange.start)
        .lte('checkin', previousRange.end)

      const previousBookingIds = (previousBookings || []).map(b => b.booking_id)
      let previousBookedSpaces = 0

      if (previousBookingIds.length > 0) {
        const { data: previousDetails } = await supabase
          .from('chi tiết đặt chỗ')
          .select('space_id')
          .in('booking_id', previousBookingIds)

        const prevUniqueSpaces = new Set((previousDetails || []).map(d => d.space_id).filter(Boolean))
        previousBookedSpaces = prevUniqueSpaces.size
      }

      const previousOccupancy = totalSpaces > 0 ? (previousBookedSpaces / totalSpaces) * 100 : 0
      const change = previousOccupancy > 0 ? ((currentOccupancy - previousOccupancy) / previousOccupancy) * 100 : 0

      setOccupancyRate({
        current: Number(currentOccupancy.toFixed(1)),
        previous: Number(previousOccupancy.toFixed(1)),
        change: Number(change.toFixed(1))
      })
    } catch (error) {
      console.error('Error fetching occupancy rate:', error)
    }
  }



  // Fetch detailed total revenue by month
  const fetchTotalRevenueDetails = async () => {
    try {
      const currentRange = getDateRange(selectedPeriod, false)
      const now = new Date()
      const startDate = new Date(currentRange.start)
      const endDate = new Date(currentRange.end)
      
      const details: any[] = []
      
      if (selectedPeriod === 'month') {
        // Group by day
        const currentDate = new Date(startDate)
        while (currentDate <= endDate) {
          const dayStart = new Date(currentDate)
          dayStart.setHours(0, 0, 0, 0)
          const dayEnd = new Date(currentDate)
          dayEnd.setHours(23, 59, 59, 999)
          
          const { data: invoices } = await supabase
            .from('hóa đơn')
            .select('total, create_date')
            .gte('create_date', dayStart.toISOString().split('T')[0])
            .lte('create_date', dayEnd.toISOString().split('T')[0])
          
          const revenue = (invoices || []).reduce((sum, inv) => sum + (Number(inv.total) || 0), 0)
          
          details.push({
            period: dayStart.toLocaleDateString('vi-VN'),
            revenue: revenue
          })
          
          currentDate.setDate(currentDate.getDate() + 1)
        }
      } else if (selectedPeriod === 'year') {
        // Group by month
        for (let month = 0; month < 12; month++) {
          const monthStart = new Date(now.getFullYear(), month, 1)
          const monthEnd = new Date(now.getFullYear(), month + 1, 0, 23, 59, 59, 999)
          
          const { data: invoices } = await supabase
            .from('hóa đơn')
            .select('total, create_date')
            .gte('create_date', monthStart.toISOString().split('T')[0])
            .lte('create_date', monthEnd.toISOString().split('T')[0])
          
          const revenue = (invoices || []).reduce((sum, inv) => sum + (Number(inv.total) || 0), 0)
          
          details.push({
            period: `Tháng ${month + 1}`,
            revenue: revenue
          })
        }
      }
      
      setTotalRevenueDetails(details)
    } catch (error) {
      console.error('Error fetching total revenue details:', error)
    }
  }

  // Fetch detailed booking revenue by space type
  const fetchBookingRevenueDetails = async () => {
    try {
      const currentRange = getDateRange(selectedPeriod, false)
      
      console.log('Fetching booking revenue details for period:', currentRange)
      
      // Lấy tất cả các booking trong kỳ
      const { data: bookings, error: bookingsError } = await supabase
        .from('đặt chỗ')
        .select('booking_id, checkin, checkout')
        .gte('checkin', currentRange.start)
        .lte('checkin', currentRange.end)
      
      if (bookingsError) {
        console.error('Error fetching bookings:', bookingsError)
        setBookingRevenueDetails([])
        return
      }
      
      console.log('Bookings found:', bookings?.length || 0)
      
      const bookingIds = (bookings || []).map(b => b.booking_id)
      
      if (bookingIds.length === 0) {
        console.log('No bookings found in period')
        setBookingRevenueDetails([])
        return
      }
      
      // Lấy hóa đơn cho các booking này để lấy doanh thu thực tế
      const { data: invoices, error: invoicesError } = await supabase
        .from('hóa đơn')
        .select('booking_id, total')
        .in('booking_id', bookingIds)
      
      if (invoicesError) {
        console.error('Error fetching invoices:', invoicesError)
      }
      
      // Tạo map booking_id -> total từ hóa đơn
      const invoiceMap: Record<string, number> = {}
      ;(invoices || []).forEach(inv => {
        invoiceMap[String(inv.booking_id)] = Number(inv.total || 0)
      })
      
      // Lấy chi tiết đặt chỗ cho các booking này
      const { data: bookingDetails, error: detailsError } = await supabase
        .from('chi tiết đặt chỗ')
        .select('booking_id, space_id')
        .in('booking_id', bookingIds)
      
      if (detailsError) {
        console.error('Error fetching booking details:', detailsError)
        setBookingRevenueDetails([])
        return
      }
      
      console.log('Booking details found:', bookingDetails?.length || 0)
      
      // Lấy tất cả space_id từ chi tiết đặt chỗ
      const spaceIds = [...new Set((bookingDetails || []).map(bd => bd.space_id).filter(Boolean))]
      
      console.log('Unique space IDs:', spaceIds.length)
      
      if (spaceIds.length === 0) {
        console.log('No space IDs found')
        setBookingRevenueDetails([])
        return
      }
      
      // Lấy thông tin không gian
      const { data: spaces, error: spacesError } = await supabase
        .from('không gian')
        .select('space_id, space_type_id')
        .in('space_id', spaceIds)
      
      if (spacesError) {
        console.error('Error fetching spaces:', spacesError)
        setBookingRevenueDetails([])
        return
      }
      
      console.log('Spaces found:', spaces?.length || 0)
      
      // Tạo map space_id -> space_type_id
      const spaceTypeMap: Record<string, string> = {}
      ;(spaces || []).forEach(s => {
        spaceTypeMap[String(s.space_id)] = String(s.space_type_id)
      })
      
      console.log('Space type map:', Object.keys(spaceTypeMap).length)
      
      // Lấy tất cả loại không gian
      const spaceTypeIds = [...new Set(Object.values(spaceTypeMap).filter(Boolean))]
      
      if (spaceTypeIds.length === 0) {
        console.log('No space type IDs found')
        setBookingRevenueDetails([])
        return
      }
      
      console.log('Space type IDs:', spaceTypeIds)
      
      const { data: spaceTypes, error: spaceTypesError } = await supabase
        .from('loại không gian')
        .select('space_type_id, space_name, unit_price_hourly')
        .in('space_type_id', spaceTypeIds)
      
      if (spaceTypesError) {
        console.error('Error fetching space types:', spaceTypesError)
        setBookingRevenueDetails([])
        return
      }
      
      console.log('Space types found:', spaceTypes?.length || 0)
      
      // Tạo map space_type_id -> thông tin loại không gian
      const spaceTypeInfoMap: Record<string, any> = {}
      ;(spaceTypes || []).forEach(st => {
        spaceTypeInfoMap[String(st.space_type_id)] = {
          name: st.space_name,
          pricePerHour: Number(st.unit_price_hourly || 0)
        }
      })
      
      // Nhóm theo loại không gian và tính toán
      const revenueBySpaceType: Record<string, { bookings: Set<string>, revenue: number }> = {}
      
      // Khởi tạo cho tất cả loại không gian
      ;(spaceTypes || []).forEach(st => {
        revenueBySpaceType[String(st.space_type_id)] = {
          bookings: new Set(),
          revenue: 0
        }
      })
      
      // Tính toán doanh thu cho từng booking
      ;(bookings || []).forEach(booking => {
        const detailsForBooking = (bookingDetails || []).filter(bd => bd.booking_id === booking.booking_id)
        const hours = getHours(booking.checkin, booking.checkout)
        
        if (hours <= 0) {
          console.warn('Invalid hours for booking:', booking.booking_id, hours)
          return
        }
        
        // Tính tổng giá trị không gian cho booking này
        let totalSpaceValue = 0
        const spaceTypeCounts: Record<string, number> = {}
        
        detailsForBooking.forEach(detail => {
          const spaceTypeId = spaceTypeMap[String(detail.space_id)]
          if (spaceTypeId && spaceTypeInfoMap[spaceTypeId]) {
            const pricePerHour = spaceTypeInfoMap[spaceTypeId]?.pricePerHour || 0
            const spaceValue = Math.round(pricePerHour * hours)
            totalSpaceValue += spaceValue
            
            if (!spaceTypeCounts[spaceTypeId]) {
              spaceTypeCounts[spaceTypeId] = 0
            }
            spaceTypeCounts[spaceTypeId] += spaceValue
          }
        })
        
        // Lấy tổng tiền từ hóa đơn (nếu có), nếu không thì dùng giá tính toán
        const invoiceTotal = invoiceMap[String(booking.booking_id)] || 0
        const bookingTotal = invoiceTotal > 0 ? invoiceTotal : totalSpaceValue
        
        // Phân bổ doanh thu theo tỷ lệ giá trị không gian
        if (totalSpaceValue > 0) {
          Object.keys(spaceTypeCounts).forEach(spaceTypeId => {
            if (revenueBySpaceType[spaceTypeId]) {
              revenueBySpaceType[spaceTypeId].bookings.add(booking.booking_id)
              const ratio = spaceTypeCounts[spaceTypeId] / totalSpaceValue
              revenueBySpaceType[spaceTypeId].revenue += Math.round(bookingTotal * ratio)
            }
          })
        } else {
          // Nếu không tính được giá trị, phân bổ đều
          const spaceTypesInBooking = [...new Set(detailsForBooking.map(d => spaceTypeMap[String(d.space_id)]).filter(Boolean))]
          if (spaceTypesInBooking.length > 0) {
            const revenuePerType = Math.round(bookingTotal / spaceTypesInBooking.length)
            spaceTypesInBooking.forEach(spaceTypeId => {
              if (revenueBySpaceType[spaceTypeId]) {
                revenueBySpaceType[spaceTypeId].bookings.add(booking.booking_id)
                revenueBySpaceType[spaceTypeId].revenue += revenuePerType
              }
            })
          }
        }
      })
      
      // Chuyển đổi thành mảng - hiển thị tất cả loại không gian có trong booking details
      const details: any[] = []
      Object.keys(revenueBySpaceType).forEach(spaceTypeId => {
        const data = revenueBySpaceType[spaceTypeId]
        const spaceTypeInfo = spaceTypeInfoMap[spaceTypeId]
        if (spaceTypeInfo && data.bookings.size > 0) {
          // Chỉ hiển thị loại không gian có booking
          details.push({
            spaceType: spaceTypeInfo.name,
            bookings: data.bookings.size,
            revenue: data.revenue
          })
        }
      })
      
      console.log('Final details:', details)
      
      // Sắp xếp theo doanh thu giảm dần
      details.sort((a, b) => b.revenue - a.revenue)
      
      setBookingRevenueDetails(details)
    } catch (error) {
      console.error('Error fetching booking revenue details:', error)
      setBookingRevenueDetails([])
    }
  }

  // Fetch detailed service revenue by service
  const fetchServiceRevenueDetails = async () => {
    try {
      const currentRange = getDateRange(selectedPeriod, false)
      
      const { data: currentBookings } = await supabase
        .from('đặt chỗ')
        .select('booking_id')
        .gte('checkin', currentRange.start)
        .lte('checkin', currentRange.end)
      
      const bookingIds = (currentBookings || []).map(b => b.booking_id)
      
      if (bookingIds.length > 0) {
        const { data: invoices } = await supabase
          .from('hóa đơn')
          .select('booking_service_id')
          .in('booking_id', bookingIds)
          .not('booking_service_id', 'is', null)
        
        const serviceIds = (invoices || []).map(inv => inv.booking_service_id).filter(Boolean)
        
        if (serviceIds.length > 0) {
          const { data: serviceDetails } = await supabase
            .from('chi tiết booking dịch vụ')
            .select('service_id, service_quantity, booking_service_id')
            .in('booking_service_id', serviceIds)
          
          const serviceIdsList = [...new Set((serviceDetails || []).map(sd => sd.service_id).filter(Boolean))]
          
          if (serviceIdsList.length > 0) {
            const { data: services } = await supabase
              .from('dịch vụ')
              .select('service_id, service_name, unit_price')
              .in('service_id', serviceIdsList)
            
            const details: any[] = []
            
            ;(services || []).forEach(service => {
              const detailsForService = (serviceDetails || []).filter(sd => sd.service_id === service.service_id)
              const totalQuantity = detailsForService.reduce((sum, d) => sum + (Number(d.service_quantity) || 0), 0)
              const revenue = Number(service.unit_price || 0) * totalQuantity
              
              details.push({
                serviceName: service.service_name,
                quantity: totalQuantity,
                unitPrice: Number(service.unit_price || 0),
                revenue: revenue
              })
            })
            
            setServiceRevenueDetails(details)
          }
        }
      }
    } catch (error) {
      console.error('Error fetching service revenue details:', error)
    }
  }

  // Fetch detailed occupancy rate by space type
  const fetchOccupancyRateDetails = async () => {
    try {
      const currentRange = getDateRange(selectedPeriod, false)
      
      const { data: spaceTypes } = await supabase
        .from('loại không gian')
        .select('space_type_id, space_name')
      
      const details: any[] = []
      
      for (const spaceType of (spaceTypes || [])) {
        const { data: spaces } = await supabase
          .from('không gian')
          .select('space_id')
          .eq('space_type_id', spaceType.space_type_id)
        
        const totalSpaces = (spaces || []).length
        const spaceIds = (spaces || []).map(s => s.space_id)
        
        if (spaceIds.length > 0) {
          const { data: bookingDetails } = await supabase
            .from('chi tiết đặt chỗ')
            .select('booking_id, space_id')
            .in('space_id', spaceIds)
          
          const bookingIds = [...new Set((bookingDetails || []).map(bd => bd.booking_id).filter(Boolean))]
          
          if (bookingIds.length > 0) {
            await supabase
              .from('đặt chỗ')
              .select('booking_id')
              .in('booking_id', bookingIds)
              .gte('checkin', currentRange.start)
              .lte('checkin', currentRange.end)
            
            const bookedSpaces = new Set((bookingDetails || []).map(bd => bd.space_id).filter(Boolean)).size
            const occupancy = totalSpaces > 0 ? (bookedSpaces / totalSpaces) * 100 : 0
            
            details.push({
              spaceType: spaceType.space_name,
              totalSpaces: totalSpaces,
              bookedSpaces: bookedSpaces,
              occupancy: Number(occupancy.toFixed(1))
            })
          } else {
            details.push({
              spaceType: spaceType.space_name,
              totalSpaces: totalSpaces,
              bookedSpaces: 0,
              occupancy: 0
            })
          }
        }
      }
      
      setOccupancyRateDetails(details)
    } catch (error) {
      console.error('Error fetching occupancy rate details:', error)
    }
  }

  // Fetch all reports
  const fetchReports = async () => {
    setLoading(true)
    await Promise.all([
      fetchTotalRevenue(selectedPeriod),
      fetchBookingRevenue(selectedPeriod),
      fetchServiceRevenue(selectedPeriod),
      fetchOccupancyRate(selectedPeriod),
      fetchTotalRevenueDetails(),
      fetchBookingRevenueDetails(),
      fetchServiceRevenueDetails(),
      fetchOccupancyRateDetails()
    ])
    setLoading(false)
  }

  useEffect(() => {
    fetchReports()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPeriod])


  const formatCurrency = (value: number) => {
    return value.toLocaleString('vi-VN') + ' ₫'
  }

  // Helper function to generate report header
  const generateReportHeader = () => {
    // Format date: "ngày 16 tháng 3 năm 2025"
    const dateObj = new Date()
    const day = dateObj.getDate()
    const month = dateObj.getMonth() + 1
    const year = dateObj.getFullYear()
    const formattedDate = `ngày ${day} tháng ${month} năm ${year}`

    return {
      columns: [
        // Left column
        {
          width: '*',
          stack: [
            {
              text: 'CÔNG TY TNHH UPGEN',
              bold: true,
              fontSize: 12,
              margin: [30, 0, 0, 5]
            },
            {
              text: 'Chi nhánh UpGen Đống Đa',
              bold: true,
              fontSize: 11,
              margin: [30, 0, 0, 5]
            },
            {
              canvas: [{ type: 'line', x1: 0, y1: 0, x2: 200, y2: 0, lineWidth: 0.5, dash: { length: 3 } }],
              margin: [0, 0, 0, 0]
            }
          ]
        },
        // Right column
        {
          width: '*',
          alignment: 'right',
          stack: [
            {
              text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',
              bold: true,
              fontSize: 12,
              alignment: 'right',
              margin: [0, 0, 0, 5]
            },
            {
              text: 'Độc Lập – Tự Do – Hạnh Phúc',
              bold: true,
              fontSize: 11,
              alignment: 'right',
              margin: [0, 0, 40, 5]
            },
            {
              canvas: [{ type: 'line', x1: 0, y1: 0, x2: 200, y2: 0, lineWidth: 0.5, dash: { length: 3 } }],
              margin: [0, 0, 0, 5]
            },
            {
              text: `Hà Nội, ${formattedDate}`,
              italics: true,
              fontSize: 11,
              margin: [0, 0, 0, 0]
            }
          ]
        }
      ],
      margin: [0, 0, 0, 20]
    }
  }

  const getPeriodLabel = () => {
    switch (selectedPeriod) {
      case 'week':
        return 'Theo tuần'
      case 'month':
        return 'Theo tháng'
      case 'year':
        return 'Theo năm'
      default:
        return 'Theo tháng'
    }
  }

  const handleExportPDF = () => {
    const periodLabel = getPeriodLabel()
    const currentDate = new Date().toLocaleDateString('vi-VN')
    const currentTime = new Date().toLocaleTimeString('vi-VN')

    let docDefinition: any

    if (reportType === 'summary') {
      // Báo cáo tổng hợp
      docDefinition = generateSummaryReport(periodLabel, currentDate, currentTime)
    } else if (reportType === 'totalRevenue') {
      // Báo cáo chi tiết tổng doanh thu
      docDefinition = generateTotalRevenueDetailReport(periodLabel, currentDate, currentTime)
    } else if (reportType === 'bookingRevenue') {
      // Báo cáo chi tiết doanh thu đặt chỗ
      docDefinition = generateBookingRevenueDetailReport(periodLabel, currentDate, currentTime)
    } else if (reportType === 'serviceRevenue') {
      // Báo cáo chi tiết doanh thu dịch vụ
      docDefinition = generateServiceRevenueDetailReport(periodLabel, currentDate, currentTime)
    } else if (reportType === 'occupancyRate') {
      // Báo cáo chi tiết tỷ lệ lấp đầy
      docDefinition = generateOccupancyRateDetailReport(periodLabel, currentDate, currentTime)
    } else {
      docDefinition = generateSummaryReport(periodLabel, currentDate, currentTime)
    }

    // Create and download PDF
    pdfMake.createPdf(docDefinition).download(`BaoCao_${reportType === 'summary' ? 'TongHop' : reportType === 'totalRevenue' ? 'TongDoanhThu' : reportType === 'bookingRevenue' ? 'DoanhThuDatCho' : reportType === 'serviceRevenue' ? 'DoanhThuDichVu' : 'TyLeLapDay'}_${periodLabel.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`)
  }

  // Generate summary report
  const generateSummaryReport = (periodLabel: string, currentDate: string, currentTime: string) => {
    return {
      content: [
        // Company and National Header
        generateReportHeader(),
        // Report Title Header
        {
          text: 'BÁO CÁO TỔNG HỢP',
          style: 'header',
          alignment: 'center',
          margin: [0, 0, 0, 10]
        },
        {
          text: `Kỳ báo cáo: ${periodLabel}`,
          style: 'subheader',
          alignment: 'center',
          margin: [0, 0, 0, 5]
        },
        {
          text: `Ngày xuất: ${currentDate} ${currentTime}`,
          style: 'normalText',
          alignment: 'center',
          margin: [0, 0, 0, 20]
        },

        // 1. Báo cáo tổng doanh thu
        {
          text: '1. BÁO CÁO TỔNG DOANH THU',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        {
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: 'Chỉ số', style: 'tableHeader', bold: true },
                { text: 'Giá trị hiện tại', style: 'tableHeader', alignment: 'right' },
                { text: 'Kỳ trước', style: 'tableHeader', alignment: 'right' },
                { text: 'Thay đổi (%)', style: 'tableHeader', alignment: 'right' }
              ],
              [
                'Tổng doanh thu',
                { text: formatCurrency(totalRevenue.current), alignment: 'right' },
                { text: formatCurrency(totalRevenue.previous), alignment: 'right' },
                {
                  text: `${totalRevenue.change >= 0 ? '+' : ''}${totalRevenue.change}%`,
                  alignment: 'right',
                  color: totalRevenue.change >= 0 ? '#10b981' : '#ef4444'
                }
              ]
            ]
          },
          margin: [0, 0, 0, 20]
        },

        // 2. Báo cáo doanh thu đặt chỗ
        {
          text: '2. BÁO CÁO DOANH THU ĐẶT CHỖ',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        {
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: 'Chỉ số', style: 'tableHeader', bold: true },
                { text: 'Giá trị hiện tại', style: 'tableHeader', alignment: 'right' },
                { text: 'Kỳ trước', style: 'tableHeader', alignment: 'right' },
                { text: 'Thay đổi (%)', style: 'tableHeader', alignment: 'right' }
              ],
              [
                'Doanh thu đặt chỗ',
                { text: formatCurrency(bookingRevenue.current), alignment: 'right' },
                { text: formatCurrency(bookingRevenue.previous), alignment: 'right' },
                {
                  text: `${bookingRevenue.change >= 0 ? '+' : ''}${bookingRevenue.change}%`,
                  alignment: 'right',
                  color: bookingRevenue.change >= 0 ? '#10b981' : '#ef4444'
                }
              ]
            ]
          },
          margin: [0, 0, 0, 20]
        },

        // 3. Báo cáo tổng doanh thu dịch vụ
        {
          text: '3. BÁO CÁO TỔNG DOANH THU DỊCH VỤ',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        {
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: 'Chỉ số', style: 'tableHeader', bold: true },
                { text: 'Giá trị hiện tại', style: 'tableHeader', alignment: 'right' },
                { text: 'Kỳ trước', style: 'tableHeader', alignment: 'right' },
                { text: 'Thay đổi (%)', style: 'tableHeader', alignment: 'right' }
              ],
              [
                'Doanh thu dịch vụ',
                { text: formatCurrency(serviceRevenue.current), alignment: 'right' },
                { text: formatCurrency(serviceRevenue.previous), alignment: 'right' },
                {
                  text: `${serviceRevenue.change >= 0 ? '+' : ''}${serviceRevenue.change}%`,
                  alignment: 'right',
                  color: serviceRevenue.change >= 0 ? '#10b981' : '#ef4444'
                }
              ]
            ]
          },
          margin: [0, 0, 0, 20]
        },

        // 4. Báo cáo tỷ lệ lấp đầy
        {
          text: '4. BÁO CÁO TỶ LỆ LẤP ĐẦY',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        {
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: 'Chỉ số', style: 'tableHeader', bold: true },
                { text: 'Giá trị hiện tại', style: 'tableHeader', alignment: 'right' },
                { text: 'Kỳ trước', style: 'tableHeader', alignment: 'right' },
                { text: 'Thay đổi (%)', style: 'tableHeader', alignment: 'right' }
              ],
              [
                'Tỷ lệ lấp đầy',
                { text: `${occupancyRate.current}%`, alignment: 'right' },
                { text: `${occupancyRate.previous}%`, alignment: 'right' },
                {
                  text: `${occupancyRate.change >= 0 ? '+' : ''}${occupancyRate.change}%`,
                  alignment: 'right',
                  color: occupancyRate.change >= 0 ? '#10b981' : '#ef4444'
                }
              ]
            ]
          },
          margin: [0, 0, 0, 20]
        },

      ],
      styles: {
        header: {
          fontSize: 20,
          bold: true
        },
        subheader: {
          fontSize: 14,
          bold: true
        },
        sectionTitle: {
          fontSize: 14,
          bold: true,
          color: '#1f2937'
        },
        normalText: {
          fontSize: 11
        },
        tableHeader: {
          fontSize: 10,
          fillColor: '#f3f4f6'
        }
      },
      defaultStyle: {
        font: 'Roboto'
      },
      pageSize: 'A4',
      pageMargins: [40, 60, 40, 60],
      footer: function(currentPage: number, pageCount: number) {
        return {
          text: `Trang ${currentPage}/${pageCount}`,
          alignment: 'center',
          fontSize: 10,
          italics: true,
          margin: [0, 10, 0, 0]
        }
      }
    }
  }

  // Generate detailed total revenue report
  const generateTotalRevenueDetailReport = (periodLabel: string, currentDate: string, currentTime: string) => {
    const detailTableBody = totalRevenueDetails.map((detail) => [
      detail.period,
      { text: formatCurrency(detail.revenue), alignment: 'right' }
    ])

    return {
      content: [
        // Company and National Header
        generateReportHeader(),
        // Report Title Header
        {
          text: 'BÁO CÁO CHI TIẾT TỔNG DOANH THU',
          style: 'header',
          alignment: 'center',
          margin: [0, 0, 0, 10]
        },
        {
          text: `Kỳ báo cáo: ${periodLabel}`,
          style: 'subheader',
          alignment: 'center',
          margin: [0, 0, 0, 5]
        },
        {
          text: `Ngày xuất: ${currentDate} ${currentTime}`,
          style: 'normalText',
          alignment: 'center',
          margin: [0, 0, 0, 20]
        },
        {
          text: 'TỔNG QUAN',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        {
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: 'Chỉ số', style: 'tableHeader', bold: true },
                { text: 'Giá trị hiện tại', style: 'tableHeader', alignment: 'right' },
                { text: 'Kỳ trước', style: 'tableHeader', alignment: 'right' },
                { text: 'Thay đổi (%)', style: 'tableHeader', alignment: 'right' }
              ],
              [
                'Tổng doanh thu',
                { text: formatCurrency(totalRevenue.current), alignment: 'right' },
                { text: formatCurrency(totalRevenue.previous), alignment: 'right' },
                {
                  text: `${totalRevenue.change >= 0 ? '+' : ''}${totalRevenue.change}%`,
                  alignment: 'right',
                  color: totalRevenue.change >= 0 ? '#10b981' : '#ef4444'
                }
              ]
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: 'CHI TIẾT THEO THỜI GIAN',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        totalRevenueDetails.length > 0 ? {
          table: {
            widths: ['*', 'auto'],
            body: [
              [
                { text: selectedPeriod === 'month' ? 'Ngày' : 'Tháng', style: 'tableHeader', bold: true },
                { text: 'Doanh thu', style: 'tableHeader', alignment: 'right' }
              ],
              ...detailTableBody
            ]
          },
          margin: [0, 0, 0, 20]
        } : {
          text: 'Không có dữ liệu',
          style: 'normalText',
          margin: [0, 0, 0, 20]
        }
      ],
      styles: {
        header: { fontSize: 20, bold: true },
        subheader: { fontSize: 14, bold: true },
        sectionTitle: { fontSize: 14, bold: true, color: '#1f2937' },
        normalText: { fontSize: 11 },
        tableHeader: { fontSize: 10, fillColor: '#f3f4f6' }
      },
      defaultStyle: { font: 'Roboto' },
      pageSize: 'A4',
      pageMargins: [40, 60, 40, 60],
      footer: function(currentPage: number, pageCount: number) {
        return {
          text: `Trang ${currentPage}/${pageCount}`,
          alignment: 'center',
          fontSize: 10,
          italics: true,
          margin: [0, 10, 0, 0]
        }
      }
    }
  }

  // Generate detailed booking revenue report
  const generateBookingRevenueDetailReport = (periodLabel: string, currentDate: string, currentTime: string) => {
    const detailTableBody = bookingRevenueDetails.map((detail) => [
      detail.spaceType,
      { text: String(detail.bookings), alignment: 'right' },
      { text: formatCurrency(detail.revenue), alignment: 'right' }
    ])

    return {
      content: [
        // Company and National Header
        generateReportHeader(),
        // Report Title Header
        {
          text: 'BÁO CÁO CHI TIẾT DOANH THU ĐẶT CHỖ',
          style: 'header',
          alignment: 'center',
          margin: [0, 0, 0, 10]
        },
        {
          text: `Kỳ báo cáo: ${periodLabel}`,
          style: 'subheader',
          alignment: 'center',
          margin: [0, 0, 0, 5]
        },
        {
          text: `Ngày xuất: ${currentDate} ${currentTime}`,
          style: 'normalText',
          alignment: 'center',
          margin: [0, 0, 0, 20]
        },
        {
          text: 'TỔNG QUAN',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        {
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: 'Chỉ số', style: 'tableHeader', bold: true },
                { text: 'Giá trị hiện tại', style: 'tableHeader', alignment: 'right' },
                { text: 'Kỳ trước', style: 'tableHeader', alignment: 'right' },
                { text: 'Thay đổi (%)', style: 'tableHeader', alignment: 'right' }
              ],
              [
                'Doanh thu đặt chỗ',
                { text: formatCurrency(bookingRevenue.current), alignment: 'right' },
                { text: formatCurrency(bookingRevenue.previous), alignment: 'right' },
                {
                  text: `${bookingRevenue.change >= 0 ? '+' : ''}${bookingRevenue.change}%`,
                  alignment: 'right',
                  color: bookingRevenue.change >= 0 ? '#10b981' : '#ef4444'
                }
              ]
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: 'CHI TIẾT THEO LOẠI KHÔNG GIAN',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        bookingRevenueDetails.length > 0 ? {
          table: {
            widths: ['*', 'auto', 'auto'],
            body: [
              [
                { text: 'Loại không gian', style: 'tableHeader', bold: true },
                { text: 'Số đơn đặt', style: 'tableHeader', alignment: 'right' },
                { text: 'Doanh thu', style: 'tableHeader', alignment: 'right' }
              ],
              ...detailTableBody
            ]
          },
          margin: [0, 0, 0, 20]
        } : {
          text: 'Không có dữ liệu',
          style: 'normalText',
          margin: [0, 0, 0, 20]
        }
      ],
      styles: {
        header: { fontSize: 20, bold: true },
        subheader: { fontSize: 14, bold: true },
        sectionTitle: { fontSize: 14, bold: true, color: '#1f2937' },
        normalText: { fontSize: 11 },
        tableHeader: { fontSize: 10, fillColor: '#f3f4f6' }
      },
      defaultStyle: { font: 'Roboto' },
      pageSize: 'A4',
      pageMargins: [40, 60, 40, 60],
      footer: function(currentPage: number, pageCount: number) {
        return {
          text: `Trang ${currentPage}/${pageCount}`,
          alignment: 'center',
          fontSize: 10,
          italics: true,
          margin: [0, 10, 0, 0]
        }
      }
    }
  }

  // Generate detailed service revenue report
  const generateServiceRevenueDetailReport = (periodLabel: string, currentDate: string, currentTime: string) => {
    const detailTableBody = serviceRevenueDetails.map((detail) => [
      detail.serviceName,
      { text: String(detail.quantity), alignment: 'right' },
      { text: formatCurrency(detail.unitPrice), alignment: 'right' },
      { text: formatCurrency(detail.revenue), alignment: 'right' }
    ])

    return {
      content: [
        // Company and National Header
        generateReportHeader(),
        // Report Title Header
        {
          text: 'BÁO CÁO CHI TIẾT DOANH THU DỊCH VỤ',
          style: 'header',
          alignment: 'center',
          margin: [0, 0, 0, 10]
        },
        {
          text: `Kỳ báo cáo: ${periodLabel}`,
          style: 'subheader',
          alignment: 'center',
          margin: [0, 0, 0, 5]
        },
        {
          text: `Ngày xuất: ${currentDate} ${currentTime}`,
          style: 'normalText',
          alignment: 'center',
          margin: [0, 0, 0, 20]
        },
        {
          text: 'TỔNG QUAN',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        {
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: 'Chỉ số', style: 'tableHeader', bold: true },
                { text: 'Giá trị hiện tại', style: 'tableHeader', alignment: 'right' },
                { text: 'Kỳ trước', style: 'tableHeader', alignment: 'right' },
                { text: 'Thay đổi (%)', style: 'tableHeader', alignment: 'right' }
              ],
              [
                'Doanh thu dịch vụ',
                { text: formatCurrency(serviceRevenue.current), alignment: 'right' },
                { text: formatCurrency(serviceRevenue.previous), alignment: 'right' },
                {
                  text: `${serviceRevenue.change >= 0 ? '+' : ''}${serviceRevenue.change}%`,
                  alignment: 'right',
                  color: serviceRevenue.change >= 0 ? '#10b981' : '#ef4444'
                }
              ]
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: 'CHI TIẾT THEO DỊCH VỤ',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        serviceRevenueDetails.length > 0 ? {
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: 'Tên dịch vụ', style: 'tableHeader', bold: true },
                { text: 'Số lượng', style: 'tableHeader', alignment: 'right' },
                { text: 'Đơn giá', style: 'tableHeader', alignment: 'right' },
                { text: 'Thành tiền', style: 'tableHeader', alignment: 'right' }
              ],
              ...detailTableBody
            ]
          },
          margin: [0, 0, 0, 20]
        } : {
          text: 'Không có dữ liệu',
          style: 'normalText',
          margin: [0, 0, 0, 20]
        }
      ],
      styles: {
        header: { fontSize: 20, bold: true },
        subheader: { fontSize: 14, bold: true },
        sectionTitle: { fontSize: 14, bold: true, color: '#1f2937' },
        normalText: { fontSize: 11 },
        tableHeader: { fontSize: 10, fillColor: '#f3f4f6' }
      },
      defaultStyle: { font: 'Roboto' },
      pageSize: 'A4',
      pageMargins: [40, 60, 40, 60],
      footer: function(currentPage: number, pageCount: number) {
        return {
          text: `Trang ${currentPage}/${pageCount}`,
          alignment: 'center',
          fontSize: 10,
          italics: true,
          margin: [0, 10, 0, 0]
        }
      }
    }
  }

  // Generate detailed occupancy rate report
  const generateOccupancyRateDetailReport = (periodLabel: string, currentDate: string, currentTime: string) => {
    const detailTableBody = occupancyRateDetails.map((detail) => [
      detail.spaceType,
      { text: String(detail.totalSpaces), alignment: 'right' },
      { text: String(detail.bookedSpaces), alignment: 'right' },
      { text: `${detail.occupancy}%`, alignment: 'right' }
    ])

    return {
      content: [
        // Company and National Header
        generateReportHeader(),
        // Report Title Header
        {
          text: 'BÁO CÁO CHI TIẾT TỶ LỆ LẤP ĐẦY',
          style: 'header',
          alignment: 'center',
          margin: [0, 0, 0, 10]
        },
        {
          text: `Kỳ báo cáo: ${periodLabel}`,
          style: 'subheader',
          alignment: 'center',
          margin: [0, 0, 0, 5]
        },
        {
          text: `Ngày xuất: ${currentDate} ${currentTime}`,
          style: 'normalText',
          alignment: 'center',
          margin: [0, 0, 0, 20]
        },
        {
          text: 'TỔNG QUAN',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        {
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: 'Chỉ số', style: 'tableHeader', bold: true },
                { text: 'Giá trị hiện tại', style: 'tableHeader', alignment: 'right' },
                { text: 'Kỳ trước', style: 'tableHeader', alignment: 'right' },
                { text: 'Thay đổi (%)', style: 'tableHeader', alignment: 'right' }
              ],
              [
                'Tỷ lệ lấp đầy',
                { text: `${occupancyRate.current}%`, alignment: 'right' },
                { text: `${occupancyRate.previous}%`, alignment: 'right' },
                {
                  text: `${occupancyRate.change >= 0 ? '+' : ''}${occupancyRate.change}%`,
                  alignment: 'right',
                  color: occupancyRate.change >= 0 ? '#10b981' : '#ef4444'
                }
              ]
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: 'CHI TIẾT THEO LOẠI KHÔNG GIAN',
          style: 'sectionTitle',
          margin: [0, 0, 0, 10]
        },
        occupancyRateDetails.length > 0 ? {
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              [
                { text: 'Loại không gian', style: 'tableHeader', bold: true },
                { text: 'Tổng số không gian', style: 'tableHeader', alignment: 'right' },
                { text: 'Số không gian đã đặt', style: 'tableHeader', alignment: 'right' },
                { text: 'Tỷ lệ lấp đầy', style: 'tableHeader', alignment: 'right' }
              ],
              ...detailTableBody
            ]
          },
          margin: [0, 0, 0, 20]
        } : {
          text: 'Không có dữ liệu',
          style: 'normalText',
          margin: [0, 0, 0, 20]
        }
      ],
      styles: {
        header: { fontSize: 20, bold: true },
        subheader: { fontSize: 14, bold: true },
        sectionTitle: { fontSize: 14, bold: true, color: '#1f2937' },
        normalText: { fontSize: 11 },
        tableHeader: { fontSize: 10, fillColor: '#f3f4f6' }
      },
      defaultStyle: { font: 'Roboto' },
      pageSize: 'A4',
      pageMargins: [40, 60, 40, 60],
      footer: function(currentPage: number, pageCount: number) {
        return {
          text: `Trang ${currentPage}/${pageCount}`,
          alignment: 'center',
          fontSize: 10,
          italics: true,
          margin: [0, 10, 0, 0]
        }
      }
    }
  }

  if (loading) {
    return (
      <div className="reports">
        <div className="page-header">
          <h1 className="page-title">Báo cáo</h1>
        </div>
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <p>Đang tải dữ liệu...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="reports">
      <div className="page-header">
        <h1 className="page-title">Báo cáo</h1>
        <div className="header-actions">
          <select
            className="period-select"
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value as any)}
            style={{ marginRight: '10px' }}
          >
            <option value="week">Theo tuần</option>
            <option value="month">Theo tháng</option>
            <option value="year">Theo năm</option>
          </select>
          <select
            className="period-select"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as any)}
            style={{ marginRight: '10px' }}
          >
            <option value="summary">Báo cáo tổng hợp</option>
            <option value="totalRevenue">Báo cáo tổng doanh thu</option>
            <option value="bookingRevenue">Báo cáo doanh thu đặt chỗ</option>
            <option value="serviceRevenue">Báo cáo doanh thu dịch vụ</option>
            <option value="occupancyRate">Báo cáo tỷ lệ lấp đầy</option>
          </select>
          <button className="btn-primary" onClick={handleExportPDF}>
            <FileText /> Xuất PDF
          </button>
        </div>
      </div>

      {/* Report Cards */}
      <div className="financial-summary">
        {/* Báo cáo tổng doanh thu */}
        <div className="summary-card">
          <div className="card-header">
            <DollarSign className="card-icon" style={{ color: '#10b981' }} />
            <h3>Tổng doanh thu</h3>
          </div>
          <div className="card-body">
            <p className="card-value">{formatCurrency(totalRevenue.current)}</p>
            <div className={`card-change ${totalRevenue.change >= 0 ? 'positive' : 'negative'}`}>
              {totalRevenue.change >= 0 ? <TrendingUp /> : <TrendingDown />}
              <span>
                {totalRevenue.change >= 0 ? '+' : ''}{totalRevenue.change}% so với kỳ trước
              </span>
            </div>
            <p className="card-previous">
              Kỳ trước: {formatCurrency(totalRevenue.previous)}
            </p>
          </div>
        </div>

        {/* Báo cáo doanh thu đặt chỗ */}
        <div className="summary-card">
          <div className="card-header">
            <DollarSign className="card-icon" style={{ color: '#3b82f6' }} />
            <h3>Doanh thu đặt chỗ</h3>
          </div>
          <div className="card-body">
            <p className="card-value">{formatCurrency(bookingRevenue.current)}</p>
            <div className={`card-change ${bookingRevenue.change >= 0 ? 'positive' : 'negative'}`}>
              {bookingRevenue.change >= 0 ? <TrendingUp /> : <TrendingDown />}
              <span>
                {bookingRevenue.change >= 0 ? '+' : ''}{bookingRevenue.change}% so với kỳ trước
              </span>
            </div>
            <p className="card-previous">
              Kỳ trước: {formatCurrency(bookingRevenue.previous)}
            </p>
          </div>
        </div>

        {/* Báo cáo tổng doanh thu dịch vụ */}
        <div className="summary-card">
          <div className="card-header">
            <DollarSign className="card-icon" style={{ color: '#8b5cf6' }} />
            <h3>Doanh thu dịch vụ</h3>
          </div>
          <div className="card-body">
            <p className="card-value">{formatCurrency(serviceRevenue.current)}</p>
            <div className={`card-change ${serviceRevenue.change >= 0 ? 'positive' : 'negative'}`}>
              {serviceRevenue.change >= 0 ? <TrendingUp /> : <TrendingDown />}
              <span>
                {serviceRevenue.change >= 0 ? '+' : ''}{serviceRevenue.change}% so với kỳ trước
              </span>
            </div>
            <p className="card-previous">
              Kỳ trước: {formatCurrency(serviceRevenue.previous)}
            </p>
        </div>
      </div>

        {/* Báo cáo tỷ lệ lấp đầy */}
        <div className="summary-card">
          <div className="card-header">
            <TrendingUp className="card-icon" style={{ color: '#f59e0b' }} />
            <h3>Tỷ lệ lấp đầy</h3>
        </div>
          <div className="card-body">
            <p className="card-value">{occupancyRate.current}%</p>
            <div className={`card-change ${occupancyRate.change >= 0 ? 'positive' : 'negative'}`}>
              {occupancyRate.change >= 0 ? <TrendingUp /> : <TrendingDown />}
              <span>
                {occupancyRate.change >= 0 ? '+' : ''}{occupancyRate.change}% so với kỳ trước
              </span>
            </div>
            <p className="card-previous">
              Kỳ trước: {occupancyRate.previous}%
          </p>
        </div>
        </div>
      </div>


    </div>
  )
}

export default Reports

