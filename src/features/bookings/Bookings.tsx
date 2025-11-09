import { useEffect, useState, useRef, useCallback } from 'react'
import { Calendar, Clock, User, Search, X, ChevronDown, ChevronUp, Phone, Plus, Minus, FileText } from 'lucide-react'
import './Bookings.css'
import { supabase } from '../../config/supabaseClient'
import Toast from '../../shared/components/Toast'
import AddCustomerModal from '../categories/components/customers/AddCustomerModal'
import pdfMake from 'pdfmake/build/pdfmake'
import * as pdfFonts from 'pdfmake/build/vfs_fonts'

// Initialize pdfMake with fonts
if (pdfFonts && (pdfFonts as any).pdfMake && (pdfFonts as any).pdfMake.vfs) {
  pdfMake.vfs = (pdfFonts as any).pdfMake.vfs
}

interface Booking {
  id: string
  customerName: string
  customerPhone: string
  date: string
  time: string
  duration: string
  status: 'confirmed' | 'pending' | 'cancelled' | 'completed'
  statusLabel: string
  amount: number
  checkin: string
  checkout: string
  customerSourceName?: string
  actualCheckinTime?: string
  customerId?: string
}

interface SpaceDetail {
  stt: number
  spaceId: string
  spaceTypeName: string
  unitPrice: number
  price: number
}

interface ServiceDetail {
  stt: number
  serviceName: string
  unit: string
  quantity: number
  unitPrice: number
  totalPrice: number
}

const Bookings = () => {
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [dateFrom, setDateFrom] = useState<string>('')
  const [dateTo, setDateTo] = useState<string>('')
  const [rows, setRows] = useState<Booking[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [spaceListExpanded, setSpaceListExpanded] = useState(true)
  const [serviceListExpanded, setServiceListExpanded] = useState(true)
  const [spaceDetails, setSpaceDetails] = useState<SpaceDetail[]>([])
  const [loadingSpaces, setLoadingSpaces] = useState(false)
  const [serviceDetails, setServiceDetails] = useState<ServiceDetail[]>([])
  const [loadingServices, setLoadingServices] = useState(false)
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false)
  const [confirmModalOpen, setConfirmModalOpen] = useState(false)
  const [confirmModalType, setConfirmModalType] = useState<'checkin' | 'noshow' | 'cancelled' | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [actualCheckinTimes, setActualCheckinTimes] = useState<Record<string, string>>({})
  const [actualCheckoutTimes, setActualCheckoutTimes] = useState<Record<string, string>>({})
  const [currentTime, setCurrentTime] = useState(new Date())
  const [addServiceModalOpen, setAddServiceModalOpen] = useState(false)
  const [availableServices, setAvailableServices] = useState<any[]>([])
  const [selectedServiceQuantities, setSelectedServiceQuantities] = useState<Record<string, number>>({})
  const [serviceQuantityErrors, setServiceQuantityErrors] = useState<Record<string, string>>({})
  const [loadingServicesForModal, setLoadingServicesForModal] = useState(false)
  const [addingServices, setAddingServices] = useState(false)
  const [showToast, setShowToast] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('')
  const [processingCheckout, setProcessingCheckout] = useState(false)
  const [checkoutDropdownOpen, setCheckoutDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const checkoutDropdownRef = useRef<HTMLDivElement>(null)
  const [customerDiscount, setCustomerDiscount] = useState<number | null>(null)
  const [checkoutDiscount, setCheckoutDiscount] = useState<number | null>(null)
  
  // State cho popup "Thêm mới đặt chỗ"
  const [createBookingModalOpen, setCreateBookingModalOpen] = useState(false)
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('')
  const [customerSearchTerm, setCustomerSearchTerm] = useState('')
  const [customers, setCustomers] = useState<any[]>([])
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false)
  const [loadingCustomers, setLoadingCustomers] = useState(false)
  const [customerSources, setCustomerSources] = useState<any[]>([])
  const [selectedCustomerSourceId, setSelectedCustomerSourceId] = useState<string>('')
  const [checkinDateTime, setCheckinDateTime] = useState('')
  const [checkoutDateTime, setCheckoutDateTime] = useState('')
  const [tempCheckinDateTime, setTempCheckinDateTime] = useState('')
  const [tempCheckoutDateTime, setTempCheckoutDateTime] = useState('')
  const [checkinPickerOpen, setCheckinPickerOpen] = useState(false)
  const [checkoutPickerOpen, setCheckoutPickerOpen] = useState(false)
  const [selectedSpaces, setSelectedSpaces] = useState<Array<{spaceId: string, spaceTypeId: string, spaceTypeName: string, unitPrice: number}>>([])
  const [selectedServices, setSelectedServices] = useState<Array<{serviceId: string, serviceName: string, unit: string, quantity: number, unitPrice: number}>>([])
  const [spaceTypeModalOpen, setSpaceTypeModalOpen] = useState(false)
  const [spaceTypes, setSpaceTypes] = useState<any[]>([])
  const [spaceTypeAvailability, setSpaceTypeAvailability] = useState<Record<string, number>>({}) // Số lượng còn trống của mỗi loại không gian
  const [spaceModalOpen, setSpaceModalOpen] = useState(false)
  const [selectedSpaceTypeId, setSelectedSpaceTypeId] = useState<string>('')
  const [availableSpaces, setAvailableSpaces] = useState<any[]>([])
  const [createServiceModalOpen, setCreateServiceModalOpen] = useState(false)
  const [availableServicesForCreate, setAvailableServicesForCreate] = useState<any[]>([])
  const [serviceQuantities, setServiceQuantities] = useState<Record<string, number>>({})
  const [serviceQuantityErrorsForCreate, setServiceQuantityErrorsForCreate] = useState<Record<string, string>>({})
  const [creatingBooking, setCreatingBooking] = useState(false)
  const customerDropdownRef = useRef<HTMLDivElement>(null)
  const [addCustomerModalOpen, setAddCustomerModalOpen] = useState(false)

  // Memoize onClose để tránh Toast useEffect chạy lại liên tục
  const handleToastClose = useCallback(() => {
    setShowToast(false)
  }, [])

  const formatDate = (iso: string) => {
    if (!iso) return ''
    const date = new Date(iso)
    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const year = date.getFullYear()
    return `${day}-${month}-${year}`
  }
  const formatTime = (iso: string) => {
    if (!iso) return ''
    // Format theo timezone UTC+7 (Việt Nam) để đảm bảo hiển thị đúng giờ như trong database
    const date = new Date(iso)
    // Sử dụng toLocaleString với timezone cụ thể
    return date.toLocaleString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  }
  const diffHours = (start: string, end: string) => {
    const s = new Date(start).getTime(); const e = new Date(end).getTime()
    if (!s || !e || e <= s) return '0p'
    const totalMinutes = Math.round((e - s) / 60000) // Chuyển đổi từ milliseconds sang phút
    const h = Math.floor(totalMinutes / 60)
    const m = totalMinutes % 60
    // Format: 1h24p, 2h35p, hoặc chỉ 30p nếu < 1 giờ
    if (h > 0 && m > 0) return `${h}h${m}p`
    if (h > 0) return `${h}h`
    if (m > 0) return `${m}p`
    return '0p'
  }
  const getHours = (start: string, end: string): number => {
    const s = new Date(start).getTime()
    const e = new Date(end).getTime()
    if (!s || !e || e <= s) return 0
    return (e - s) / 36e5
  }
  // Format giá tiền làm tròn về hàng nghìn (3 chữ số cuối về 0)
  const formatCurrency = (amount: number): string => {
    const roundedToThousand = Math.round(amount / 1000) * 1000
    return roundedToThousand.toLocaleString('vi-VN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    })
  }

  useEffect(() => {
    const fetch = async () => {
      setLoading(true); setError(null)
      const bookingTable = 'đặt chỗ'
      const bookingDetailTable = 'chi tiết đặt chỗ'
      const customerTable = 'Khách hàng'
      const invoiceTable = 'hóa đơn'
      const spaceTable = 'không gian'
      const spaceTypeTable = 'loại không gian'
      const bookingServiceDetailTable = 'chi tiết booking dịch vụ'
      const serviceTable = 'dịch vụ'
      const customerSourceTable = 'nguồn khách'

      const { data: customersRes } = await supabase.from(customerTable).select('customer_id, customer_name, customer_phone')

      const customerMap: Record<string, string> = {}
      const customerPhoneMap: Record<string, string> = {}
      ;(customersRes || []).forEach((r: any) => { 
        customerMap[String(r.customer_id)] = r.customer_name
        customerPhoneMap[String(r.customer_id)] = r.customer_phone || ''
      })

      // Fetch bảng nguồn khách để map customer_source_id -> customer_source_name
      const { data: customerSources } = await supabase.from(customerSourceTable).select('customer_source_id, customer_source_name')
      const customerSourceMap: Record<string, string> = {}
      ;(customerSources || []).forEach((cs: any) => {
        customerSourceMap[String(cs.customer_source_id)] = cs.customer_source_name || ''
      })

      // Lấy giá loại không gian
      const { data: spaceTypes } = await supabase.from(spaceTypeTable).select('space_type_id, unit_price_hourly')
      const spaceTypePriceMap: Record<string, number> = {}
      ;(spaceTypes || []).forEach((st: any) => { spaceTypePriceMap[String(st.space_type_id)] = Number(st.unit_price_hourly || 0) })

      // Lấy giá dịch vụ
      const { data: services } = await supabase.from(serviceTable).select('service_id, unit_price')
      const servicePriceMap: Record<string, number> = {}
      ;(services || []).forEach((s: any) => { servicePriceMap[String(s.service_id)] = Number(s.unit_price || 0) })

      const { data: bookingsData, error: bookingErr } = await supabase
        .from(bookingTable)
        .select('booking_id, checkin, checkout, customer_id, booking_status, customer_source_id')
        .order('booking_id', { ascending: false })
      
      if (bookingErr) {
        console.error('Error fetching bookings:', bookingErr)
        setError(`Không thể tải danh sách đặt chỗ: ${bookingErr.message || 'Lỗi không xác định'}`)
        setRows([])
        setLoading(false)
        return
      }
      
      if (!Array.isArray(bookingsData)) {
        console.error('Bookings data is not an array:', bookingsData)
        setError('Không thể tải danh sách đặt chỗ: Dữ liệu không hợp lệ')
        setRows([])
        setLoading(false)
        return
      }

      // Fetch tất cả chi tiết đặt chỗ (bảng này có booking_id và space_id trực tiếp)
      const { data: allBookingDetails } = await supabase.from(bookingDetailTable).select('booking_id, space_id')
      const detailsByBooking: Record<string, any[]> = {}
      ;(allBookingDetails || []).forEach((d: any) => {
        const bid = String(d.booking_id)
        if (!detailsByBooking[bid]) detailsByBooking[bid] = []
        detailsByBooking[bid].push(d)
      })

      // Fetch không gian để lấy space_type_id từ space_id
      const { data: spaces } = await supabase.from(spaceTable).select('space_id, space_type_id')
      const spaceTypeBySpaceId: Record<string, string> = {}
      ;(spaces || []).forEach((s: any) => {
        spaceTypeBySpaceId[String(s.space_id)] = String(s.space_type_id)
      })

      // Fetch booking dịch vụ và chi tiết
      const { data: invoices } = await supabase.from(invoiceTable).select('booking_id, booking_service_id')
      const serviceIdByBooking: Record<string, string> = {}
      ;(invoices || []).forEach((inv: any) => {
        if (inv.booking_service_id) serviceIdByBooking[String(inv.booking_id)] = String(inv.booking_service_id)
      })

      const { data: serviceDetails } = await supabase.from(bookingServiceDetailTable).select('booking_service_id, service_id, service_quantity')
      const serviceDetailsByServiceId: Record<string, any[]> = {}
      ;(serviceDetails || []).forEach((sd: any) => {
        const sid = String(sd.booking_service_id)
        if (!serviceDetailsByServiceId[sid]) serviceDetailsByServiceId[sid] = []
        serviceDetailsByServiceId[sid].push(sd)
      })

      const mapped: Booking[] = bookingsData.map((b: any) => {
        const id = String(b.booking_id)
        const checkin = b.checkin
        const checkout = b.checkout
        // Lấy booking_status từ trường tương ứng (có thể là booking_status, bookingStatus, hoặc không có)
        const bookingStatus = String(
          b.booking_status || 
          b.bookingStatus || 
          b.status || 
          'Chưa check-in'
        )
        const label = bookingStatus
        let status: Booking['status'] = 'pending'
        const lower = label.toLowerCase()
        if (lower.includes('xác nhận') || lower.includes('confirm') || lower.includes('đang sử dụng') || lower.includes('dang su dung')) status = 'confirmed'
        else if (lower.includes('hoàn thành') || lower.includes('complete') || lower.includes('đã check-out') || lower.includes('da check-out')) status = 'completed'
        else if (lower.includes('hủy') || lower.includes('huy') || lower.includes('no show')) status = 'cancelled'
        else status = 'pending'

        // Tính số giờ (dùng getHours để có số thập phân chính xác, giống như trong popup)
        const durationStr = diffHours(checkin, checkout)
        
        // Nếu đã check-out, tính dựa trên thời gian thực tế; ngược lại dựa trên thời gian dự kiến
        let numHours = 0
        const isCheckedOut = label.toLowerCase().includes('đã check-out') || label.toLowerCase().includes('da check-out')
        const actualCheckin = actualCheckinTimes[id]
        const actualCheckout = actualCheckoutTimes[id]
        
        if (isCheckedOut && actualCheckin && actualCheckout) {
          // Đã check-out: tính từ check-in thực tế đến check-out thực tế
          numHours = getHours(actualCheckin, actualCheckout)
        } else {
          // Chưa check-out: tính từ thời gian dự kiến
          numHours = getHours(checkin, checkout)
        }

        // Tính tổng tiền đơn đặt chỗ: tính giá cho từng không gian và cộng lại (giống logic trong popup)
        // Mỗi chi tiết đặt chỗ có 1 space_id trực tiếp
        let bookingTotal = 0
        const details = detailsByBooking[id] || []
        details.forEach((detail: any) => {
          // Lấy space_id từ chi tiết đặt chỗ
          const spaceId = String(detail.space_id)
          // Lấy space_type_id từ bảng không gian
          const spaceTypeId = spaceTypeBySpaceId[spaceId]
          if (spaceTypeId) {
            const pricePerHour = spaceTypePriceMap[spaceTypeId] || 0
            // Làm tròn giá về số nguyên cho từng không gian (giống logic trong popup)
            const spacePrice = Math.round(pricePerHour * numHours)
            bookingTotal += spacePrice
          }
        })

        // Tính tổng tiền booking dịch vụ
        let serviceTotal = 0
        const serviceId = serviceIdByBooking[id]
        if (serviceId) {
          const svcDetails = serviceDetailsByServiceId[serviceId] || []
          svcDetails.forEach((sd: any) => {
            const servicePrice = servicePriceMap[String(sd.service_id)] || 0
            const quantity = Number(sd.service_quantity || 0)
            serviceTotal += servicePrice * quantity
          })
        }

        const totalAmount = bookingTotal + serviceTotal

        // Lấy customer_source_name từ customer_source_id
        const customerSourceId = b.customer_source_id ? String(b.customer_source_id) : null
        const customerSourceName = customerSourceId ? customerSourceMap[customerSourceId] || '' : ''

        return {
          id,
          customerName: customerMap[String(b.customer_id)] || '',
          customerPhone: customerPhoneMap[String(b.customer_id)] || '',
          date: formatDate(checkin),
          time: formatTime(checkin),
          duration: durationStr,
          status,
          statusLabel: label || 'Chưa check-in',
          amount: totalAmount,
          checkin,
          checkout,
          customerSourceName: customerSourceName || undefined,
        }
      })

      setRows(mapped)
      setLoading(false)
    }
    fetch()
  }, [])

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setStatusDropdownOpen(false)
      }
      if (checkoutDropdownRef.current && !checkoutDropdownRef.current.contains(event.target as Node)) {
        setCheckoutDropdownOpen(false)
      }
      if (customerDropdownRef.current && !customerDropdownRef.current.contains(event.target as Node)) {
        setCustomerDropdownOpen(false)
      }
    }
    if (statusDropdownOpen || checkoutDropdownOpen || customerDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [statusDropdownOpen, checkoutDropdownOpen, customerDropdownOpen])

  // Hàm kiểm tra xem trạng thái có phải "chưa check-in" không
  const isNotCheckedIn = (statusLabel: string): boolean => {
    const lower = statusLabel.toLowerCase()
    return lower.includes('chưa check-in') || lower.includes('chua check-in') || lower.includes('chưa checkin') || lower.includes('chua checkin')
  }

  // Hàm cập nhật trạng thái booking
  const updateBookingStatus = async (bookingId: string, newStatus: string, isCheckin: boolean = false) => {
    setUpdatingStatus(true)
    try {
      const updateData: any = { booking_status: newStatus }
      
      // Nếu là check-in, lưu thời gian check-in vào localStorage
      if (isCheckin) {
        const checkinTime = new Date().toISOString()
        const storedTimes = JSON.parse(localStorage.getItem('booking_checkin_times') || '{}')
        storedTimes[bookingId] = checkinTime
        localStorage.setItem('booking_checkin_times', JSON.stringify(storedTimes))
        setActualCheckinTimes(storedTimes)

        // Trừ tồn kho cho các dịch vụ trong hóa đơn
        try {
          // 1. Lấy booking_service_id từ hóa đơn
          const { data: invoice, error: invoiceError } = await supabase
            .from('hóa đơn')
            .select('booking_service_id')
            .eq('booking_id', bookingId)
            .single()

          if (invoiceError && invoiceError.code !== 'PGRST116') { // PGRST116 = no rows returned
            console.error('Error fetching invoice:', invoiceError)
            throw new Error('Không thể lấy thông tin hóa đơn')
          }

          if (invoice && invoice.booking_service_id) {
            // 2. Lấy danh sách dịch vụ từ chi tiết booking dịch vụ
            const { data: serviceDetails, error: serviceDetailsError } = await supabase
              .from('chi tiết booking dịch vụ')
              .select('service_id, service_quantity')
              .eq('booking_service_id', invoice.booking_service_id)

            if (serviceDetailsError) {
              console.error('Error fetching service details:', serviceDetailsError)
              throw new Error('Không thể lấy thông tin dịch vụ')
            }

            if (serviceDetails && serviceDetails.length > 0) {
              // 3. Với mỗi dịch vụ, kiểm tra và trừ tồn kho
              for (const serviceDetail of serviceDetails) {
                const serviceId = serviceDetail.service_id
                const quantity = Number(serviceDetail.service_quantity) || 0

                if (quantity <= 0) continue

                // Lấy thông tin dịch vụ hiện tại để kiểm tra tồn kho
                const { data: service, error: serviceError } = await supabase
                  .from('dịch vụ')
                  .select('service_id, service_name, inventory')
                  .eq('service_id', serviceId)
                  .single()

                if (serviceError) {
                  console.error(`Error fetching service ${serviceId}:`, serviceError)
                  continue
                }

                // Kiểm tra nếu dịch vụ có quản lý tồn kho
                if (service.inventory != null) {
                  const currentInventory = Number(service.inventory) || 0
                  
                  // Kiểm tra tồn kho có đủ không
                  if (currentInventory < quantity) {
                    throw new Error(
                      `Không đủ tồn kho cho dịch vụ "${service.service_name}". ` +
                      `Tồn kho hiện tại: ${currentInventory}, Cần: ${quantity}`
                    )
                  }

                  // Trừ tồn kho
                  const newInventory = currentInventory - quantity
                  const { error: updateInventoryError } = await supabase
                    .from('dịch vụ')
                    .update({ inventory: newInventory })
                    .eq('service_id', serviceId)

                  if (updateInventoryError) {
                    console.error(`Error updating inventory for service ${serviceId}:`, updateInventoryError)
                    throw new Error(`Không thể cập nhật tồn kho cho dịch vụ "${service.service_name}"`)
                  }
                }
              }
            }
          }
        } catch (inventoryError: any) {
          console.error('Error processing inventory:', inventoryError)
          alert(inventoryError.message || 'Có lỗi xảy ra khi xử lý tồn kho. Vui lòng thử lại.')
          setUpdatingStatus(false)
          return
        }
      }

      const { error } = await supabase
        .from('đặt chỗ')
        .update(updateData)
        .eq('booking_id', bookingId)

      if (error) {
        console.error('Error updating booking status:', error)
        alert('Có lỗi xảy ra khi cập nhật trạng thái. Vui lòng thử lại.')
        setUpdatingStatus(false)
        return
      }

      // Cập nhật selectedBooking nếu đang mở popup
      if (selectedBooking && selectedBooking.id === bookingId) {
        const updatedBooking = {
          ...selectedBooking,
          statusLabel: newStatus,
          actualCheckinTime: isCheckin ? new Date().toISOString() : selectedBooking.actualCheckinTime
        }
        
        // Cập nhật status type
        const lower = newStatus.toLowerCase()
        if (lower.includes('xác nhận') || lower.includes('đang sử dụng') || lower.includes('dang su dung')) updatedBooking.status = 'confirmed'
        else if (lower.includes('hoàn thành') || lower.includes('đã check-out') || lower.includes('da check-out')) updatedBooking.status = 'completed'
        else if (lower.includes('hủy') || lower.includes('no show')) updatedBooking.status = 'cancelled'
        else updatedBooking.status = 'pending'
        
        setSelectedBooking(updatedBooking)
      }

      // Cập nhật rows
      setRows(prevRows => prevRows.map(booking => {
        if (booking.id === bookingId) {
          const lower = newStatus.toLowerCase()
          let newStatusType: Booking['status'] = 'pending'
          if (lower.includes('xác nhận') || lower.includes('đang sử dụng') || lower.includes('dang su dung')) newStatusType = 'confirmed'
          else if (lower.includes('hoàn thành') || lower.includes('đã check-out') || lower.includes('da check-out')) newStatusType = 'completed'
          else if (lower.includes('hủy') || lower.includes('no show')) newStatusType = 'cancelled'
          
          return {
            ...booking,
            statusLabel: newStatus,
            status: newStatusType,
            actualCheckinTime: isCheckin ? new Date().toISOString() : booking.actualCheckinTime
          }
        }
        return booking
      }))

      setConfirmModalOpen(false)
      setStatusDropdownOpen(false)
      
      // Chỉ đóng popup khi không phải check-in (để xem timer)
      if (!isCheckin) {
        setIsDetailOpen(false)
      }
      
      // Hiển thị toast thay vì alert khi cập nhật trạng thái thành công
      if (isCheckin) {
        setToastMessage('Check-in thành công!')
      } else {
        setToastMessage('Cập nhật trạng thái thành công!')
      }
      setShowToast(true)
    } catch (error) {
      console.error('Error:', error)
      alert('Có lỗi xảy ra. Vui lòng thử lại.')
    } finally {
      setUpdatingStatus(false)
    }
  }

  // Load check-in and check-out times from localStorage
  useEffect(() => {
    const storedCheckin = localStorage.getItem('booking_checkin_times')
    if (storedCheckin) {
      setActualCheckinTimes(JSON.parse(storedCheckin))
    }
    const storedCheckout = localStorage.getItem('booking_checkout_times')
    if (storedCheckout) {
      setActualCheckoutTimes(JSON.parse(storedCheckout))
    }
  }, [])

  // Update current time every second for timer
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  // Hàm tính thời gian đã trôi qua từ lúc check-in
  const getElapsedTime = (checkinTime: string | undefined, bookingId?: string): string => {
    if (!checkinTime) return '0h 0p 0s'
    
    const checkin = new Date(checkinTime)
    // Nếu đã check-out, tính từ check-in đến check-out; ngược lại tính từ check-in đến hiện tại
    const checkoutTime = bookingId && actualCheckoutTimes[bookingId] ? new Date(actualCheckoutTimes[bookingId]) : currentTime
    const diff = Math.max(0, checkoutTime.getTime() - checkin.getTime())
    
    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    const seconds = Math.floor((diff % (1000 * 60)) / 1000)
    
    return `${hours}h ${minutes}p ${seconds}s`
  }

  // Hàm kiểm tra trạng thái có phải "Đang sử dụng" không
  const isInUse = (statusLabel: string): boolean => {
    const lower = statusLabel.toLowerCase()
    return lower.includes('đang sử dụng') || lower.includes('dang su dung')
  }

  const isCheckedOut = (statusLabel: string): boolean => {
    const lower = statusLabel.toLowerCase()
    return lower.includes('đã check-out') || lower.includes('da check-out') || lower.includes('hoàn thành')
  }

  // Hàm xử lý thêm khách hàng mới
  const handleAddCustomer = async (data: { id: string; name: string; phone: string; email: string; customerTypeName: string }) => {
    try {
      // Resolve customer_type_id từ customerTypeName - thử nhiều tên bảng
      const typeCandidates = ['Nhóm khách hàng', 'nhóm khách hàng', 'customer_types', 'customer_type']
      let typeId: number | null = null
      let typeError: any = null

      for (const tableName of typeCandidates) {
        const { data: type, error: error } = await supabase
          .from(tableName)
          .select('customer_type_id')
          .eq('customer_type_name', data.customerTypeName)
          .maybeSingle()
        
        if (!error && type?.customer_type_id) {
          typeId = type.customer_type_id
          break
        }
        if (error) {
          typeError = error
        }
      }
      
      if (!typeId) {
        console.error('Error finding customer type:', typeError)
        console.error('Customer type name:', data.customerTypeName)
        alert('Không tìm thấy nhóm khách hàng đã chọn. Vui lòng thử lại.')
        return
      }

      // Insert khách hàng mới
      const insertData: any = {
        customer_id: data.id ? Number(data.id) : undefined,
        customer_name: data.name,
        customer_phone: data.phone,
        customer_email: data.email || null,
        customer_type_id: typeId
      }

      const { data: newCustomer, error: insertError } = await supabase
        .from('Khách hàng')
        .insert([insertData])
        .select('customer_id, customer_name, customer_phone')
        .single()

      if (insertError) {
        alert(`Không thể thêm khách hàng: ${insertError.message}`)
        return
      }

      // Cập nhật danh sách và chọn khách hàng vừa thêm
      const newCustomerList = [...customers, newCustomer]
      setCustomers(newCustomerList)
      setSelectedCustomerId(String(newCustomer.customer_id))
      setCustomerSearchTerm(newCustomer.customer_name)
      setAddCustomerModalOpen(false)
      setCustomerDropdownOpen(false)
      setToastMessage('Thêm khách hàng thành công!')
      setShowToast(true)
      
    } catch (error) {
      console.error('Error adding customer:', error)
      alert(`Có lỗi xảy ra: ${error instanceof Error ? error.message : 'Lỗi không xác định'}`)
    }
  }

  // Hàm mở popup tạo booking và load dữ liệu ban đầu
  const handleOpenCreateBookingModal = async () => {
    setCreateBookingModalOpen(true)
    setSelectedCustomerId('')
    setCustomerSearchTerm('')
    setSelectedCustomerSourceId('')
    setCheckinDateTime('')
    setCheckoutDateTime('')
    setSelectedSpaces([])
    setSelectedServices([])
    setServiceQuantities({})
    
    // Load danh sách khách hàng
    setLoadingCustomers(true)
    try {
      const { data, error } = await supabase
        .from('Khách hàng')
        .select('customer_id, customer_name, customer_phone')
        .order('customer_name', { ascending: true })
      
      if (error) throw error
      setCustomers(data || [])
    } catch (error) {
      console.error('Error loading customers:', error)
    } finally {
      setLoadingCustomers(false)
    }
    
    // Load danh sách nguồn khách
    try {
      const { data, error } = await supabase
        .from('nguồn khách')
        .select('customer_source_id, customer_source_name')
        .order('customer_source_name', { ascending: true })
      
      if (error) throw error
      setCustomerSources(data || [])
    } catch (error) {
      console.error('Error loading customer sources:', error)
    }
  }

  // Hàm tính số lượng không gian còn trống cho mỗi loại không gian (tối ưu: gom truy vấn, chạy song song)
  const calculateSpaceAvailability = async (checkin: string, checkout: string): Promise<Record<string, number>> => {
    if (!checkin || !checkout) return {}

    try {
      // 1) Chạy 3 truy vấn lớn song song: loại không gian, toàn bộ không gian, booking overlap
      const [spaceTypesRes, spacesRes, bookingsRes] = await Promise.all([
        supabase.from('loại không gian').select('space_type_id'),
        supabase.from('không gian').select('space_id, space_type_id'),
        supabase
          .from('đặt chỗ')
          .select('booking_id, booking_status, checkin, checkout')
          .lt('checkin', checkout)
          .gt('checkout', checkin)
      ])

      const allSpaceTypes = Array.isArray(spaceTypesRes.data) ? spaceTypesRes.data : []
      const allSpaces = Array.isArray(spacesRes.data) ? spacesRes.data : []
      const overlappingBookings = Array.isArray(bookingsRes.data) ? bookingsRes.data : []

      // Map hỗ trợ tính nhanh
      const spacesByType: Record<string, string[]> = {}
      const typeIds = new Set<string>()
      allSpaceTypes.forEach((t: any) => typeIds.add(String(t.space_type_id)))
      allSpaces.forEach((s: any) => {
        const tid = String(s.space_type_id)
        if (!spacesByType[tid]) spacesByType[tid] = []
        spacesByType[tid].push(String(s.space_id))
      })

      // Nếu không có booking overlap => tất cả đều trống
      if (overlappingBookings.length === 0) {
        const availability: Record<string, number> = {}
        for (const tid of typeIds) availability[tid] = (spacesByType[tid] || []).length
        return availability
      }

      // 2) Lọc booking active (chiếm chỗ)
      const activeBookings = overlappingBookings.filter((b: any) => {
        const status = String(b.booking_status || '').toLowerCase()
        return !status.includes('đã hủy') &&
               !status.includes('da huy') &&
               !status.includes('hủy') &&
               !status.includes('huy') &&
               !status.includes('no show') &&
               !status.includes('đã check-out') &&
               !status.includes('da check-out')
      })

      if (activeBookings.length === 0) {
        const availability: Record<string, number> = {}
        for (const tid of typeIds) availability[tid] = (spacesByType[tid] || []).length
        return availability
      }

      // 3) Lấy booked spaces CHỈ 1 lần cho toàn bộ booking active
      const activeBookingIds = activeBookings.map((b: any) => b.booking_id)
      const { data: bookedDetails } = await supabase
        .from('chi tiết đặt chỗ')
        .select('space_id, booking_id')
        .in('booking_id', activeBookingIds)

      const bookedSpaceIds = new Set<string>(
        (bookedDetails || []).map((d: any) => String(d.space_id))
      )

      // 4) Tính còn trống theo loại
      const availability: Record<string, number> = {}
      for (const tid of typeIds) {
        const allIds = spacesByType[tid] || []
        let free = 0
        for (const sid of allIds) if (!bookedSpaceIds.has(sid)) free += 1
        availability[tid] = free
      }
      return availability
    } catch (err) {
      console.error('Error in calculateSpaceAvailability:', err)
      return {}
    }
  }

  // Hàm mở popup chọn loại không gian
  const handleOpenSpaceTypeModal = async () => {
    // Kiểm tra xem đã chọn thời gian check-in và check-out chưa
    if (!checkinDateTime || !checkoutDateTime) {
      alert('Vui lòng chọn thời gian check-in và check-out trước khi chọn loại không gian')
      return
    }

    setSpaceTypeModalOpen(true)
    try {
      const { data, error } = await supabase
        .from('loại không gian')
        .select('space_type_id, space_name, capacity, unit_price_hourly')
        .order('space_name', { ascending: true })
        
      if (error) throw error
      setSpaceTypes(data || [])

      // Tính số lượng không gian còn trống cho mỗi loại
      const availability = await calculateSpaceAvailability(checkinDateTime, checkoutDateTime)
      setSpaceTypeAvailability(availability)
    } catch (error) {
      console.error('Error loading space types:', error)
      alert('Không thể tải danh sách loại không gian')
    }
  }

  // Hàm mở popup chọn không gian cụ thể
  const handleOpenSpaceModal = async (spaceTypeId: string) => {
    if (!checkinDateTime || !checkoutDateTime) {
      alert('Vui lòng chọn thời gian check-in và check-out')
      return
    }

    setSelectedSpaceTypeId(spaceTypeId)
    setSpaceModalOpen(true)
    try {
      // 1. Lấy tất cả không gian thuộc loại này
      const { data: allSpaces, error: spacesError } = await supabase
        .from('không gian')
        .select('space_id, space_type_id, space_status_id')
        .eq('space_type_id', spaceTypeId)
      
      if (spacesError) throw spacesError
      if (!Array.isArray(allSpaces) || allSpaces.length === 0) {
        setAvailableSpaces([])
        return
      }

      // 2. Lấy các booking có thời gian overlap với check-in/check-out đã chọn
      const { data: overlappingBookings, error: bookingsError } = await supabase
        .from('đặt chỗ')
        .select('booking_id, booking_status, checkin, checkout')
        .lt('checkin', checkoutDateTime) // booking.checkin < new_checkout
        .gt('checkout', checkinDateTime) // booking.checkout > new_checkin

      if (bookingsError) {
        console.error('Error fetching overlapping bookings:', bookingsError)
        // Nếu lỗi, chỉ lấy các space có status available
        const availableSpacesData = allSpaces.filter((s: any) => Number(s.space_status_id) === 1)
        setAvailableSpaces(availableSpacesData)
        return
      }

      // Lọc các booking có trạng thái active
      const activeBookings = Array.isArray(overlappingBookings) ? overlappingBookings.filter((booking: any) => {
        const status = String(booking.booking_status || '').toLowerCase()
        return !status.includes('đã hủy') && 
               !status.includes('da huy') &&
               !status.includes('hủy') &&
               !status.includes('huy') &&
               !status.includes('no show') &&
               !status.includes('đã check-out') &&
               !status.includes('da check-out')
      }) : []

      if (activeBookings.length === 0) {
        // Không có booking overlap, lấy tất cả space có status available
        const availableSpacesData = allSpaces.filter((s: any) => Number(s.space_status_id) === 1)
        setAvailableSpaces(availableSpacesData)
        return
      }

      // 3. Lấy danh sách space_id đã được book
      const activeBookingIds = activeBookings.map((b: any) => b.booking_id)
      const { data: bookedSpaces, error: detailError } = await supabase
        .from('chi tiết đặt chỗ')
        .select('space_id')
        .in('booking_id', activeBookingIds)

      if (detailError || !Array.isArray(bookedSpaces)) {
        console.error('Error fetching booked spaces:', detailError)
        // Nếu lỗi, chỉ lấy các space có status available
        const availableSpacesData = allSpaces.filter((s: any) => Number(s.space_status_id) === 1)
        setAvailableSpaces(availableSpacesData)
        return
      }

      // 4. Lọc các không gian còn trống
      const bookedSpaceIds = new Set(
        bookedSpaces.map((bs: any) => String(bs.space_id))
      )
      
      const availableSpacesData = allSpaces.filter((space: any) => {
        const spaceId = String(space.space_id)
        // Chỉ lấy space có status available VÀ không bị book
        return Number(space.space_status_id) === 1 && !bookedSpaceIds.has(spaceId)
      })
      
      setAvailableSpaces(availableSpacesData)
    } catch (error) {
      console.error('Error loading spaces:', error)
      alert('Không thể tải danh sách không gian')
    }
  }

  // Hàm chọn không gian
  const handleSelectSpace = (spaceId: string, spaceTypeId: string, spaceTypeName: string, unitPrice: number) => {
    // Kiểm tra xem không gian đã được chọn chưa
    if (selectedSpaces.some(s => s.spaceId === spaceId)) {
      alert('Không gian này đã được chọn')
      return
    }
    
    setSelectedSpaces([...selectedSpaces, { spaceId, spaceTypeId, spaceTypeName, unitPrice }])
    setSpaceModalOpen(false)
  }

  // Hàm xóa không gian đã chọn
  const handleRemoveSpace = (spaceId: string) => {
    setSelectedSpaces(selectedSpaces.filter(s => s.spaceId !== spaceId))
  }

  // Hàm mở popup chọn dịch vụ
  const handleOpenCreateServiceModal = async () => {
    setCreateServiceModalOpen(true)
    setServiceQuantities({})
    setServiceQuantityErrorsForCreate({})
    try {
      const { data, error } = await supabase
        .from('dịch vụ')
        .select('service_id, service_name, unit, unit_price, inventory')
        .order('service_name', { ascending: true })
      
      if (error) throw error
      setAvailableServicesForCreate(data || [])
    } catch (error) {
      console.error('Error loading services:', error)
      alert('Không thể tải danh sách dịch vụ')
    }
  }

  // Hàm cập nhật số lượng dịch vụ
  const handleUpdateServiceQuantity = (serviceId: string, delta: number) => {
    setServiceQuantities(prev => {
      const current = prev[serviceId] || 0
      const newQuantity = Math.max(0, current + delta)
      
      // Check tồn kho
      const service = availableServicesForCreate.find(s => String(s.service_id) === serviceId)
      if (service && service.inventory != null) {
        const maxQuantity = Number(service.inventory)
        if (newQuantity > maxQuantity) {
          setServiceQuantityErrorsForCreate(prevErrors => ({
            ...prevErrors,
            [serviceId]: `Số lượng không được vượt quá tồn kho (${maxQuantity})`
          }))
          return prev
        } else {
          // Xóa lỗi nếu hợp lệ
          setServiceQuantityErrorsForCreate(prevErrors => {
            const updated = { ...prevErrors }
            delete updated[serviceId]
            return updated
          })
        }
      }
      
      if (newQuantity === 0) {
        const updated = { ...prev }
        delete updated[serviceId]
        // Xóa lỗi khi về 0
        setServiceQuantityErrorsForCreate(prevErrors => {
          const updated = { ...prevErrors }
          delete updated[serviceId]
          return updated
        })
        return updated
      }
      return { ...prev, [serviceId]: newQuantity }
    })
  }

  // Hàm cập nhật số lượng dịch vụ trực tiếp từ input
  const handleSetServiceQuantity = (serviceId: string, value: string) => {
    if (value === '' || value === null || value === undefined) {
      setServiceQuantities(prev => {
        const updated = { ...prev }
        delete updated[serviceId]
        return updated
      })
      // Xóa lỗi khi xóa giá trị
      setServiceQuantityErrorsForCreate(prevErrors => {
        const updated = { ...prevErrors }
        delete updated[serviceId]
        return updated
      })
      return
    }
    
    const numValue = Number(value)
    if (isNaN(numValue) || numValue < 0) {
      return
    }
    
    // Check tồn kho
    const service = availableServicesForCreate.find(s => String(s.service_id) === serviceId)
    if (service && service.inventory != null) {
      const maxQuantity = Number(service.inventory)
      if (numValue > maxQuantity) {
        setServiceQuantityErrorsForCreate(prevErrors => ({
          ...prevErrors,
          [serviceId]: `Số lượng không được vượt quá tồn kho (${maxQuantity})`
        }))
        // Vẫn cho phép set giá trị để hiển thị, nhưng sẽ có lỗi
        setServiceQuantities(prev => ({ ...prev, [serviceId]: numValue }))
        return
      } else {
        // Xóa lỗi nếu hợp lệ
        setServiceQuantityErrorsForCreate(prevErrors => {
          const updated = { ...prevErrors }
          delete updated[serviceId]
          return updated
        })
      }
    }
    
    setServiceQuantities(prev => {
      if (numValue === 0) {
        const updated = { ...prev }
        delete updated[serviceId]
        return updated
      }
      return { ...prev, [serviceId]: numValue }
    })
  }

  // Hàm xác nhận chọn dịch vụ
  const handleConfirmSelectServices = () => {
    const services: Array<{serviceId: string, serviceName: string, unit: string, quantity: number, unitPrice: number}> = []
    
    Object.keys(serviceQuantities).forEach(serviceId => {
      const quantity = serviceQuantities[serviceId]
      if (quantity > 0) {
        const service = availableServicesForCreate.find(s => String(s.service_id) === serviceId)
        if (service) {
          services.push({
            serviceId: String(service.service_id),
            serviceName: service.service_name || '',
            unit: service.unit || '',
            quantity: quantity,
            unitPrice: Number(service.unit_price || 0)
          })
        }
      }
    })
    
    setSelectedServices(services)
    setCreateServiceModalOpen(false)
    setServiceQuantities({})
  }

  // Hàm xóa dịch vụ đã chọn
  const handleRemoveService = (serviceId: string) => {
    setSelectedServices(selectedServices.filter(s => s.serviceId !== serviceId))
  }

  // Hàm xử lý tạo booking mới
  const handleCreateBooking = async () => {
    // Validation
    if (!selectedCustomerId) {
      alert('Vui lòng chọn khách hàng')
      return
    }
    if (!checkinDateTime || !checkoutDateTime) {
      alert('Vui lòng chọn thời gian check-in và check-out')
      return
    }
    if (selectedSpaces.length === 0) {
      alert('Vui lòng chọn ít nhất một không gian')
      return
    }
    if (new Date(checkoutDateTime) <= new Date(checkinDateTime)) {
      alert('Thời gian check-out phải sau thời gian check-in')
      return
    }

    setCreatingBooking(true)
    
    try {
      // 0. Lấy booking_id tiếp theo (tìm max booking_id và +1, hoặc nếu không có thì bắt đầu từ 1)
      let bookingId: string
      const { data: existingBookings, error: maxError } = await supabase
        .from('đặt chỗ')
        .select('booking_id')
        .order('booking_id', { ascending: false })
        .limit(1)
      
      if (maxError) {
        console.error('Error fetching max booking_id:', maxError)
        // Nếu lỗi, thử insert và để database tự xử lý
        bookingId = ''
      } else if (existingBookings && existingBookings.length > 0) {
        // Lấy booking_id lớn nhất và +1
        const maxId = Number(existingBookings[0].booking_id) || 0
        bookingId = String(maxId + 1)
      } else {
        // Chưa có booking nào, bắt đầu từ 1
        bookingId = '1'
      }

      // 1. Tạo bản ghi trong bảng đặt chỗ
      const insertData: any = {
        checkin: checkinDateTime,
        checkout: checkoutDateTime,
        customer_id: selectedCustomerId,
        booking_status: 'Chưa check-in',
        customer_source_id: selectedCustomerSourceId || null
      }
      
      // Chỉ thêm booking_id nếu đã lấy được
      if (bookingId) {
        insertData.booking_id = bookingId
      }

      const { data: bookingData, error: bookingError } = await supabase
        .from('đặt chỗ')
        .insert(insertData)
        .select('booking_id')
        .single()

      if (bookingError) {
        console.error('Error creating booking:', bookingError)
        // Nếu lỗi duplicate key, thử lại không có booking_id (để database tự tạo)
        if (bookingError.message.includes('duplicate key')) {
          delete insertData.booking_id
          const { data: retryData, error: retryError } = await supabase
            .from('đặt chỗ')
            .insert(insertData)
            .select('booking_id')
            .single()
          
          if (retryError) {
            alert(`Lỗi khi tạo đặt chỗ: ${retryError.message}`)
            setCreatingBooking(false)
            return
          }
          bookingId = String(retryData.booking_id)
        } else {
          alert(`Lỗi khi tạo đặt chỗ: ${bookingError.message}`)
          setCreatingBooking(false)
          return
        }
      } else {
        bookingId = String(bookingData.booking_id)
      }

      // 2. Tạo bản ghi trong bảng booking dịch vụ
      // Lấy booking_service_id tiếp theo (tìm max booking_service_id và +1)
      let bookingServiceId: string
      const { data: existingBookingServices, error: maxServiceError } = await supabase
        .from('booking dịch vụ')
        .select('booking_service_id')
        .order('booking_service_id', { ascending: false })
        .limit(1)
      
      let insertServiceData: any = {}
      if (maxServiceError) {
        console.error('Error fetching max booking_service_id:', maxServiceError)
        // Nếu lỗi, để database tự tạo
      } else if (existingBookingServices && existingBookingServices.length > 0) {
        // Lấy booking_service_id lớn nhất và +1
        const maxServiceId = Number(existingBookingServices[0].booking_service_id) || 0
        bookingServiceId = String(maxServiceId + 1)
        insertServiceData.booking_service_id = bookingServiceId
      } else {
        // Chưa có booking service nào, bắt đầu từ 1
        bookingServiceId = '1'
        insertServiceData.booking_service_id = bookingServiceId
      }

      const { data: bookingServiceData, error: serviceError } = await supabase
        .from('booking dịch vụ')
        .insert(insertServiceData)
        .select('booking_service_id')
        .single()

      if (serviceError) {
        console.error('Error creating booking service:', serviceError)
        // Nếu lỗi duplicate key, thử lại không có booking_service_id (để database tự tạo)
        if (serviceError.message.includes('duplicate key')) {
          const { data: retryServiceData, error: retryServiceError } = await supabase
            .from('booking dịch vụ')
            .insert({})
            .select('booking_service_id')
            .single()
          
          if (retryServiceError) {
            alert(`Lỗi khi tạo booking dịch vụ: ${retryServiceError.message}`)
            setCreatingBooking(false)
            return
          }
          bookingServiceId = String(retryServiceData.booking_service_id)
        } else {
          alert(`Lỗi khi tạo booking dịch vụ: ${serviceError.message}`)
          setCreatingBooking(false)
          return
        }
      } else {
        bookingServiceId = String(bookingServiceData.booking_service_id)
      }

      // 3. Tạo bản ghi trong bảng hóa đơn
      const { error: invoiceError } = await supabase
        .from('hóa đơn')
        .insert({
          booking_id: bookingId,
          booking_service_id: bookingServiceId,
          total: 0, // Sẽ tính sau
          payment_medthod: null,
          customer_id: selectedCustomerId,
          create_date: new Date().toISOString()
        })

      if (invoiceError) {
        console.error('Error creating invoice:', invoiceError)
        alert(`Lỗi khi tạo hóa đơn: ${invoiceError.message}`)
        setCreatingBooking(false)
        return
      }

      // 4. Tạo các bản ghi trong chi tiết đặt chỗ cho mỗi không gian đã chọn
      // Mỗi chi tiết đặt chỗ có booking_id và space_id
      console.log('=== Bắt đầu tạo chi tiết đặt chỗ ===')
      console.log('Booking ID:', bookingId)
      console.log('Selected spaces:', selectedSpaces)
      
      for (const space of selectedSpaces) {
        // Chuyển đổi sang số nếu cần (tùy vào kiểu dữ liệu trong database)
        const insertData: any = {
          booking_id: bookingId,
          space_id: space.spaceId
        }
        
        // Thử cả số và string để đảm bảo tương thích
        // Nếu database dùng INT, chuyển sang số
        const bookingIdNum = Number(bookingId)
        const spaceIdNum = Number(space.spaceId)
        if (!isNaN(bookingIdNum) && !isNaN(spaceIdNum)) {
          insertData.booking_id = bookingIdNum
          insertData.space_id = spaceIdNum
        }
        
        console.log('Inserting booking detail:', insertData)
        
        const { data: detailData, error: detailError } = await supabase
          .from('chi tiết đặt chỗ')
          .insert(insertData)
          .select()

        if (detailError) {
          console.error('Error creating booking detail:', detailError)
          console.error('Error details:', {
            message: detailError.message,
            details: detailError.details,
            hint: detailError.hint,
            code: detailError.code
          })
          console.error('Space:', space)
          alert(`Lỗi khi tạo chi tiết đặt chỗ cho không gian ${space.spaceId}: ${detailError.message}`)
          setCreatingBooking(false)
          return
        } else {
          console.log('Successfully created booking detail:', detailData)
        }
      }
      
      console.log('=== Hoàn thành tạo chi tiết đặt chỗ ===')

      // 5. Tạo các bản ghi trong chi tiết booking dịch vụ
      for (const service of selectedServices) {
        const { error: serviceDetailError } = await supabase
          .from('chi tiết booking dịch vụ')
          .insert({
            booking_service_id: bookingServiceId,
            service_id: service.serviceId,
            service_quantity: service.quantity
          })

        if (serviceDetailError) {
          console.error('Error creating service detail:', serviceDetailError)
        }
      }

      // Đóng modal và hiển thị toast
      setCreateBookingModalOpen(false)
      setToastMessage('Tạo đặt chỗ thành công!')
      setShowToast(true)
      
      // Refresh danh sách booking
      window.location.reload()
      
    } catch (error) {
      console.error('Error creating booking:', error)
      alert(`Có lỗi xảy ra: ${error instanceof Error ? error.message : 'Lỗi không xác định'}`)
    } finally {
      setCreatingBooking(false)
    }
  }

  // Hàm xử lý checkout
  const handleCheckout = async () => {
    if (!selectedBooking) return
    
    if (!paymentMethod.trim()) {
      alert('Vui lòng chọn phương thức thanh toán')
      return
    }

    setProcessingCheckout(true)
    
    try {
      // 1. Cập nhật booking_status = "đã check-out" trong bảng đặt chỗ
      const { error: bookingError } = await supabase
        .from('đặt chỗ')
        .update({ booking_status: 'Đã check-out' })
        .eq('booking_id', selectedBooking.id)

      if (bookingError) {
        console.error('Error updating booking status:', bookingError)
        alert(`Lỗi khi cập nhật trạng thái: ${bookingError.message}`)
        setProcessingCheckout(false)
        return
      }

      // 2. Cập nhật payment_method trong bảng hóa đơn
      const { error: invoiceError } = await supabase
        .from('hóa đơn')
        .update({ payment_medthod: paymentMethod })
        .eq('booking_id', selectedBooking.id)

      if (invoiceError) {
        console.error('Error updating payment method:', invoiceError)
        alert(`Lỗi khi cập nhật phương thức thanh toán: ${invoiceError.message}`)
        setProcessingCheckout(false)
        return
      }

      // 3. Lưu thời gian check-out vào localStorage
      const checkoutTime = new Date().toISOString()
      const storedCheckout = JSON.parse(localStorage.getItem('booking_checkout_times') || '{}')
      storedCheckout[selectedBooking.id] = checkoutTime
      localStorage.setItem('booking_checkout_times', JSON.stringify(storedCheckout))
      setActualCheckoutTimes(storedCheckout)

      // 4. Reload lại danh sách booking để cập nhật tổng tiền
      const bookingTable = 'đặt chỗ'
      const bookingDetailTable = 'chi tiết đặt chỗ'
      const spaceTable = 'không gian'
      const spaceTypeTable = 'loại không gian'
      const invoiceTable = 'hóa đơn'
      const bookingServiceDetailTable = 'chi tiết booking dịch vụ'
      const serviceTable = 'dịch vụ'

      // Fetch lại dữ liệu để tính tổng tiền chính xác
      const { data: updatedBooking } = await supabase
        .from(bookingTable)
        .select('booking_id, checkin, checkout, customer_id, booking_status, customer_source_id')
        .eq('booking_id', selectedBooking.id)
        .single()

      if (updatedBooking) {
        // Fetch chi tiết đặt chỗ
        const { data: bookingDetails } = await supabase
          .from(bookingDetailTable)
          .select('space_id')
          .eq('booking_id', selectedBooking.id)

        const spaceIds = (bookingDetails || []).map((d: any) => d.space_id).filter(Boolean)
        
        // Fetch không gian để lấy space_type_id
        const { data: spaces } = await supabase
          .from(spaceTable)
          .select('space_id, space_type_id')
          .in('space_id', spaceIds)

        const spaceTypeIds = [...new Set((spaces || []).map((s: any) => s.space_type_id).filter(Boolean))]
        
        // Fetch loại không gian để lấy giá
        const { data: spaceTypes } = await supabase
          .from(spaceTypeTable)
          .select('space_type_id, unit_price_hourly')
          .in('space_type_id', spaceTypeIds)

        const spaceTypePriceMap: Record<string, number> = {}
        ;(spaceTypes || []).forEach((st: any) => {
          spaceTypePriceMap[String(st.space_type_id)] = Number(st.unit_price_hourly || 0)
        })

        // Tính số giờ thực tế từ check-in đến check-out
        const actualCheckin = actualCheckinTimes[selectedBooking.id] || selectedBooking.actualCheckinTime
        const actualCheckout = checkoutTime
        const actualNumHours = actualCheckin ? getHours(actualCheckin, actualCheckout) : getHours(updatedBooking.checkin, updatedBooking.checkout)

        // Tính tổng tiền không gian dựa trên thời gian thực tế
        let bookingTotal = 0
        const spaceTypeBySpaceId: Record<string, string> = {}
        ;(spaces || []).forEach((s: any) => {
          spaceTypeBySpaceId[String(s.space_id)] = String(s.space_type_id)
        })
        ;(bookingDetails || []).forEach((detail: any) => {
          const spaceId = String(detail.space_id)
          const spaceTypeId = spaceTypeBySpaceId[spaceId]
          if (spaceTypeId) {
            const pricePerHour = spaceTypePriceMap[spaceTypeId] || 0
            const spacePrice = Math.round(pricePerHour * actualNumHours)
            bookingTotal += spacePrice
          }
        })

        // Tính tổng tiền dịch vụ
        const { data: invoice } = await supabase
          .from(invoiceTable)
          .select('booking_service_id')
          .eq('booking_id', selectedBooking.id)
          .single()

        let serviceTotal = 0
        if (invoice?.booking_service_id) {
          const { data: serviceDetails } = await supabase
            .from(bookingServiceDetailTable)
            .select('service_id, service_quantity')
            .eq('booking_service_id', invoice.booking_service_id)

          const serviceIds = (serviceDetails || []).map((sd: any) => sd.service_id).filter(Boolean)
          if (serviceIds.length > 0) {
            const { data: services } = await supabase
              .from(serviceTable)
              .select('service_id, unit_price')
              .in('service_id', serviceIds)

            const servicePriceMap: Record<string, number> = {}
            ;(services || []).forEach((s: any) => {
              servicePriceMap[String(s.service_id)] = Number(s.unit_price || 0)
            })

            ;(serviceDetails || []).forEach((sd: any) => {
              const servicePrice = servicePriceMap[String(sd.service_id)] || 0
              const quantity = Number(sd.service_quantity || 0)
              serviceTotal += servicePrice * quantity
            })
          }
        }

        // Tính tổng tiền trước giảm giá
        const subtotal = bookingTotal + serviceTotal
        
        // Áp dụng giảm giá nếu có
        let finalTotal = subtotal
        if (checkoutDiscount != null && checkoutDiscount > 0) {
          const discountAmount = Math.round(subtotal * checkoutDiscount / 100)
          finalTotal = subtotal - discountAmount
        }

        // 5. Cập nhật total trong bảng hóa đơn (sau khi áp dụng giảm giá)
        const { error: updateInvoiceError } = await supabase
          .from(invoiceTable)
          .update({ total: finalTotal })
          .eq('booking_id', selectedBooking.id)

        if (updateInvoiceError) {
          console.error('Error updating invoice total:', updateInvoiceError)
          alert(`Lỗi khi cập nhật tổng tiền hóa đơn: ${updateInvoiceError.message}`)
          setProcessingCheckout(false)
          return
        }

        // 6. Cập nhật checkin và checkout trong bảng đặt chỗ với thời gian thực tế
        if (actualCheckin) {
          const { error: updateBookingTimeError } = await supabase
            .from('đặt chỗ')
            .update({ 
              checkin: actualCheckin,
              checkout: actualCheckout
            })
            .eq('booking_id', selectedBooking.id)

          if (updateBookingTimeError) {
            console.error('Error updating booking times:', updateBookingTimeError)
            alert(`Lỗi khi cập nhật thời gian đặt chỗ: ${updateBookingTimeError.message}`)
            setProcessingCheckout(false)
            return
          }
        }

        // 7. Cập nhật state để popup hiển thị đúng thời gian và tổng tiền mới (sau giảm giá)
        setRows(prevRows => prevRows.map(booking => {
          if (booking.id === selectedBooking.id) {
            return {
              ...booking,
              statusLabel: 'Đã check-out',
      status: 'completed',
              amount: finalTotal,
              checkin: actualCheckin || booking.checkin,
              checkout: actualCheckout || booking.checkout
            }
          }
          return booking
        }))

        if (selectedBooking.id === selectedBooking.id) {
          setSelectedBooking({
            ...selectedBooking,
            statusLabel: 'Đã check-out',
            status: 'completed',
            amount: finalTotal,
            checkin: actualCheckin || selectedBooking.checkin,
            checkout: actualCheckout || selectedBooking.checkout
          })
        }
      }

      // 8. Đóng modal và hiển thị toast
      setCheckoutModalOpen(false)
      setCheckoutDropdownOpen(false)
      setPaymentMethod('')
      setToastMessage('Check-out thành công!')
      setShowToast(true)
      
      // Đóng detail popup
      setIsDetailOpen(false)
    } catch (error) {
      console.error('Error during checkout:', error)
      alert(`Có lỗi xảy ra: ${error instanceof Error ? error.message : 'Lỗi không xác định'}`)
    } finally {
      setProcessingCheckout(false)
    }
  }

  // Hàm xuất hóa đơn PDF
  const handleExportInvoice = async () => {
    if (!selectedBooking) return

    try {
      // Fetch thông tin payment method từ hóa đơn
      const { data: invoiceData } = await supabase
        .from('hóa đơn')
        .select('payment_medthod')
        .eq('booking_id', selectedBooking.id)
        .maybeSingle()

      const paymentMethod = invoiceData?.payment_medthod || 'Chưa thanh toán'

      // Tính tổng tiền
      const totalSpacePrice = spaceDetails.reduce((sum, detail) => sum + detail.price, 0)
      const totalServicePrice = serviceDetails.reduce((sum, detail) => sum + detail.totalPrice, 0)
      const subtotal = totalSpacePrice + totalServicePrice
      
      let discountAmount = 0
      let finalAmount = subtotal
      if (customerDiscount != null && customerDiscount > 0) {
        discountAmount = Math.round(subtotal * customerDiscount / 100)
        finalAmount = subtotal - discountAmount
      }

      // Chuẩn bị dữ liệu cho bảng không gian
      const spaceTableBody = spaceDetails.map((detail) => [
        String(detail.stt),
        detail.spaceId,
        detail.spaceTypeName,
        { text: `${formatCurrency(detail.unitPrice)} ₫`, alignment: 'right' },
        { text: `${formatCurrency(detail.price)} ₫`, alignment: 'right' }
      ])

      // Chuẩn bị dữ liệu cho bảng dịch vụ
      const serviceTableBody = serviceDetails.map((detail) => [
        String(detail.stt),
        detail.serviceName,
        detail.unit,
        { text: String(detail.quantity), alignment: 'right' },
        { text: `${formatCurrency(detail.unitPrice)} ₫`, alignment: 'right' },
        { text: `${formatCurrency(detail.totalPrice)} ₫`, alignment: 'right' }
      ])

      // Tạo document definition cho pdfMake
      const docDefinition: any = {
        content: [
          // Header
          {
            text: 'HÓA ĐƠN THANH TOÁN',
            style: 'header',
            alignment: 'center',
            margin: [0, 0, 0, 20]
          },
          
          // Thông tin khách hàng
          {
            text: 'Thông tin khách hàng',
            style: 'sectionTitle',
            margin: [0, 0, 0, 8]
          },
          {
            text: `Tên khách hàng: ${selectedBooking.customerName}`,
            style: 'normalText',
            margin: [0, 0, 0, 5]
          },
          {
            text: `Số điện thoại: ${selectedBooking.customerPhone || '-'}`,
            style: 'normalText',
            margin: [0, 0, 0, 15]
          },

          // Thông tin đơn đặt chỗ
          {
            text: 'Thông tin đơn đặt chỗ',
            style: 'sectionTitle',
            margin: [0, 0, 0, 8]
          },
          {
            text: `Mã booking: ${selectedBooking.id}`,
            style: 'normalText',
            margin: [0, 0, 0, 5]
          },
          {
            text: `Thời gian check-in: ${formatTime(selectedBooking.checkin)} - ${formatDate(selectedBooking.checkin)}`,
            style: 'normalText',
            margin: [0, 0, 0, 5]
          },
          {
            text: `Thời gian check-out: ${formatTime(selectedBooking.checkout)} - ${formatDate(selectedBooking.checkout)}`,
            style: 'normalText',
            margin: [0, 0, 0, 5]
          },
          ...(selectedBooking.actualCheckinTime || actualCheckinTimes[selectedBooking.id] ? [{
            text: `Thời gian thực tế check-in: ${formatTime(selectedBooking.actualCheckinTime || actualCheckinTimes[selectedBooking.id])} - ${formatDate(selectedBooking.actualCheckinTime || actualCheckinTimes[selectedBooking.id])}`,
            style: 'normalText',
            margin: [0, 0, 0, 5]
          }] : []),
          ...(actualCheckoutTimes[selectedBooking.id] ? [{
            text: `Thời gian thực tế check-out: ${formatTime(actualCheckoutTimes[selectedBooking.id])} - ${formatDate(actualCheckoutTimes[selectedBooking.id])}`,
            style: 'normalText',
            margin: [0, 0, 0, 5]
          }] : []),
          { text: '', margin: [0, 0, 0, 10] },

          // Danh sách không gian
          ...(spaceDetails.length > 0 ? [
            {
              text: 'Danh sách không gian',
              style: 'sectionTitle',
              margin: [0, 0, 0, 8]
            },
            {
              table: {
                headerRows: 1,
                widths: ['auto', 'auto', '*', 'auto', 'auto'],
                body: [
                  [
                    { text: 'STT', style: 'tableHeader' },
                    { text: 'Mã không gian', style: 'tableHeader' },
                    { text: 'Loại không gian', style: 'tableHeader' },
                    { text: 'Đơn giá', style: 'tableHeader', alignment: 'right' },
                    { text: 'Thành tiền', style: 'tableHeader', alignment: 'right' }
                  ],
                  ...spaceTableBody
                ]
              },
              margin: [0, 0, 0, 15]
            }
          ] : []),

          // Danh sách dịch vụ
          ...(serviceDetails.length > 0 ? [
            {
              text: 'Dịch vụ sử dụng',
              style: 'sectionTitle',
              margin: [0, 0, 0, 8]
            },
            {
              table: {
                headerRows: 1,
                widths: ['auto', '*', 'auto', 'auto', 'auto', 'auto'],
                body: [
                  [
                    { text: 'STT', style: 'tableHeader' },
                    { text: 'Tên dịch vụ', style: 'tableHeader' },
                    { text: 'Đơn vị', style: 'tableHeader' },
                    { text: 'Số lượng', style: 'tableHeader', alignment: 'right' },
                    { text: 'Đơn giá', style: 'tableHeader', alignment: 'right' },
                    { text: 'Thành tiền', style: 'tableHeader', alignment: 'right' }
                  ],
                  ...serviceTableBody
                ]
              },
              margin: [0, 0, 0, 15]
            }
          ] : []),

          // Thông tin thanh toán
          {
            text: 'Thông tin thanh toán',
            style: 'sectionTitle',
            margin: [0, 0, 0, 8]
          },
          {
            text: `Tổng tiền: ${formatCurrency(subtotal)} ₫`,
            style: 'normalText',
            margin: [0, 0, 0, 5]
          },
          ...(customerDiscount != null && customerDiscount > 0 ? [{
            text: `Giảm giá (${customerDiscount}%): -${formatCurrency(discountAmount)} ₫`,
            style: 'normalText',
            margin: [0, 0, 0, 5]
          }] : []),
          {
            text: `Thành tiền: ${formatCurrency(finalAmount)} ₫`,
            style: 'totalAmount',
            margin: [0, 0, 0, 10]
          },
          {
            text: `Phương thức thanh toán: ${paymentMethod}`,
            style: 'normalText',
            margin: [0, 0, 0, 5]
          },
          {
            text: `Ngày xuất hóa đơn: ${new Date().toLocaleDateString('vi-VN')} ${new Date().toLocaleTimeString('vi-VN')}`,
            style: 'normalText',
            margin: [0, 0, 0, 0]
          }
        ],
        styles: {
          header: {
            fontSize: 20,
            bold: true
          },
          sectionTitle: {
            fontSize: 14,
            bold: true
          },
          normalText: {
            fontSize: 11
          },
          tableHeader: {
            bold: true,
            fontSize: 10,
            fillColor: '#f0f0f0'
          },
          totalAmount: {
            fontSize: 12,
            bold: true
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

      // Tạo và tải PDF
      pdfMake.createPdf(docDefinition).download(`Hoa_don_${selectedBooking.id}_${new Date().toISOString().split('T')[0]}.pdf`)
    } catch (error) {
      console.error('Error exporting invoice:', error)
      alert('Có lỗi xảy ra khi xuất hóa đơn. Vui lòng thử lại.')
    }
  }

  // Hàm mở modal thêm dịch vụ
  const handleOpenAddServiceModal = async () => {
    setAddServiceModalOpen(true)
    setLoadingServicesForModal(true)
    setSelectedServiceQuantities({})
    setServiceQuantityErrors({})
    
    try {
      const { data: services, error } = await supabase
        .from('dịch vụ')
        .select('service_id, service_name, unit, unit_price, inventory')
        .order('service_name', { ascending: true })
      
      if (error) {
        console.error('Error fetching services:', error)
        alert('Không thể tải danh sách dịch vụ')
        setAddServiceModalOpen(false)
        return
      }
      
      setAvailableServices(services || [])
    } catch (error) {
      console.error('Error:', error)
      alert('Có lỗi xảy ra khi tải danh sách dịch vụ')
      setAddServiceModalOpen(false)
    } finally {
      setLoadingServicesForModal(false)
    }
  }

  // Hàm tăng/giảm số lượng dịch vụ
  const updateServiceQuantity = (serviceId: string, delta: number) => {
    setSelectedServiceQuantities(prev => {
      const current = prev[serviceId] || 0
      const newQuantity = Math.max(0, current + delta)
      
      // Check tồn kho
      const service = availableServices.find((s: any) => String(s.service_id) === serviceId)
      if (service && service.inventory != null) {
        const maxQuantity = Number(service.inventory)
        if (newQuantity > maxQuantity) {
          setServiceQuantityErrors(prevErrors => ({
            ...prevErrors,
            [serviceId]: `Số lượng không được vượt quá tồn kho (${maxQuantity})`
          }))
          return prev
        } else {
          // Xóa lỗi nếu hợp lệ
          setServiceQuantityErrors(prevErrors => {
            const updated = { ...prevErrors }
            delete updated[serviceId]
            return updated
          })
        }
      }
      
      if (newQuantity === 0) {
        const updated = { ...prev }
        delete updated[serviceId]
        // Xóa lỗi khi về 0
        setServiceQuantityErrors(prevErrors => {
          const updated = { ...prevErrors }
          delete updated[serviceId]
          return updated
        })
        return updated
      }
      return { ...prev, [serviceId]: newQuantity }
    })
  }

  // Hàm cập nhật số lượng dịch vụ trực tiếp từ input (cho Add Service Modal)
  const handleSetServiceQuantityForAdd = (serviceId: string, value: string) => {
    if (value === '' || value === null || value === undefined) {
      setSelectedServiceQuantities(prev => {
        const updated = { ...prev }
        delete updated[serviceId]
        return updated
      })
      // Xóa lỗi khi xóa giá trị
      setServiceQuantityErrors(prevErrors => {
        const updated = { ...prevErrors }
        delete updated[serviceId]
        return updated
      })
      return
    }
    
    const numValue = Number(value)
    if (isNaN(numValue) || numValue < 0) {
      return
    }
    
    // Check tồn kho
    const service = availableServices.find((s: any) => String(s.service_id) === serviceId)
    if (service && service.inventory != null) {
      const maxQuantity = Number(service.inventory)
      if (numValue > maxQuantity) {
        setServiceQuantityErrors(prevErrors => ({
          ...prevErrors,
          [serviceId]: `Số lượng không được vượt quá tồn kho (${maxQuantity})`
        }))
        // Vẫn cho phép set giá trị để hiển thị, nhưng sẽ có lỗi
        setSelectedServiceQuantities(prev => ({ ...prev, [serviceId]: numValue }))
        return
      } else {
        // Xóa lỗi nếu hợp lệ
        setServiceQuantityErrors(prevErrors => {
          const updated = { ...prevErrors }
          delete updated[serviceId]
          return updated
        })
      }
    }
    
    setSelectedServiceQuantities(prev => {
      if (numValue === 0) {
        const updated = { ...prev }
        delete updated[serviceId]
        return updated
      }
      return { ...prev, [serviceId]: numValue }
    })
  }

  // Hàm xác nhận thêm dịch vụ
  const handleConfirmAddServices = async () => {
    console.log('=== Bắt đầu thêm dịch vụ ===')
    console.log('Selected booking:', selectedBooking)
    
    if (!selectedBooking) {
      console.error('Selected booking is null')
      return
    }
    
    const selectedServices = Object.keys(selectedServiceQuantities).filter(
      id => selectedServiceQuantities[id] > 0
    )
    
    console.log('Selected services:', selectedServices)
    console.log('Selected quantities:', selectedServiceQuantities)
    
    if (selectedServices.length === 0) {
      alert('Vui lòng chọn ít nhất một dịch vụ')
      return
    }

    setAddingServices(true)
    
    try {
      // 1. Lấy booking_service_id từ bảng hóa đơn
      console.log('1. Fetching invoice for booking_id:', selectedBooking.id)
      const { data: invoice, error: invoiceError } = await supabase
        .from('hóa đơn')
        .select('booking_service_id')
        .eq('booking_id', selectedBooking.id)
        .single()

      console.log('Invoice data:', invoice)
      console.log('Invoice error:', invoiceError)

      if (invoiceError) {
        console.error('Invoice error details:', {
          message: invoiceError.message,
          details: invoiceError.details,
          hint: invoiceError.hint,
          code: invoiceError.code
        })
        alert(`Lỗi khi lấy thông tin hóa đơn: ${invoiceError.message || 'Không tìm thấy thông tin booking dịch vụ'}`)
        setAddingServices(false)
        return
      }

      if (!invoice || !invoice.booking_service_id) {
        console.error('Invoice or booking_service_id is missing:', invoice)
        alert('Không tìm thấy thông tin booking dịch vụ. Vui lòng thử lại.')
        setAddingServices(false)
        return
      }

      const bookingServiceId = invoice.booking_service_id
      console.log('2. Booking service ID:', bookingServiceId)

      // 2. Kiểm tra tồn kho trước khi thêm dịch vụ
      console.log('3. Checking inventory before adding services...')
      const serviceInventoryChecks: Array<{ serviceId: string; serviceName: string; currentInventory: number; requiredQuantity: number }> = []
      
      for (const serviceId of selectedServices) {
        const quantity = selectedServiceQuantities[serviceId]
        
        // Lấy thông tin dịch vụ để kiểm tra tồn kho
        const { data: service, error: serviceError } = await supabase
          .from('dịch vụ')
          .select('service_id, service_name, inventory')
          .eq('service_id', serviceId)
          .single()

        if (serviceError) {
          console.error(`Error fetching service ${serviceId}:`, serviceError)
          alert(`Không thể lấy thông tin dịch vụ. Vui lòng thử lại.`)
          setAddingServices(false)
          return
        }

        // Kiểm tra nếu dịch vụ có quản lý tồn kho
        if (service.inventory != null) {
          const currentInventory = Number(service.inventory) || 0
          
          // Kiểm tra tồn kho có đủ không
          if (currentInventory < quantity) {
            alert(
              `Không đủ tồn kho cho dịch vụ "${service.service_name}". ` +
              `Tồn kho hiện tại: ${currentInventory}, Cần: ${quantity}`
            )
            setAddingServices(false)
            return
          }

          serviceInventoryChecks.push({
            serviceId,
            serviceName: service.service_name,
            currentInventory,
            requiredQuantity: quantity
          })
        }
      }

      console.log('4. Inventory checks passed:', serviceInventoryChecks)

      // 3. Insert từng dịch vụ đã chọn vào bảng chi tiết booking dịch vụ
      console.log('5. Preparing to insert services...')
      const insertPromises = selectedServices.map((serviceId, index) => {
        const quantity = selectedServiceQuantities[serviceId]
        const insertData = {
          booking_service_id: bookingServiceId,
          service_id: serviceId,
          service_quantity: quantity
        }
        console.log(`  Insert ${index + 1}/${selectedServices.length}:`, insertData)
        
        return supabase
          .from('chi tiết booking dịch vụ')
          .insert(insertData)
      })

      console.log('6. Executing insert promises...')
      const results = await Promise.all(insertPromises)
      console.log('7. Insert results:', results)
      
      const errors = results.filter(r => r.error)
      console.log('8. Errors found:', errors)
      
      if (errors.length > 0) {
        errors.forEach((errorResult, index) => {
          console.error(`Error ${index + 1} inserting service:`, {
            error: errorResult.error,
            message: errorResult.error?.message,
            details: errorResult.error?.details,
            hint: errorResult.error?.hint,
            code: errorResult.error?.code
          })
        })
        alert(`Có lỗi xảy ra khi thêm dịch vụ: ${errors[0]?.error?.message || 'Lỗi không xác định'}. Vui lòng kiểm tra console để xem chi tiết.`)
        setAddingServices(false)
        return
      }
      
      console.log('9. All services inserted successfully!')

      // 4. Trừ tồn kho cho các dịch vụ đã thêm
      console.log('10. Updating inventory...')
      try {
        for (const check of serviceInventoryChecks) {
          const newInventory = check.currentInventory - check.requiredQuantity
          
          const { error: updateInventoryError } = await supabase
            .from('dịch vụ')
            .update({ inventory: newInventory })
            .eq('service_id', check.serviceId)

          if (updateInventoryError) {
            console.error(`Error updating inventory for service ${check.serviceId}:`, updateInventoryError)
            // Nếu có lỗi khi cập nhật tồn kho, cần rollback (xóa các bản ghi đã insert)
            // Nhưng để đơn giản, chỉ báo lỗi và để người dùng xử lý thủ công
            alert(`Đã thêm dịch vụ nhưng không thể cập nhật tồn kho cho "${check.serviceName}". Vui lòng kiểm tra lại.`)
          }
        }
        console.log('11. Inventory updated successfully!')
      } catch (inventoryError: any) {
        console.error('Error updating inventory:', inventoryError)
        alert(`Đã thêm dịch vụ nhưng có lỗi khi cập nhật tồn kho: ${inventoryError.message || 'Lỗi không xác định'}. Vui lòng kiểm tra lại.`)
      }

      // 5. Refetch service details để cập nhật bảng
      // Trigger lại useEffect bằng cách force re-render selectedBooking
      const fetchServiceDetails = async () => {
        setLoadingServices(true)
        const invoiceTable = 'hóa đơn'
        const bookingServiceDetailTable = 'chi tiết booking dịch vụ'
        const serviceTable = 'dịch vụ'

        try {
          const { data: invoiceData } = await supabase
            .from(invoiceTable)
            .select('booking_service_id')
            .eq('booking_id', selectedBooking.id)
            .single()

          if (!invoiceData?.booking_service_id) {
            setServiceDetails([])
            setLoadingServices(false)
            return
          }

          const bookingServiceId = invoiceData.booking_service_id

          const { data: serviceDetailsData } = await supabase
            .from(bookingServiceDetailTable)
            .select('service_id, service_quantity')
            .eq('booking_service_id', bookingServiceId)

          if (!serviceDetailsData || serviceDetailsData.length === 0) {
            setServiceDetails([])
            setLoadingServices(false)
            return
          }

          const serviceIds = serviceDetailsData.map((sd: any) => sd.service_id).filter(Boolean)
          if (serviceIds.length === 0) {
            setServiceDetails([])
            setLoadingServices(false)
            return
          }

          const { data: services } = await supabase
            .from(serviceTable)
            .select('service_id, service_name, unit, unit_price')
            .in('service_id', serviceIds)

          if (!services) {
            setServiceDetails([])
            setLoadingServices(false)
            return
          }

          const serviceMap: Record<string, { name: string; unit: string; unitPrice: number }> = {}
          ;(services || []).forEach((s: any) => {
            serviceMap[String(s.service_id)] = {
              name: s.service_name || '',
              unit: s.unit || '',
              unitPrice: Number(s.unit_price || 0)
            }
          })

          const details: ServiceDetail[] = serviceDetailsData.map((sd: any, index: number) => {
            const serviceId = String(sd.service_id)
            const serviceInfo = serviceMap[serviceId] || { name: '', unit: '', unitPrice: 0 }
            const quantity = Number(sd.service_quantity || 0)
            const totalPrice = serviceInfo.unitPrice * quantity

            return {
              stt: index + 1,
              serviceName: serviceInfo.name,
              unit: serviceInfo.unit,
              quantity: quantity,
              unitPrice: serviceInfo.unitPrice,
              totalPrice: totalPrice
            }
          })

          setServiceDetails(details)
        } catch (error) {
          console.error('Error fetching service details:', error)
          setServiceDetails([])
        } finally {
          setLoadingServices(false)
        }
      }

      console.log('12. Refetching service details...')
      await fetchServiceDetails()
      console.log('13. Service details refetched successfully')

      // Đóng modal và reset
      setAddServiceModalOpen(false)
      setSelectedServiceQuantities({})
      setToastMessage('Thêm dịch vụ thành công!')
      setShowToast(true)
      console.log('=== Hoàn thành thêm dịch vụ ===')
    } catch (error) {
      console.error('=== Lỗi tổng quát khi thêm dịch vụ ===')
      console.error('Error type:', typeof error)
      console.error('Error object:', error)
      console.error('Error message:', error instanceof Error ? error.message : String(error))
      console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace')
      alert(`Có lỗi xảy ra: ${error instanceof Error ? error.message : 'Lỗi không xác định'}. Vui lòng kiểm tra console để xem chi tiết.`)
    } finally {
      setAddingServices(false)
    }
  }

  // Fetch booking data from database when popup is opened to ensure checkin/checkout are up-to-date
  useEffect(() => {
    const fetchBookingData = async () => {
      if (!selectedBooking || !isDetailOpen) return

      try {
        const { data: bookingData, error } = await supabase
          .from('đặt chỗ')
          .select('booking_id, checkin, checkout, booking_status, customer_id, customer_source_id')
          .eq('booking_id', selectedBooking.id)
          .single()

        if (error || !bookingData) {
          console.error('Error fetching booking data:', error)
          return
        }

        // Update selectedBooking with fresh data from database
        setSelectedBooking(prev => {
          if (!prev) return prev
          return {
            ...prev,
            checkin: bookingData.checkin || prev.checkin,
            checkout: bookingData.checkout || prev.checkout
          }
        })
      } catch (error) {
        console.error('Error in fetchBookingData:', error)
      }
    }

    fetchBookingData()
  }, [isDetailOpen, selectedBooking?.id])

  // Load check-in time from localStorage when booking is selected
  useEffect(() => {
    if (selectedBooking) {
      const stored = localStorage.getItem('booking_checkin_times')
      if (stored) {
        const times = JSON.parse(stored)
        const checkinTime = times[selectedBooking.id]
        if (checkinTime && !selectedBooking.actualCheckinTime) {
          setSelectedBooking({
            ...selectedBooking,
            actualCheckinTime: checkinTime
          })
        }
      }
    }
  }, [selectedBooking?.id])

  // Fetch space details when booking is selected
  useEffect(() => {
    const fetchSpaceDetails = async () => {
      if (!selectedBooking) {
        setSpaceDetails([])
        return
      }

      setLoadingSpaces(true)
      const bookingDetailTable = 'chi tiết đặt chỗ'
      const spaceTable = 'không gian'
      const spaceTypeTable = 'loại không gian'

      try {
        // 1. Lấy các chi tiết đặt chỗ của booking này (có booking_id và space_id)
        const { data: bookingDetails, error: detailError } = await supabase
          .from(bookingDetailTable)
          .select('space_id')
          .eq('booking_id', selectedBooking.id)

        if (detailError || !bookingDetails || bookingDetails.length === 0) {
          setSpaceDetails([])
          setLoadingSpaces(false)
          return
        }

        const spaceIds = bookingDetails.map((d: any) => d.space_id).filter(Boolean)

        if (spaceIds.length === 0) {
          setSpaceDetails([])
          setLoadingSpaces(false)
          return
        }

        // 2. Lấy các không gian có space_id trong danh sách trên
        const { data: spaces, error: spaceError } = await supabase
          .from(spaceTable)
          .select('space_id, space_type_id')
          .in('space_id', spaceIds)

        if (spaceError || !spaces || spaces.length === 0) {
          setSpaceDetails([])
          setLoadingSpaces(false)
          return
        }

        // 3. Lấy thông tin loại không gian
        const spaceTypeIds = [...new Set(spaces.map((s: any) => s.space_type_id).filter(Boolean))]
        const { data: spaceTypes, error: spaceTypeError } = await supabase
          .from(spaceTypeTable)
          .select('space_type_id, space_name, unit_price_hourly')
          .in('space_type_id', spaceTypeIds)

        if (spaceTypeError || !spaceTypes) {
          setSpaceDetails([])
          setLoadingSpaces(false)
          return
        }

        // 4. Tạo map để tra cứu nhanh
        const spaceTypeMap: Record<string, { name: string; pricePerHour: number }> = {}
        ;(spaceTypes || []).forEach((st: any) => {
          spaceTypeMap[String(st.space_type_id)] = {
            name: st.space_name || '',
            pricePerHour: Number(st.unit_price_hourly || 0)
          }
        })

        // 5. Tính số giờ sử dụng
        // Nếu đã check-out, sử dụng thời gian thực tế (từ check-in thực tế đến check-out thực tế)
        // Nếu đang trong popup check-out, sử dụng thời gian thực tế (từ check-in thực tế đến hiện tại)
        // Ngược lại, sử dụng thời gian dự kiến (checkin - checkout)
        let numHours = 0
        const isCheckedOut = selectedBooking.statusLabel.toLowerCase().includes('đã check-out') || selectedBooking.statusLabel.toLowerCase().includes('da check-out')
        const actualCheckin = selectedBooking.actualCheckinTime || actualCheckinTimes[selectedBooking.id]
        
        if (isCheckedOut && actualCheckin && actualCheckoutTimes[selectedBooking.id]) {
          // Đã check-out: tính từ check-in thực tế đến check-out thực tế
          numHours = getHours(actualCheckin, actualCheckoutTimes[selectedBooking.id])
        } else if (checkoutModalOpen && actualCheckin) {
          // Đang trong popup check-out: tính từ check-in thực tế đến hiện tại
          const now = new Date().toISOString()
          numHours = getHours(actualCheckin, now)
        } else {
          // Tính từ thời gian dự kiến
          numHours = getHours(selectedBooking.checkin, selectedBooking.checkout)
        }

        // 6. Tạo danh sách space details
        const details: SpaceDetail[] = spaces.map((space: any, index: number) => {
          const spaceTypeId = String(space.space_type_id)
          const spaceTypeInfo = spaceTypeMap[spaceTypeId] || { name: '', pricePerHour: 0 }
          // Làm tròn giá về số nguyên để tránh hiển thị số lẻ
          const price = Math.round(spaceTypeInfo.pricePerHour * numHours)

          return {
            stt: index + 1,
            spaceId: String(space.space_id),
            spaceTypeName: spaceTypeInfo.name,
            unitPrice: spaceTypeInfo.pricePerHour,
            price: price
          }
        })

        setSpaceDetails(details)
      } catch (error) {
        console.error('Error fetching space details:', error)
        setSpaceDetails([])
      } finally {
        setLoadingSpaces(false)
      }
    }

    fetchSpaceDetails()
  }, [selectedBooking, checkoutModalOpen])

  // Fetch service details when booking is selected
  useEffect(() => {
    const fetchServiceDetails = async () => {
      if (!selectedBooking) {
        setServiceDetails([])
        return
      }

      setLoadingServices(true)
      const invoiceTable = 'hóa đơn'
      const bookingServiceDetailTable = 'chi tiết booking dịch vụ'
      const serviceTable = 'dịch vụ'

      try {
        // 1. Lấy booking_service_id từ bảng hóa đơn
        const { data: invoice, error: invoiceError } = await supabase
          .from(invoiceTable)
          .select('booking_service_id')
          .eq('booking_id', selectedBooking.id)
          .single()

        if (invoiceError || !invoice || !invoice.booking_service_id) {
          setServiceDetails([])
          setLoadingServices(false)
          return
        }

        const bookingServiceId = invoice.booking_service_id

        // 2. Lấy chi tiết booking dịch vụ
        const { data: serviceDetailsData, error: serviceDetailError } = await supabase
          .from(bookingServiceDetailTable)
          .select('service_id, service_quantity')
          .eq('booking_service_id', bookingServiceId)

        if (serviceDetailError || !serviceDetailsData || serviceDetailsData.length === 0) {
          setServiceDetails([])
          setLoadingServices(false)
          return
        }

        // 3. Lấy thông tin dịch vụ từ bảng dịch vụ
        const serviceIds = serviceDetailsData.map((sd: any) => sd.service_id).filter(Boolean)
        if (serviceIds.length === 0) {
          setServiceDetails([])
          setLoadingServices(false)
          return
        }

        const { data: services, error: serviceError } = await supabase
          .from(serviceTable)
          .select('service_id, service_name, unit, unit_price')
          .in('service_id', serviceIds)

        if (serviceError || !services) {
          setServiceDetails([])
          setLoadingServices(false)
          return
        }

        // 4. Tạo map để tra cứu nhanh
        const serviceMap: Record<string, { name: string; unit: string; unitPrice: number }> = {}
        ;(services || []).forEach((s: any) => {
          serviceMap[String(s.service_id)] = {
            name: s.service_name || '',
            unit: s.unit || '',
            unitPrice: Number(s.unit_price || 0)
          }
        })

        // 5. Tạo danh sách service details
        const details: ServiceDetail[] = serviceDetailsData.map((sd: any, index: number) => {
          const serviceId = String(sd.service_id)
          const serviceInfo = serviceMap[serviceId] || { name: '', unit: '', unitPrice: 0 }
          const quantity = Number(sd.service_quantity || 0)
          const totalPrice = serviceInfo.unitPrice * quantity

          return {
            stt: index + 1,
            serviceName: serviceInfo.name,
            unit: serviceInfo.unit,
            quantity: quantity,
            unitPrice: serviceInfo.unitPrice,
            totalPrice: totalPrice
          }
        })

        setServiceDetails(details)
      } catch (error) {
        console.error('Error fetching service details:', error)
        setServiceDetails([])
      } finally {
        setLoadingServices(false)
      }
    }

    fetchServiceDetails()
  }, [selectedBooking])

  const bookings = rows

  const filteredBookings = bookings
    .filter(booking => {
    const matchesSearch = 
      booking.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        booking.customerName.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === 'all' || booking.statusLabel === statusFilter
    
      // Lọc theo khoảng thời gian
      let matchesDate = true
      if (dateFrom || dateTo) {
        const bookingDate = new Date(booking.checkin)
        bookingDate.setHours(0, 0, 0, 0) // Chỉ so sánh ngày, bỏ qua giờ
        
        if (dateFrom) {
          const fromDate = new Date(dateFrom)
          fromDate.setHours(0, 0, 0, 0)
          if (bookingDate < fromDate) {
            matchesDate = false
          }
        }
        
        if (dateTo) {
          const toDate = new Date(dateTo)
          toDate.setHours(23, 59, 59, 999) // Đến cuối ngày
          if (bookingDate > toDate) {
            matchesDate = false
          }
        }
      }
      
      return matchesSearch && matchesStatus && matchesDate
    })
    // Đảm bảo sắp xếp booking mới nhất lên đầu (booking_id giảm dần)
    .sort((a, b) => {
      const idA = Number(a.id) || 0
      const idB = Number(b.id) || 0
      return idB - idA
    })

  const getStatusColor = (status: string) => {
    const colors = {
      confirmed: '#10b981',
      pending: '#f59e0b',
      cancelled: '#ef4444',
      completed: '#6b7280'
    }
    return colors[status as keyof typeof colors]
  }

  const stats = {
    total: filteredBookings.length,
    notCheckedIn: filteredBookings.filter(b => {
      const lower = b.statusLabel.toLowerCase()
      return lower.includes('chưa check-in') || lower.includes('chua check-in') || lower.includes('chưa checkin') || lower.includes('chua checkin')
    }).length,
    inUse: filteredBookings.filter(b => {
      const lower = b.statusLabel.toLowerCase()
      return lower.includes('đang sử dụng') || lower.includes('dang su dung')
    }).length,
    cancelled: filteredBookings.filter(b => {
      const lower = b.statusLabel.toLowerCase()
      return lower.includes('hủy') || lower.includes('huy')
    }).length,
  }

  return (
    <div className="bookings">
      <div className="page-header">
        <h1 className="page-title">Quản lý Đặt chỗ</h1>
        <button className="btn-primary" onClick={handleOpenCreateBookingModal}>Tạo đặt chỗ mới</button>
      </div>

      {loading && <div className="no-results"><p>Đang tải danh sách đặt chỗ...</p></div>}
      {error && <div className="no-results"><p>{error}</p></div>}

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-box stat-box-total">
          <div className="stat-label">Tổng đơn đặt</div>
          <div className="stat-number">{stats.total}</div>
        </div>
        <div className="stat-box stat-box-not-checked-in">
          <div className="stat-label">Chưa check-in</div>
          <div className="stat-number">{stats.notCheckedIn}</div>
        </div>
        <div className="stat-box stat-box-in-use">
          <div className="stat-label">Đang sử dụng</div>
          <div className="stat-number">{stats.inUse}</div>
        </div>
        <div className="stat-box stat-box-cancelled">
          <div className="stat-label">Đã hủy</div>
          <div className="stat-number">{stats.cancelled}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="search-box">
          <Search className="search-icon" />
          <input
            type="text"
            placeholder="Tìm kiếm theo mã, tên khách hàng..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            onClick={(e) => {
              // Mở date picker khi click vào input
              ;(e.target as HTMLInputElement).showPicker?.()
            }}
            style={{
              padding: '0.75rem',
              border: '2px solid #9ca3af',
              borderRadius: '8px',
              fontSize: '0.875rem',
              cursor: 'pointer',
              minWidth: '150px'
            }}
          />
          <span style={{ color: '#64748b', margin: '0 0.5rem' }}>đến</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            onClick={(e) => {
              // Mở date picker khi click vào input
              ;(e.target as HTMLInputElement).showPicker?.()
            }}
            style={{
              padding: '0.75rem',
              border: '2px solid #9ca3af',
              borderRadius: '8px',
              fontSize: '0.875rem',
              cursor: 'pointer',
              minWidth: '150px'
            }}
          />
          {(dateFrom || dateTo) && (
            <button
              onClick={() => {
                setDateFrom('')
                setDateTo('')
              }}
              style={{
                padding: '0.5rem',
                marginLeft: '0.5rem',
                border: '1px solid #e2e8f0',
                borderRadius: '6px',
                background: 'white',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#64748b'
              }}
              title="Xóa bộ lọc ngày"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div className="filter-group">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="Chưa check-in">Chưa check-in</option>
            <option value="Đang sử dụng">Đang sử dụng</option>
            <option value="Đã check-out">Đã check-out</option>
            <option value="Đã hủy">Đã hủy</option>
            <option value="No show">No show</option>
          </select>
        </div>
      </div>

      {/* Bookings Table */}
      <div className="bookings-table">
        <table>
          <thead>
            <tr>
              <th>Mã đơn</th>
              <th>Khách hàng</th>
              <th>Ngày</th>
              <th>Check-in</th>
              <th>Thời lượng</th>
              <th>Tổng tiền</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {filteredBookings.map((booking) => (
              <tr 
                key={booking.id}
                onClick={async () => {
                  // Fetch dữ liệu mới nhất từ database trước khi mở popup
                  try {
                    const { data: bookingData, error } = await supabase
                      .from('đặt chỗ')
                      .select('booking_id, checkin, checkout, booking_status, customer_id, customer_source_id')
                      .eq('booking_id', booking.id)
                      .single()

                    if (!error && bookingData) {
                      // Fetch customer_type_id và discount
                      let discount: number | null = null
                      if (bookingData.customer_id) {
                        try {
                          // Lấy customer_type_id từ bảng Khách hàng
                          const { data: customerData } = await supabase
                            .from('Khách hàng')
                            .select('customer_type_id')
                            .eq('customer_id', bookingData.customer_id)
                            .maybeSingle()
                          
                          if (customerData && customerData.customer_type_id) {
                            // Lấy discount từ bảng nhóm khách hàng
                            const { data: customerTypeData } = await supabase
                              .from('nhóm khách hàng')
                              .select('discount')
                              .eq('customer_type_id', customerData.customer_type_id)
                              .maybeSingle()
                            
                            if (customerTypeData && customerTypeData.discount != null) {
                              discount = Number(customerTypeData.discount)
                            }
                          }
                        } catch (err) {
                          console.error('Error fetching customer discount:', err)
                        }
                      }
                      
                      setCustomerDiscount(discount)
                      
                      // Cập nhật booking với dữ liệu mới nhất từ database
                      setSelectedBooking({
                        ...booking,
                        checkin: bookingData.checkin || booking.checkin,
                        checkout: bookingData.checkout || booking.checkout,
                        customerId: bookingData.customer_id ? String(bookingData.customer_id) : undefined
                      })
                    } else {
                      // Nếu có lỗi, vẫn sử dụng dữ liệu từ rows
                      setSelectedBooking(booking)
                      setCustomerDiscount(null)
                    }
                  } catch (error) {
                    console.error('Error fetching booking data:', error)
                    // Nếu có lỗi, vẫn sử dụng dữ liệu từ rows
                    setSelectedBooking(booking)
                    setCustomerDiscount(null)
                  }
                  setIsDetailOpen(true)
                }}
                style={{ cursor: 'pointer' }}
              >
                <td className="booking-id">{booking.id}</td>
                <td>
                  <div className="customer-info">
                    <User className="customer-icon" />
                    <span>{booking.customerName}</span>
                  </div>
                </td>
                <td>
                  <div className="date-info">
                    <Calendar className="date-icon" />
                    <span>{booking.date}</span>
                  </div>
                </td>
                <td>
                  <div className="time-info">
                    <Clock className="time-icon" />
                    <span>{booking.time}</span>
                  </div>
                </td>
                <td>{booking.duration}</td>
                <td className="amount">{formatCurrency(booking.amount)} ₫</td>
                <td>
                  <span
                    className="status-badge"
                    style={{ backgroundColor: getStatusColor(booking.status) }}
                  >
                    {booking.statusLabel}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Booking Detail Popup */}
      {isDetailOpen && selectedBooking && (
        <div className="booking-detail-overlay" onClick={() => {
          setIsDetailOpen(false)
          setCustomerDiscount(null)
        }}>
          <div className="booking-detail-panel" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="booking-detail-header">
              <h2>Chi tiết đặt chỗ</h2>
              <div className="header-actions">
                {isNotCheckedIn(selectedBooking.statusLabel) ? (
                  <div className="status-dropdown-container" ref={dropdownRef}>
                    <button 
                      className="status-button"
                      style={{ backgroundColor: getStatusColor(selectedBooking.status) }}
                      onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
                    >
                      {selectedBooking.statusLabel}
                      <ChevronDown size={16} style={{ marginLeft: '0.5rem' }} />
                    </button>
                    {statusDropdownOpen && (
                      <div className="status-dropdown">
                        <div 
                          className="status-dropdown-item"
                          onClick={() => {
                            setStatusDropdownOpen(false)
                            setConfirmModalType('checkin')
                            setConfirmModalOpen(true)
                          }}
                        >
                          Check-in
                        </div>
                        <div 
                          className="status-dropdown-item"
                          onClick={() => {
                            setStatusDropdownOpen(false)
                            setConfirmModalType('noshow')
                            setConfirmModalOpen(true)
                          }}
                        >
                          No show
                        </div>
                        <div 
                          className="status-dropdown-item"
                          onClick={() => {
                            setStatusDropdownOpen(false)
                            setConfirmModalType('cancelled')
                            setConfirmModalOpen(true)
                          }}
                        >
                          Đã hủy
                        </div>
                      </div>
                    )}
                  </div>
                ) : isInUse(selectedBooking.statusLabel) ? (
                  <div className="status-dropdown-container" ref={checkoutDropdownRef}>
                    <button 
                      className="status-button"
                      style={{ backgroundColor: getStatusColor(selectedBooking.status) }}
                      onClick={() => setCheckoutDropdownOpen(!checkoutDropdownOpen)}
                    >
                      {selectedBooking.statusLabel}
                      <ChevronDown size={16} style={{ marginLeft: '0.5rem' }} />
                    </button>
                    {checkoutDropdownOpen && (
                      <div className="status-dropdown">
                        <div 
                          className="status-dropdown-item"
                          onClick={async () => {
                            setCheckoutDropdownOpen(false)
                            
                            // Fetch customer discount khi mở checkout modal
                            if (selectedBooking) {
                              try {
                                // Fetch customer_id từ booking
                                const { data: bookingData } = await supabase
                                  .from('đặt chỗ')
                                  .select('customer_id')
                                  .eq('booking_id', selectedBooking.id)
                                  .maybeSingle()
                                
                                let discount: number | null = null
                                if (bookingData && bookingData.customer_id) {
                                  // Lấy customer_type_id từ bảng Khách hàng
                                  const { data: customerData } = await supabase
                                    .from('Khách hàng')
                                    .select('customer_type_id')
                                    .eq('customer_id', bookingData.customer_id)
                                    .maybeSingle()
                                  
                                  if (customerData && customerData.customer_type_id) {
                                    // Lấy discount từ bảng nhóm khách hàng
                                    const { data: customerTypeData } = await supabase
                                      .from('nhóm khách hàng')
                                      .select('discount')
                                      .eq('customer_type_id', customerData.customer_type_id)
                                      .maybeSingle()
                                    
                                    if (customerTypeData && customerTypeData.discount != null) {
                                      discount = Number(customerTypeData.discount)
                                    }
                                  }
                                }
                                setCheckoutDiscount(discount)
                              } catch (err) {
                                console.error('Error fetching customer discount for checkout:', err)
                                setCheckoutDiscount(null)
                              }
                            }
                            
                            setCheckoutModalOpen(true)
                          }}
                        >
                          Check-out
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <button 
                      className="status-button"
                      style={{ backgroundColor: getStatusColor(selectedBooking.status) }}
                    >
                      {selectedBooking.statusLabel}
                    </button>
                    {isCheckedOut(selectedBooking.statusLabel) && (
                      <button
                        className="status-button"
                        style={{ 
                          backgroundColor: '#3b82f6',
                          marginLeft: '0.5rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem'
                        }}
                        onClick={handleExportInvoice}
                      >
                        <FileText size={16} />
                        Xuất hóa đơn
                      </button>
                    )}
                  </>
                )}
                <button className="close-button" onClick={() => {
                  setIsDetailOpen(false)
                  setCustomerDiscount(null)
                }}>
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="booking-detail-content">
              {/* Thông tin chung */}
              <div className="detail-section">
                <h3 className="section-title">Thông tin chung</h3>
                <div className="info-grid">
                  <div className="info-item">
                    <span className="info-label">Mã booking:</span>
                    <span className="info-value">{selectedBooking.id}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Khách hàng:</span>
                    <span className="info-value">{selectedBooking.customerName}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Thời gian dự kiến:</span>
                    <span className="info-value">
                      {formatTime(selectedBooking.checkin)} - {formatTime(selectedBooking.checkout)} | {formatDate(selectedBooking.checkin)}
                    </span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Thông tin khách hàng:</span>
                    <span className="info-value">
                      <Phone size={14} style={{ marginRight: '4px', display: 'inline-block', verticalAlign: 'middle' }} />
                      {selectedBooking.customerPhone || '-'}
                    </span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Thời gian thực tế:</span>
                    <span className="info-value">
                      {(selectedBooking.actualCheckinTime || actualCheckinTimes[selectedBooking.id]) ? (
                        getElapsedTime(selectedBooking.actualCheckinTime || actualCheckinTimes[selectedBooking.id], selectedBooking.id)
                      ) : '-'}
                    </span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Nguồn khách:</span>
                    <span className="info-value">{selectedBooking.customerSourceName || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Danh sách không gian */}
              <div className="detail-section">
                <div 
                  className="section-header-collapsible"
                  onClick={() => setSpaceListExpanded(!spaceListExpanded)}
                >
                  <h3 className="section-title">Danh sách không gian</h3>
                  {spaceListExpanded ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
                </div>
                {spaceListExpanded && (
                  <div className="detail-table-container">
                    <table className="detail-table">
                      <thead style={{ background: '#e2e8f0' }}>
                        <tr>
                          <th style={{ color: '#111827', fontWeight: 700 }}>STT</th>
                          <th style={{ color: '#111827', fontWeight: 700 }}>Mã không gian</th>
                          <th style={{ color: '#111827', fontWeight: 700 }}>Loại không gian</th>
                          <th style={{ color: '#111827', fontWeight: 700 }}>Đơn giá</th>
                          <th style={{ color: '#111827', fontWeight: 700 }}>Thành tiền</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingSpaces ? (
                          <tr>
                            <td colSpan={5} className="empty-state">
                              <div className="empty-state-content">
                                <span>Đang tải...</span>
                  </div>
                </td>
              </tr>
                        ) : spaceDetails.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="empty-state">
                              <div className="empty-state-content">
                                <div className="empty-icon">📦</div>
                                <span>Trống</span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          spaceDetails.map((detail) => (
                            <tr key={detail.stt}>
                              <td>{detail.stt}</td>
                              <td>{detail.spaceId}</td>
                              <td>{detail.spaceTypeName}</td>
                              <td>{formatCurrency(detail.unitPrice)} ₫</td>
                              <td>{formatCurrency(detail.price)} ₫</td>
                            </tr>
                          ))
                        )}
          </tbody>
        </table>
      </div>
                )}
    </div>

              {/* Dịch vụ sử dụng */}
              <div className="detail-section">
                <div 
                  className="section-header-collapsible"
                  onClick={() => setServiceListExpanded(!serviceListExpanded)}
                >
                  <h3 className="section-title">Dịch vụ sử dụng</h3>
                  {serviceListExpanded ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
                </div>
                {serviceListExpanded && (
                  <div className="detail-table-container">
                    <table className="detail-table">
                      <thead style={{ background: '#e2e8f0' }}>
                        <tr>
                          <th style={{ color: '#111827', fontWeight: 700 }}>STT</th>
                          <th style={{ color: '#111827', fontWeight: 700 }}>Sản phẩm/Dịch vụ</th>
                          <th style={{ color: '#111827', fontWeight: 700 }}>Đơn vị tính</th>
                          <th style={{ color: '#111827', fontWeight: 700 }}>Số lượng</th>
                          <th style={{ color: '#111827', fontWeight: 700 }}>Giá sản phẩm</th>
                          <th style={{ color: '#111827', fontWeight: 700 }}>Thành tiền</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingServices ? (
                          <tr>
                            <td colSpan={6} className="empty-state">
                              <div className="empty-state-content">
                                <span>Đang tải...</span>
                              </div>
                            </td>
                          </tr>
                        ) : serviceDetails.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="empty-state">
                              <div className="empty-state-content">
                                <div className="empty-icon">📦</div>
                                <span>Trống</span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          serviceDetails.map((detail) => (
                            <tr key={detail.stt}>
                              <td>{detail.stt}</td>
                              <td>{detail.serviceName}</td>
                              <td>{detail.unit}</td>
                              <td>{detail.quantity}</td>
                              <td>{formatCurrency(detail.unitPrice)} ₫</td>
                              <td>{formatCurrency(detail.totalPrice)} ₫</td>
                            </tr>
                          ))
                        )}
                        {/* Nút Thêm dịch vụ luôn hiển thị */}
                        <tr>
                          <td colSpan={6} style={{ padding: '1rem', textAlign: 'center', borderTop: serviceDetails.length > 0 ? '2px solid #e5e7eb' : 'none' }}>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleOpenAddServiceModal()
                              }}
                              style={{
                                padding: '0.75rem 1.5rem',
                                background: '#3b82f6',
                                color: 'white',
                                border: 'none',
                                borderRadius: '8px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                fontSize: '0.875rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                margin: '0 auto'
                              }}
                            >
                              <Plus size={18} />
                              Thêm dịch vụ
                            </button>
                          </td>
                        </tr>
          </tbody>
        </table>
      </div>
                )}
    </div>

              {/* Tổng tiền */}
              <div className="detail-section">
                <h3 className="section-title">Tổng tiền</h3>
                <div className="total-info">
                  {(() => {
                    // Tính tổng thành tiền từ danh sách không gian
                    const totalSpacePrice = spaceDetails.reduce((sum, detail) => sum + detail.price, 0)
                    // Tính tổng thành tiền từ danh sách dịch vụ
                    const totalServicePrice = serviceDetails.reduce((sum, detail) => sum + detail.totalPrice, 0)
                    // Tổng tiền trước giảm giá = tổng không gian + tổng dịch vụ
                    const subtotal = totalSpacePrice + totalServicePrice
                    
                    // Tính giảm giá nếu có
                    let discountAmount = 0
                    let finalAmount = subtotal
                    if (customerDiscount != null && customerDiscount > 0) {
                      discountAmount = Math.round(subtotal * customerDiscount / 100)
                      finalAmount = subtotal - discountAmount
                    }
                    
                    return (
                      <>
                        <div className="total-item">
                          <span className="total-label">Tổng tiền:</span>
                          <span className="total-value">{formatCurrency(subtotal)} ₫</span>
                        </div>
                        {customerDiscount != null && customerDiscount > 0 && (
                          <div className="total-item">
                            <span className="total-label">Giảm giá ({customerDiscount}%):</span>
                            <span className="total-value" style={{ color: '#10b981' }}>
                              -{formatCurrency(discountAmount)} ₫
                            </span>
                          </div>
                        )}
                        <div className="total-item" style={{ borderTop: '1px solid #e5e7eb', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
                          <span className="total-label" style={{ fontWeight: 600 }}>Thành tiền:</span>
                          <span className="total-value" style={{ fontWeight: 700, fontSize: '1.125rem', color: '#10b981' }}>
                            {formatCurrency(finalAmount)} ₫
                          </span>
                        </div>
                      </>
                    )
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModalOpen && selectedBooking && (
        <div className="modal-overlay" onClick={() => setConfirmModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)', color: 'white', padding: '1rem 1.5rem', borderTopLeftRadius: '12px', borderTopRightRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>
                {confirmModalType === 'checkin' 
                  ? 'Xác nhận check-in' 
                  : 'Xác nhận trạng thái booking'}
              </h2>
              <button className="close-btn" onClick={() => setConfirmModalOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.5rem' }}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: '1.5rem' }}>
              {confirmModalType === 'checkin' ? (
                <p style={{ margin: 0, color: '#374151', lineHeight: 1.5 }}>
                  Xác nhận check-in cho khách hàng <strong>{selectedBooking.customerName}</strong>?
                </p>
              ) : confirmModalType === 'noshow' ? (
                <p style={{ margin: 0, color: '#374151', lineHeight: 1.5 }}>
                  Xác nhận cập nhật trạng thái booking thành <strong>No show</strong>?
                </p>
              ) : (
                <p style={{ margin: 0, color: '#374151', lineHeight: 1.5 }}>
                  Xác nhận cập nhật trạng thái booking thành <strong>Đã hủy</strong>?
                </p>
              )}
            </div>
            <div className="modal-actions" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', padding: '1rem 1.5rem', borderTop: '1px solid #e5e7eb' }}>
              <button 
                className="btn-cancel" 
                onClick={() => setConfirmModalOpen(false)}
                style={{ padding: '0.75rem 1.5rem', border: '2px solid #e5e7eb', background: 'white', color: '#6b7280', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
              >
                Hủy
              </button>
              <button 
                className="btn-submit" 
                onClick={async () => {
                  if (!selectedBooking) return
                  
                  if (confirmModalType === 'checkin') {
                    await updateBookingStatus(selectedBooking.id, 'Đang sử dụng', true)
                  } else if (confirmModalType === 'noshow') {
                    await updateBookingStatus(selectedBooking.id, 'No show', false)
                  } else if (confirmModalType === 'cancelled') {
                    await updateBookingStatus(selectedBooking.id, 'Đã hủy', false)
                  }
                }}
                disabled={updatingStatus}
                style={{ padding: '0.75rem 1.5rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: updatingStatus ? 'not-allowed' : 'pointer', transition: 'all 0.2s', opacity: updatingStatus ? 0.6 : 1 }}
              >
                {updatingStatus ? 'Đang xử lý...' : 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Service Modal */}
      {addServiceModalOpen && (
        <div className="modal-overlay" onClick={() => setAddServiceModalOpen(false)}>
          <div 
            className="modal-content" 
            onClick={(e) => e.stopPropagation()} 
            style={{ 
              width: '70%', 
              maxWidth: '1200px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div className="modal-header" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)', color: 'white', padding: '1rem 1.5rem', borderTopLeftRadius: '12px', borderTopRightRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Chọn dịch vụ</h2>
              <button className="close-btn" onClick={() => setAddServiceModalOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.5rem' }}>
                <X size={20} />
              </button>
            </div>
            
            <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto' }}>
              {loadingServicesForModal ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                  <span>Đang tải danh sách dịch vụ...</span>
                </div>
              ) : (
                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', 
                  gap: '1rem' 
                }}>
                  {availableServices.map((service: any) => {
                    const serviceId = String(service.service_id)
                    const quantity = selectedServiceQuantities[serviceId] || 0
                    return (
                      <div
                        key={serviceId}
                        style={{
                          border: '2px solid #d1d5db',
                          borderRadius: '12px',
                          padding: '1rem',
                          background: quantity > 0 ? '#f0f9ff' : 'white',
                          transition: 'all 0.2s',
                          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
                        }}
                      >
                        <div style={{ marginBottom: '0.75rem' }}>
                          <h4 style={{ margin: 0, marginBottom: '0.25rem', fontSize: '1rem', fontWeight: 600, color: '#374151' }}>
                            {service.service_name}
                          </h4>
                          <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                            Đơn vị: {service.unit}
                          </div>
                          <div style={{ fontSize: '0.875rem', color: '#6b7280', marginTop: '0.25rem' }}>
                            Giá: {formatCurrency(Number(service.unit_price || 0))} ₫
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <button
                            onClick={() => updateServiceQuantity(serviceId, -1)}
                            disabled={quantity === 0}
                            style={{
                              padding: '0.5rem',
                              border: '1px solid #d1d5db',
                              borderRadius: '6px',
                              background: quantity === 0 ? '#f3f4f6' : 'white',
                              cursor: quantity === 0 ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: quantity === 0 ? '#9ca3af' : '#374151'
                            }}
                          >
                            <Minus size={16} />
                          </button>
                          <input
                            type="number"
                            value={quantity}
                            onChange={(e) => handleSetServiceQuantityForAdd(serviceId, e.target.value)}
                            min="0"
                            max={service.inventory != null ? Number(service.inventory) : undefined}
                            style={{
                              width: '4rem',
                              padding: '0.5rem',
                              border: serviceQuantityErrors[serviceId] ? '1px solid #ef4444' : '1px solid #d1d5db',
                              borderRadius: '6px',
                              fontSize: '1rem',
                              fontWeight: 600,
                              textAlign: 'center',
                              color: '#374151'
                            }}
                          />
                          <button
                            onClick={() => updateServiceQuantity(serviceId, 1)}
                            disabled={service.inventory != null && quantity >= Number(service.inventory)}
                            style={{
                              padding: '0.5rem',
                              border: '1px solid #d1d5db',
                              borderRadius: '6px',
                              background: (service.inventory != null && quantity >= Number(service.inventory)) ? '#f3f4f6' : 'white',
                              cursor: (service.inventory != null && quantity >= Number(service.inventory)) ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: (service.inventory != null && quantity >= Number(service.inventory)) ? '#9ca3af' : '#374151'
                            }}
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                        {serviceQuantityErrors[serviceId] && (
                          <div style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: '0.25rem' }}>
                            {serviceQuantityErrors[serviceId]}
                          </div>
                        )}
                        {!serviceQuantityErrors[serviceId] && service.inventory != null && (
                          <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.25rem' }}>
                            Tồn kho: {Number(service.inventory).toLocaleString('vi-VN')}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="modal-actions" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', padding: '1rem 1.5rem', borderTop: '1px solid #e5e7eb' }}>
              <button 
                className="btn-cancel" 
                onClick={() => {
                  setAddServiceModalOpen(false)
                  setSelectedServiceQuantities({})
                  setServiceQuantityErrors({})
                }}
                style={{ padding: '0.75rem 1.5rem', border: '2px solid #e5e7eb', background: 'white', color: '#6b7280', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
              >
                Hủy
              </button>
              <button 
                className="btn-submit" 
                onClick={handleConfirmAddServices}
                disabled={addingServices || Object.keys(selectedServiceQuantities).filter(id => selectedServiceQuantities[id] > 0).length === 0}
                style={{ padding: '0.75rem 1.5rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: addingServices ? 'not-allowed' : 'pointer', transition: 'all 0.2s', opacity: addingServices ? 0.6 : 1 }}
              >
                {addingServices ? 'Đang xử lý...' : 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutModalOpen && selectedBooking && (
        <div className="modal-overlay" onClick={() => {
          setCheckoutModalOpen(false)
          setCheckoutDiscount(null)
        }}>
          <div 
            className="modal-content" 
            onClick={(e) => e.stopPropagation()} 
            style={{ 
              width: '70%', 
              maxWidth: '1200px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div className="modal-header" style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', padding: '1rem 1.5rem', borderTopLeftRadius: '12px', borderTopRightRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Xác nhận check-out và thanh toán</h2>
              <button className="close-btn" onClick={() => {
                setCheckoutModalOpen(false)
                setCheckoutDiscount(null)
              }} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.5rem' }}>
                <X size={20} />
              </button>
            </div>
            
            <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto' }}>
              {/* Phương thức thanh toán */}
              <div style={{ marginBottom: '2rem' }}>
                <label htmlFor="paymentMethod" style={{ display: 'block', marginBottom: '0.75rem', fontWeight: 600, color: '#374151', fontSize: '1rem' }}>
                  Chọn phương thức thanh toán:
                </label>
                <select
                  id="paymentMethod"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '8px',
                    fontSize: '1rem',
                    backgroundColor: 'white',
                    cursor: 'pointer'
                  }}
                >
                  <option value="">-- Chọn phương thức thanh toán --</option>
                  <option value="Tiền mặt">Tiền mặt</option>
                  <option value="Chuyển khoản">Chuyển khoản</option>
                  <option value="Thẻ tín dụng">Thẻ tín dụng</option>
                  <option value="Thẻ ghi nợ">Thẻ ghi nợ</option>
                  <option value="Ví điện tử">Ví điện tử</option>
                </select>
              </div>

              {/* Danh sách không gian */}
              <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.125rem', fontWeight: 600, color: '#374151' }}>Danh sách không gian</h3>
                <div className="detail-table-container">
                  <table className="detail-table">
                    <thead>
                      <tr>
                        <th>STT</th>
                        <th>Mã không gian</th>
                        <th>Loại không gian</th>
                        <th>Đơn giá</th>
                        <th>Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingSpaces ? (
                        <tr>
                          <td colSpan={5} className="empty-state">
                            <div className="empty-state-content">
                              <span>Đang tải...</span>
                            </div>
                          </td>
                        </tr>
                      ) : spaceDetails.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="empty-state">
                            <div className="empty-state-content">
                              <div className="empty-icon">📦</div>
                              <span>Trống</span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        spaceDetails.map((detail) => (
                          <tr key={detail.stt}>
                            <td>{detail.stt}</td>
                            <td>{detail.spaceId}</td>
                            <td>{detail.spaceTypeName}</td>
                            <td>{formatCurrency(detail.unitPrice)} ₫</td>
                            <td>{formatCurrency(detail.price)} ₫</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Dịch vụ sử dụng */}
              <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.125rem', fontWeight: 600, color: '#374151' }}>Dịch vụ sử dụng</h3>
                <div className="detail-table-container">
                  <table className="detail-table">
                    <thead>
                      <tr>
                        <th>STT</th>
                        <th>Sản phẩm/Dịch vụ</th>
                        <th>Đơn vị tính</th>
                        <th>Số lượng</th>
                        <th>Giá sản phẩm</th>
                        <th>Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingServices ? (
                        <tr>
                          <td colSpan={6} className="empty-state">
                            <div className="empty-state-content">
                              <span>Đang tải...</span>
                            </div>
                          </td>
                        </tr>
                      ) : serviceDetails.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="empty-state">
                            <div className="empty-state-content">
                              <div className="empty-icon">📦</div>
                              <span>Trống</span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        serviceDetails.map((detail) => (
                          <tr key={detail.stt}>
                            <td>{detail.stt}</td>
                            <td>{detail.serviceName}</td>
                            <td>{detail.unit}</td>
                            <td>{detail.quantity}</td>
                            <td>{formatCurrency(detail.unitPrice)} ₫</td>
                            <td>{formatCurrency(detail.totalPrice)} ₫</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tổng tiền */}
              <div style={{ 
                padding: '1.5rem', 
                background: '#f8fafc', 
                borderRadius: '8px', 
                border: '1px solid #e2e8f0'
              }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.125rem', fontWeight: 600, color: '#374151' }}>Tổng tiền</h3>
                <div className="total-info">
                  {(() => {
                    const totalSpacePrice = spaceDetails.reduce((sum, detail) => sum + detail.price, 0)
                    const totalServicePrice = serviceDetails.reduce((sum, detail) => sum + detail.totalPrice, 0)
                    // Tổng tiền trước giảm giá
                    const subtotal = totalSpacePrice + totalServicePrice
                    
                    // Tính giảm giá nếu có
                    let discountAmount = 0
                    let finalAmount = subtotal
                    if (checkoutDiscount != null && checkoutDiscount > 0) {
                      discountAmount = Math.round(subtotal * checkoutDiscount / 100)
                      finalAmount = subtotal - discountAmount
                    }
                    
                    return (
                      <>
                        <div className="total-item">
                          <span className="total-label">Tổng tiền:</span>
                          <span className="total-value">{formatCurrency(subtotal)} ₫</span>
                        </div>
                        {checkoutDiscount != null && checkoutDiscount > 0 && (
                          <div className="total-item">
                            <span className="total-label">Giảm giá ({checkoutDiscount}%):</span>
                            <span className="total-value" style={{ color: '#10b981' }}>
                              -{formatCurrency(discountAmount)} ₫
                            </span>
                          </div>
                        )}
                        <div className="total-item" style={{ borderTop: '1px solid #e5e7eb', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
                          <span className="total-label" style={{ fontWeight: 600 }}>Thành tiền:</span>
                          <span className="total-value" style={{ fontWeight: 700, fontSize: '1.125rem', color: '#10b981' }}>
                            {formatCurrency(finalAmount)} ₫
                          </span>
                        </div>
                      </>
                    )
                  })()}
                </div>
              </div>
            </div>

            <div className="modal-actions" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', padding: '1rem 1.5rem', borderTop: '1px solid #e5e7eb' }}>
              <button 
                className="btn-cancel" 
                onClick={() => {
                  setCheckoutModalOpen(false)
                  setPaymentMethod('')
                  setCheckoutDiscount(null)
                }}
                style={{ padding: '0.75rem 1.5rem', border: '2px solid #e5e7eb', background: 'white', color: '#6b7280', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
              >
                Hủy
              </button>
              <button 
                className="btn-submit" 
                onClick={handleCheckout}
                disabled={processingCheckout || !paymentMethod.trim()}
                style={{ 
                  padding: '0.75rem 2rem', 
                  background: '#10b981', 
                  color: 'white', 
                  border: 'none', 
                  borderRadius: '8px', 
                  fontWeight: 600, 
                  cursor: processingCheckout || !paymentMethod.trim() ? 'not-allowed' : 'pointer', 
                  transition: 'all 0.2s', 
                  opacity: processingCheckout || !paymentMethod.trim() ? 0.6 : 1,
                  fontSize: '1rem'
                }}
              >
                {processingCheckout ? 'Đang xử lý...' : 'Thanh toán và check-out'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Booking Modal */}
      {createBookingModalOpen && (
        <div className="modal-overlay" onClick={() => setCreateBookingModalOpen(false)}>
          <div 
            className="modal-content" 
            onClick={(e) => e.stopPropagation()} 
            style={{ 
              width: '50%', 
              maxWidth: '1400px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div className="modal-header" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)', color: 'white', padding: '1rem 1.5rem', borderTopLeftRadius: '12px', borderTopRightRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 600 }}>Thêm mới đặt chỗ</h2>
              <button className="close-btn" onClick={() => setCreateBookingModalOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.5rem' }}>
                <X size={20} />
              </button>
            </div>
            
            <div style={{ flex: 1, padding: '2rem', overflowY: 'auto', borderTop: '1px solid #e5e7eb' }}>
              {/* Thông tin khách hàng */}
              <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.125rem', fontWeight: 600, color: '#374151' }}>Thông tin khách hàng</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  {/* Customer Dropdown */}
                  <div style={{ position: 'relative' }} ref={customerDropdownRef}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: '#374151' }}>Khách hàng:</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        value={customerSearchTerm}
                        onChange={(e) => {
                          setCustomerSearchTerm(e.target.value)
                          setCustomerDropdownOpen(true)
                        }}
                        onFocus={() => setCustomerDropdownOpen(true)}
                        placeholder="Nhập mã, sđt khách để tìm kiếm..."
                        style={{
                          width: '100%',
                          padding: '0.75rem',
                          paddingRight: '2.5rem',
                          border: '1px solid #d1d5db',
                          borderRadius: '8px',
                          fontSize: '1rem'
                        }}
                      />
                      <Search size={18} style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#6b7280', pointerEvents: 'none' }} />
                      {customerDropdownOpen && (
                        <div style={{
                          position: 'absolute',
                          top: '100%',
                          left: 0,
                          right: 0,
                          marginTop: '0.25rem',
                          background: 'white',
                          border: '1px solid #d1d5db',
                          borderRadius: '8px',
                          boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                          maxHeight: '300px',
                          overflowY: 'auto',
                          zIndex: 1000
                        }}>
                          {loadingCustomers ? (
                            <div style={{ padding: '1rem', textAlign: 'center', color: '#6b7280' }}>Đang tải...</div>
                          ) : (
                            <>
                              {customers
                                .filter(c => {
                                  const searchLower = customerSearchTerm.toLowerCase()
                                  return searchLower === '' || 
                                    (c.customer_name || '').toLowerCase().includes(searchLower) ||
                                    (c.customer_phone || '').includes(searchLower) ||
                                    String(c.customer_id || '').includes(searchLower)
                                })
                                .slice(0, 20)
                                .map((customer) => (
                                  <div
                                    key={customer.customer_id}
                                    onClick={() => {
                                      setSelectedCustomerId(String(customer.customer_id))
                                      setCustomerSearchTerm(customer.customer_name || '')
                                      setCustomerDropdownOpen(false)
                                    }}
                                    style={{
                                      padding: '0.75rem 1rem',
                                      cursor: 'pointer',
                                      borderBottom: '1px solid #f3f4f6',
                                      transition: 'background 0.2s'
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.background = '#f9fafb'}
                                    onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
                                  >
                                    <div style={{ fontWeight: 600, marginBottom: '0.25rem', color: '#374151' }}>
                                      {customer.customer_name}
                                    </div>
                                    <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                                      SĐT: {customer.customer_phone || '-'}
                                    </div>
                                  </div>
                                ))}
                              <div
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setAddCustomerModalOpen(true)
                                  setCustomerDropdownOpen(false)
                                }}
                                style={{
                                  padding: '0.75rem 1rem',
                                  cursor: 'pointer',
                                  background: '#10b981',
                                  color: 'white',
                                  fontWeight: 600,
                                  textAlign: 'center',
                                  borderBottomLeftRadius: '8px',
                                  borderBottomRightRadius: '8px'
                                }}
                              >
                                + Thêm mới
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Customer Source Dropdown */}
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: '#374151' }}>Nguồn khách:</label>
                    <select
                      value={selectedCustomerSourceId}
                      onChange={(e) => setSelectedCustomerSourceId(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        border: '1px solid #d1d5db',
                        borderRadius: '8px',
                        fontSize: '1rem',
                        backgroundColor: 'white',
                        cursor: 'pointer'
                      }}
                    >
                      <option value="">-- Chọn nguồn khách --</option>
                      {customerSources.map((source) => (
                        <option key={source.customer_source_id} value={source.customer_source_id}>
                          {source.customer_source_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Thông tin booking */}
              <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ marginBottom: '1rem', fontSize: '1.125rem', fontWeight: 600, color: '#374151' }}>Thông tin booking</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '1rem', alignItems: 'end' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: '#374151' }}>Check-in:</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        readOnly
                        value={checkinDateTime ? new Date(checkinDateTime).toLocaleString('vi-VN', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        }).replace(',', '') : ''}
                        onClick={() => {
                          setTempCheckinDateTime(checkinDateTime)
                          setCheckinPickerOpen(true)
                        }}
                        placeholder="dd/mm/yyyy --:--"
                        style={{
                          width: '100%',
                          maxWidth: '250px',
                          padding: '0.75rem',
                          border: '1px solid #d1d5db',
                          borderRadius: '8px',
                          fontSize: '1rem',
                          cursor: 'pointer',
                          backgroundColor: 'white'
                        }}
                      />
                    </div>
                    {/* Modal với nút OK */}
                    {checkinPickerOpen && (
                      <div style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        zIndex: 1000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }} onClick={() => setCheckinPickerOpen(false)}>
                        <div style={{
                          backgroundColor: 'white',
                          padding: '1rem',
                          borderRadius: '8px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1rem',
                          minWidth: '300px'
                        }} onClick={(e) => e.stopPropagation()}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontWeight: 600 }}>Chọn thời gian Check-in</span>
                            <button onClick={() => setCheckinPickerOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                              <X size={20} />
                            </button>
                          </div>
                          <input
                            type="datetime-local"
                            value={tempCheckinDateTime}
                            onChange={(e) => setTempCheckinDateTime(e.target.value)}
                            onClick={(e) => {
                              // Mở date picker khi click vào input
                              ;(e.target as HTMLInputElement).showPicker?.()
                            }}
                            style={{
                              width: '100%',
                              padding: '0.75rem',
                              border: '2px solid #9ca3af',
                              borderRadius: '8px',
                              fontSize: '1rem',
                              cursor: 'pointer'
                            }}
                          />
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button
                              onClick={() => {
                                setCheckinPickerOpen(false)
                                setTempCheckinDateTime(checkinDateTime)
                              }}
                              style={{
                                padding: '0.5rem 1rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                background: 'white',
                                cursor: 'pointer',
                                fontSize: '0.875rem'
                              }}
                            >
                              Hủy
                            </button>
                            <button
                              onClick={async () => {
                                const newCheckin = tempCheckinDateTime
                                // Validate: check-out phải lớn hơn check-in
                                if (checkoutDateTime && newCheckin) {
                                  const checkinTime = new Date(newCheckin).getTime()
                                  const checkoutTime = new Date(checkoutDateTime).getTime()
                                  if (checkoutTime <= checkinTime) {
                                    alert('Thời gian check-out phải sau thời gian check-in')
                                    return
                                  }
                                }
                                setCheckinDateTime(newCheckin)
                                setCheckinPickerOpen(false)
                                // Nếu đã có checkout, tính lại số lượng còn trống
                                if (newCheckin && checkoutDateTime) {
                                  const availability = await calculateSpaceAvailability(newCheckin, checkoutDateTime)
                                  setSpaceTypeAvailability(availability)
                                }
                              }}
                              style={{
                                padding: '0.5rem 1rem',
                                border: 'none',
                                borderRadius: '6px',
                                background: '#3b82f6',
                                color: 'white',
                                cursor: 'pointer',
                                fontSize: '0.875rem',
                                fontWeight: 600
                              }}
                            >
                              OK
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'center', paddingBottom: '1.5rem', minWidth: '120px' }}>
                    {checkinDateTime && checkoutDateTime && new Date(checkoutDateTime).getTime() > new Date(checkinDateTime).getTime() ? (
                      (() => {
                        const hours = getHours(checkinDateTime, checkoutDateTime)
                        const h = Math.floor(hours)
                        const m = Math.round((hours - h) * 60)
                        return (
                          <div style={{ fontSize: '0.875rem', color: '#374151', fontWeight: 500 }}>
                            {h > 0 ? `${h}h ` : ''}{m > 0 ? `${m}p` : ''}
                          </div>
                        )
                      })()
                    ) : (
                      <div style={{ fontSize: '0.875rem', color: '#9ca3af' }}>--</div>
                    )}
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500, color: '#374151' }}>Check-out:</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        readOnly
                        value={checkoutDateTime ? new Date(checkoutDateTime).toLocaleString('vi-VN', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        }).replace(',', '') : ''}
                        onClick={() => {
                          setTempCheckoutDateTime(checkoutDateTime)
                          setCheckoutPickerOpen(true)
                        }}
                        placeholder="dd/mm/yyyy --:--"
                        style={{
                          width: '100%',
                          maxWidth: '250px',
                          padding: '0.75rem',
                          border: '1px solid #d1d5db',
                          borderRadius: '8px',
                          fontSize: '1rem',
                          cursor: 'pointer',
                          backgroundColor: 'white'
                        }}
                      />
                    </div>
                    {/* Modal với nút OK */}
                    {checkoutPickerOpen && (
                      <div style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        zIndex: 1000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }} onClick={() => setCheckoutPickerOpen(false)}>
                        <div style={{
                          backgroundColor: 'white',
                          padding: '1rem',
                          borderRadius: '8px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '1rem',
                          minWidth: '300px'
                        }} onClick={(e) => e.stopPropagation()}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontWeight: 600 }}>Chọn thời gian Check-out</span>
                            <button onClick={() => setCheckoutPickerOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                              <X size={20} />
                            </button>
                          </div>
                          <input
                            type="datetime-local"
                            value={tempCheckoutDateTime}
                            onChange={(e) => setTempCheckoutDateTime(e.target.value)}
                            onClick={(e) => {
                              // Mở date picker khi click vào input
                              ;(e.target as HTMLInputElement).showPicker?.()
                            }}
                            min={checkinDateTime || ''}
                            style={{
                              width: '100%',
                              padding: '0.75rem',
                              border: '2px solid #9ca3af',
                              borderRadius: '8px',
                              fontSize: '1rem',
                              cursor: 'pointer'
                            }}
                          />
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button
                              onClick={() => {
                                setCheckoutPickerOpen(false)
                                setTempCheckoutDateTime(checkoutDateTime)
                              }}
                              style={{
                                padding: '0.5rem 1rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '6px',
                                background: 'white',
                                cursor: 'pointer',
                                fontSize: '0.875rem'
                              }}
                            >
                              Hủy
                            </button>
                            <button
                              onClick={async () => {
                                const newCheckout = tempCheckoutDateTime
                                // Validate: check-out phải lớn hơn check-in
                                if (checkinDateTime && newCheckout) {
                                  const checkinTime = new Date(checkinDateTime).getTime()
                                  const checkoutTime = new Date(newCheckout).getTime()
                                  if (checkoutTime <= checkinTime) {
                                    alert('Thời gian check-out phải sau thời gian check-in')
                                    return
                                  }
                                }
                                setCheckoutDateTime(newCheckout)
                                setCheckoutPickerOpen(false)
                                // Nếu đã có checkin, tính lại số lượng còn trống
                                if (checkinDateTime && newCheckout) {
                                  const availability = await calculateSpaceAvailability(checkinDateTime, newCheckout)
                                  setSpaceTypeAvailability(availability)
                                }
                              }}
                              style={{
                                padding: '0.5rem 1rem',
                                border: 'none',
                                borderRadius: '6px',
                                background: '#3b82f6',
                                color: 'white',
                                cursor: 'pointer',
                                fontSize: '0.875rem',
                                fontWeight: 600
                              }}
                            >
                              OK
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'row', gap: '0.75rem', marginTop: '1.5rem' }}>
                  <button
                    onClick={handleOpenSpaceTypeModal}
                    style={{
                      padding: '0.75rem 1rem',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      background: 'white',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontWeight: 500,
                      color: '#374151',
                      fontSize: '0.875rem',
                      width: 'fit-content'
                    }}
                  >
                    <Plus size={16} />
                    Thêm không gian
                  </button>
                  <button
                    onClick={handleOpenCreateServiceModal}
                    style={{
                      padding: '0.75rem 1rem',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      background: 'white',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontWeight: 500,
                      color: '#374151',
                      fontSize: '0.875rem',
                      width: 'fit-content'
                    }}
                  >
                    <Plus size={16} />
                    Thêm dịch vụ
                  </button>
                </div>

                {/* Danh sách không gian đã chọn */}
                {selectedSpaces.length > 0 && (
                  <div style={{ marginTop: '1.5rem' }}>
                    <h4 style={{ marginBottom: '0.75rem', fontSize: '1rem', fontWeight: 600, color: '#374151' }}>Danh sách không gian:</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {selectedSpaces.map((space) => {
                        let numHours = 0
                        if (checkinDateTime && checkoutDateTime) {
                          // Chuyển đổi datetime-local thành ISO string để tính toán
                          const checkinISO = new Date(checkinDateTime).toISOString()
                          const checkoutISO = new Date(checkoutDateTime).toISOString()
                          numHours = getHours(checkinISO, checkoutISO)
                        }
                        const totalPrice = numHours > 0 ? Math.round(space.unitPrice * numHours) : 0
                        return (
                          <div key={space.spaceId} style={{
                            padding: '0.75rem',
                            border: '1px solid #e5e7eb',
                            borderRadius: '8px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: '#f9fafb'
                          }}>
                            <div>
                              <span style={{ fontWeight: 600 }}>{space.spaceId}</span> - {space.spaceTypeName} - {formatCurrency(space.unitPrice)} ₫/h
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                              <span style={{ fontWeight: 600, color: totalPrice > 0 ? '#1e293b' : '#94a3b8' }}>
                                {totalPrice > 0 ? `${formatCurrency(totalPrice)} ₫` : 'Chưa có thời gian'}
                              </span>
                              <button
                                onClick={() => handleRemoveSpace(space.spaceId)}
                                style={{
                                  padding: '0.25rem 0.5rem',
                                  border: '1px solid #ef4444',
                                  borderRadius: '4px',
                                  background: 'white',
                                  color: '#ef4444',
                                  cursor: 'pointer',
                                  fontSize: '0.875rem'
                                }}
                              >
                                Xóa
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Danh sách dịch vụ đã chọn */}
                {selectedServices.length > 0 && (
                  <div style={{ marginTop: '1.5rem' }}>
                    <h4 style={{ marginBottom: '0.75rem', fontSize: '1rem', fontWeight: 600, color: '#374151' }}>Danh sách dịch vụ:</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {selectedServices.map((service) => {
                        const totalPrice = service.unitPrice * service.quantity
                        return (
                          <div key={service.serviceId} style={{
                            padding: '0.75rem',
                            border: '1px solid #e5e7eb',
                            borderRadius: '8px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: '#f9fafb'
                          }}>
                            <div>
                              <span style={{ fontWeight: 600 }}>{service.serviceName}</span> - {service.unit} - {formatCurrency(service.unitPrice)} ₫ x {service.quantity}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                              <span>{formatCurrency(totalPrice)} ₫</span>
                              <button
                                onClick={() => handleRemoveService(service.serviceId)}
                                style={{
                                  padding: '0.25rem 0.5rem',
                                  border: '1px solid #ef4444',
                                  borderRadius: '4px',
                                  background: 'white',
                                  color: '#ef4444',
                                  cursor: 'pointer',
                                  fontSize: '0.875rem'
                                }}
                              >
                                Xóa
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Tổng tiền */}
                <div style={{ marginTop: '1.5rem', padding: '1rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600, fontSize: '1rem', color: '#10b981' }}>Tổng tiền:</span>
                    <span style={{ fontWeight: 700, fontSize: '1.25rem', color: '#10b981' }}>
                      {(() => {
                        const numHours = checkinDateTime && checkoutDateTime ? getHours(checkinDateTime, checkoutDateTime) : 0
                        const spaceTotal = selectedSpaces.reduce((sum, space) => sum + Math.round(space.unitPrice * numHours), 0)
                        const serviceTotal = selectedServices.reduce((sum, service) => sum + (service.unitPrice * service.quantity), 0)
                        return formatCurrency(spaceTotal + serviceTotal)
                      })()} ₫
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-actions" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', padding: '1rem 2rem', borderTop: '1px solid #e5e7eb' }}>
              <button 
                className="btn-cancel" 
                onClick={() => setCreateBookingModalOpen(false)}
                style={{ padding: '0.75rem 1.5rem', border: '2px solid #e5e7eb', background: 'white', color: '#6b7280', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
              >
                Hủy
              </button>
              <button 
                className="btn-submit" 
                onClick={handleCreateBooking}
                disabled={creatingBooking}
                style={{ 
                  padding: '0.75rem 2rem', 
                  background: '#3b82f6', 
                  color: 'white', 
                  border: 'none', 
                  borderRadius: '8px', 
                  fontWeight: 600, 
                  cursor: creatingBooking ? 'not-allowed' : 'pointer', 
                  transition: 'all 0.2s', 
                  opacity: creatingBooking ? 0.6 : 1,
                  fontSize: '1rem'
                }}
              >
                {creatingBooking ? 'Đang xử lý...' : 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Space Type Selection Modal */}
      {spaceTypeModalOpen && (
        <div className="modal-overlay" onClick={() => setSpaceTypeModalOpen(false)}>
          <div 
            className="modal-content" 
            onClick={(e) => e.stopPropagation()} 
            style={{ 
              width: '70%', 
              maxWidth: '1000px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div className="modal-header" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)', color: 'white', padding: '1rem 1.5rem', borderTopLeftRadius: '12px', borderTopRightRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Chọn loại không gian</h2>
              <button className="close-btn" onClick={() => setSpaceTypeModalOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.5rem' }}>
                <X size={20} />
              </button>
            </div>
            
            <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto' }}>
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', 
                gap: '1rem' 
              }}>
                {spaceTypes.map((type) => {
                  const typeId = String(type.space_type_id)
                  const availableCount = spaceTypeAvailability[typeId] ?? 0
                  const hasAvailable = availableCount > 0
                  
                  return (
                    <div
                      key={type.space_type_id}
                      onClick={() => {
                        if (hasAvailable) {
                          handleOpenSpaceModal(typeId)
                        } else {
                          alert('Không có không gian trống cho loại này trong khoảng thời gian đã chọn')
                        }
                      }}
                      style={{
                        border: `2px solid ${hasAvailable ? '#36d399' : '#f75555'}`,
                        borderRadius: '12px',
                        padding: '1.5rem',
                        background: hasAvailable 
                          ? 'linear-gradient(135deg, #d1fae5 0%, #bbf7d0 100%)' 
                          : 'linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)',
                        cursor: hasAvailable ? 'pointer' : 'not-allowed',
                        transition: 'all 0.2s',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
                        opacity: hasAvailable ? 1 : 0.7
                      }}
                      onMouseEnter={(e) => {
                        if (hasAvailable) {
                          e.currentTarget.style.transform = 'translateY(-2px)'
                          e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)'
                        }
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateY(0)'
                        e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)'
                      }}
                    >
                      <h4 style={{ margin: 0, marginBottom: '0.5rem', fontSize: '1rem', fontWeight: 600, color: hasAvailable ? '#047857' : '#dc2626' }}>
                        {type.space_name}
                      </h4>
                      <div style={{ fontSize: '0.875rem', color: hasAvailable ? '#059669' : '#991b1b', marginBottom: '0.5rem' }}>
                        Sức chứa: {type.capacity || '-'}
                      </div>
                      <div style={{ fontSize: '0.875rem', fontWeight: 600, color: hasAvailable ? '#047857' : '#dc2626' }}>
                        Còn trống: {availableCount} {availableCount === 0 ? '(Hết chỗ)' : ''}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Space Selection Modal */}
      {spaceModalOpen && (
        <div className="modal-overlay" onClick={() => setSpaceModalOpen(false)}>
          <div 
            className="modal-content" 
            onClick={(e) => e.stopPropagation()} 
            style={{ 
              width: '70%', 
              maxWidth: '1000px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div className="modal-header" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)', color: 'white', padding: '1rem 1.5rem', borderTopLeftRadius: '12px', borderTopRightRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Chọn không gian</h2>
              <button className="close-btn" onClick={() => setSpaceModalOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.5rem' }}>
                <X size={20} />
              </button>
            </div>
            
            <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto' }}>
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', 
                gap: '1rem' 
              }}>
                {availableSpaces.map((space) => {
                  const spaceType = spaceTypes.find(t => String(t.space_type_id) === selectedSpaceTypeId)
                  const unitPrice = spaceType ? Number(spaceType.unit_price_hourly || 0) : 0
                  const isSelected = selectedSpaces.some(s => s.spaceId === String(space.space_id))
                  
                  return (
                    <div
                      key={space.space_id}
                      onClick={() => {
                        if (!isSelected && spaceType) {
                          handleSelectSpace(String(space.space_id), selectedSpaceTypeId, spaceType.space_name || '', unitPrice)
                        }
                      }}
                      style={{
                        height: '100px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        borderRadius: '12px',
                        boxShadow: '0 2px 10px rgba(0,0,0,0.09)',
                        background: isSelected ? '#fee2e2' : 'linear-gradient(135deg,#d1fae5 0%,#bbf7d0 100%)',
                        color: isSelected ? '#dc2626' : '#047857',
                        fontWeight: 700,
                        fontSize: '1.1rem',
                        border: `3px solid ${isSelected ? '#f75555' : '#36d399'}`,
                        cursor: isSelected ? 'not-allowed' : 'pointer',
                        transition: 'transform .12s ease, box-shadow .12s ease',
                        paddingBottom: '0.5rem',
                        opacity: isSelected ? 0.6 : 1
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.transform = 'translateY(-3px) scale(1.02)'
                          e.currentTarget.style.boxShadow = '0 12px 28px rgba(0,0,0,0.15)'
                        }
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateY(0) scale(1)'
                        e.currentTarget.style.boxShadow = '0 2px 10px rgba(0,0,0,0.09)'
                      }}
                    >
                      {String(space.space_id)}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Service Selection Modal for Create Booking */}
      {createServiceModalOpen && (
        <div className="modal-overlay" onClick={() => setCreateServiceModalOpen(false)}>
          <div 
            className="modal-content" 
            onClick={(e) => e.stopPropagation()} 
            style={{ 
              width: '70%', 
              maxWidth: '1200px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div className="modal-header" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)', color: 'white', padding: '1rem 1.5rem', borderTopLeftRadius: '12px', borderTopRightRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Chọn dịch vụ</h2>
              <button className="close-btn" onClick={() => setCreateServiceModalOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.5rem' }}>
                <X size={20} />
              </button>
            </div>
            
            <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto' }}>
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', 
                gap: '1rem' 
              }}>
                {availableServicesForCreate.map((service) => {
                  const serviceId = String(service.service_id)
                  const quantity = serviceQuantities[serviceId] || 0
                  return (
                    <div
                      key={serviceId}
                      style={{
                        border: '2px solid #d1d5db',
                        borderRadius: '12px',
                        padding: '1rem',
                        background: quantity > 0 ? '#f0f9ff' : 'white',
                        transition: 'all 0.2s',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
                      }}
                    >
                      <div style={{ marginBottom: '0.75rem' }}>
                        <h4 style={{ margin: 0, marginBottom: '0.25rem', fontSize: '1rem', fontWeight: 600, color: '#374151' }}>
                          {service.service_name}
                        </h4>
                        <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                          Đơn vị: {service.unit}
                        </div>
                        <div style={{ fontSize: '0.875rem', color: '#6b7280', marginTop: '0.25rem' }}>
                          Giá: {formatCurrency(Number(service.unit_price || 0))} ₫
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <button
                          onClick={() => handleUpdateServiceQuantity(serviceId, -1)}
                          disabled={quantity === 0}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid #d1d5db',
                            borderRadius: '6px',
                            background: quantity === 0 ? '#f3f4f6' : 'white',
                            cursor: quantity === 0 ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: quantity === 0 ? '#9ca3af' : '#374151'
                          }}
                        >
                          <Minus size={16} />
                        </button>
                        <input
                          type="number"
                          value={quantity}
                          onChange={(e) => handleSetServiceQuantity(serviceId, e.target.value)}
                          min="0"
                          max={service.inventory != null ? Number(service.inventory) : undefined}
                          style={{
                            width: '4rem',
                            padding: '0.5rem',
                            border: serviceQuantityErrorsForCreate[serviceId] ? '1px solid #ef4444' : '1px solid #d1d5db',
                            borderRadius: '6px',
                            fontSize: '1rem',
                            fontWeight: 600,
                            textAlign: 'center',
                            color: '#374151'
                          }}
                        />
                        <button
                          onClick={() => handleUpdateServiceQuantity(serviceId, 1)}
                          disabled={service.inventory != null && quantity >= Number(service.inventory)}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid #d1d5db',
                            borderRadius: '6px',
                            background: (service.inventory != null && quantity >= Number(service.inventory)) ? '#f3f4f6' : 'white',
                            cursor: (service.inventory != null && quantity >= Number(service.inventory)) ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: (service.inventory != null && quantity >= Number(service.inventory)) ? '#9ca3af' : '#374151'
                          }}
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                      {serviceQuantityErrorsForCreate[serviceId] && (
                        <div style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: '0.25rem' }}>
                          {serviceQuantityErrorsForCreate[serviceId]}
                        </div>
                      )}
                      {!serviceQuantityErrorsForCreate[serviceId] && service.inventory != null && (
                        <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.25rem' }}>
                          Tồn kho: {Number(service.inventory).toLocaleString('vi-VN')}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="modal-actions" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', padding: '1rem 1.5rem', borderTop: '1px solid #e5e7eb' }}>
              <button 
                className="btn-cancel" 
                onClick={() => {
                  setCreateServiceModalOpen(false)
                  setServiceQuantities({})
                  setServiceQuantityErrorsForCreate({})
                }}
                style={{ padding: '0.75rem 1.5rem', border: '2px solid #e5e7eb', background: 'white', color: '#6b7280', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
              >
                Hủy
              </button>
              <button 
                className="btn-submit" 
                onClick={handleConfirmSelectServices}
                disabled={Object.keys(serviceQuantities).filter(id => serviceQuantities[id] > 0).length === 0}
                style={{ padding: '0.75rem 1.5rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s', opacity: Object.keys(serviceQuantities).filter(id => serviceQuantities[id] > 0).length === 0 ? 0.6 : 1 }}
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      <AddCustomerModal
        isOpen={addCustomerModalOpen}
        onClose={() => setAddCustomerModalOpen(false)}
        onSubmit={handleAddCustomer}
        title="Thêm khách hàng"
        submitLabel="Thêm khách hàng"
      />

      {/* Toast Notification */}
      <Toast 
        message={toastMessage}
        isVisible={showToast}
        onClose={handleToastClose}
      />
    </div>
  )
}

export default Bookings

