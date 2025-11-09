import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import styles from './Home.module.css'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../config/supabaseClient'

const Home = () => {
  const [revenueData, setRevenueData] = useState<Array<{ name: string; value: number }>>([
    { name: 'T2', value: 0 },
    { name: 'T3', value: 0 },
    { name: 'T4', value: 0 },
    { name: 'T5', value: 0 },
    { name: 'T6', value: 0 },
    { name: 'T7', value: 0 },
    { name: 'CN', value: 0 },
  ])

  const [occupancyData, setOccupancyData] = useState<Array<{ name: string; value: number }>>([])
  const [pieData, setPieData] = useState<Array<{ name: string; value: number }>>([])

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4']

  // Stats values
  const [revenueToday, setRevenueToday] = useState<number>(0)
  const [bookingsToday, setBookingsToday] = useState<number>(0)
  const [inUseCount, setInUseCount] = useState<number>(0)
  const [notCheckedInToday, setNotCheckedInToday] = useState<number>(0)
  const [occupancyPercent, setOccupancyPercent] = useState<number>(0)

  const todayRange = useMemo(() => {
    // Get VN local date parts and compute ISO range for timestamptz comparisons
    const tz = 'Asia/Ho_Chi_Minh'
    const now = new Date()
    const parts = new Intl.DateTimeFormat('vi-VN', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(now)
    const y = parts.find(p => p.type === 'year')?.value ?? '1970'
    const m = parts.find(p => p.type === 'month')?.value ?? '01'
    const d = parts.find(p => p.type === 'day')?.value ?? '01'
    const startLocal = new Date(`${y}-${m}-${d}T00:00:00`)
    const endLocal = new Date(`${y}-${m}-${d}T23:59:59.999`)
    // Convert the constructed local time (assumed local machine tz) to the target tz by offsetting via toLocaleString
    // For stability across environments, derive timestamps by formatting in target tz then new Date(...)
    const startIso = new Date(startLocal.toLocaleString('en-US', { timeZone: tz })).toISOString()
    const endIso = new Date(endLocal.toLocaleString('en-US', { timeZone: tz })).toISOString()
    return { startIso, endIso }
  }, [])

  useEffect(() => {
    const fetchStats = async () => {
      const { startIso, endIso } = todayRange

      // Revenue today from hóa đơn.total using `create_date`
      // Supports both timestamptz (range filter) and DATE (eq yyyy-mm-dd)
      let revenueResolved = false
      try {
        const { data, error } = await supabase
          .from('hóa đơn')
          .select('total, create_date')
          .gte('create_date', startIso)
          .lt('create_date', endIso)
        if (!error && Array.isArray(data)) {
          const sum = data.reduce((s: number, r: any) => s + Number(r.total || 0), 0)
          setRevenueToday(sum)
          revenueResolved = true
        }
      } catch (_) {}

      if (!revenueResolved) {
        // Fallback if `create_date` is DATE column
        const yyyyMmDd = startIso.slice(0, 10)
        const { data } = await supabase
          .from('hóa đơn')
          .select('total, create_date')
          .eq('create_date', yyyyMmDd)
        if (Array.isArray(data)) {
          const sum = data.reduce((s: number, r: any) => s + Number(r.total || 0), 0)
          setRevenueToday(sum)
          revenueResolved = true
        }
      }
      if (!revenueResolved) setRevenueToday(0)

      // Bookings today (checkin in today)
      const { count: bookingsTodayCount } = await supabase
        .from('đặt chỗ')
        .select('booking_id', { count: 'exact', head: true })
        .gte('checkin', startIso)
        .lt('checkin', endIso)
      setBookingsToday(bookingsTodayCount || 0)

      // In-use bookings (status contains variants)
      const { count: inUse } = await supabase
        .from('đặt chỗ')
        .select('booking_id', { count: 'exact', head: true })
        .or(
          [
            "booking_status.ilike.%đang sử dụng%",
            "booking_status.ilike.%dang su dung%",
            "booking_status.ilike.%đã check-in%",
            "booking_status.ilike.%da check-in%"
          ].join(',')
        )
      setInUseCount(inUse || 0)

      // Not checked-in today (status variants) within today range
      const { count: notInCount } = await supabase
        .from('đặt chỗ')
        .select('booking_id', { count: 'exact', head: true })
        .gte('checkin', startIso)
        .lt('checkin', endIso)
        .or(
          [
            "booking_status.ilike.%chưa check-in%",
            "booking_status.ilike.%chua check-in%"
          ].join(',')
        )
      setNotCheckedInToday(notInCount || 0)

      // Weekly revenue chart using create_date (Mon-Sun in VN tz)
      const tz = 'Asia/Ho_Chi_Minh'
      const now = new Date()
      // Compute Monday-based start of week for VN tz
      const vnNow = new Date(now.toLocaleString('en-US', { timeZone: tz }))
      const jsDay = vnNow.getDay() // 0 Sun .. 6 Sat
      const offsetToMonday = (jsDay === 0 ? -6 : 1 - jsDay)
      const startWeekLocal = new Date(vnNow)
      startWeekLocal.setDate(vnNow.getDate() + offsetToMonday)
      startWeekLocal.setHours(0, 0, 0, 0)
      const endWeekLocal = new Date(startWeekLocal)
      endWeekLocal.setDate(startWeekLocal.getDate() + 7)
      const weekStartIso = new Date(startWeekLocal.toLocaleString('en-US', { timeZone: tz })).toISOString()
      const weekEndIso = new Date(endWeekLocal.toLocaleString('en-US', { timeZone: tz })).toISOString()

      let weekData: any[] | null = null
      try {
        const { data, error } = await supabase
          .from('hóa đơn')
          .select('total, create_date')
          .gte('create_date', weekStartIso)
          .lt('create_date', weekEndIso)
        if (!error && Array.isArray(data)) weekData = data
      } catch (_) {}

      if (!weekData) {
        // fallback for DATE column: fetch all rows in week by or-ing each day
        const days: string[] = []
        for (let i = 0; i < 7; i++) {
          const d = new Date(startWeekLocal)
          d.setDate(startWeekLocal.getDate() + i)
          days.push(d.toISOString().slice(0, 10))
        }
        const { data } = await supabase
          .from('hóa đơn')
          .select('total, create_date')
          .in('create_date', days)
        if (Array.isArray(data)) weekData = data
      }

      if (weekData) {
        const buckets = [0, 0, 0, 0, 0, 0, 0] // Mon..Sun
        for (const row of weekData) {
          const dateVal = row.create_date
          const dt = new Date(new Date(dateVal).toLocaleString('en-US', { timeZone: tz }))
          // map to Mon..Sun index
          let idx = dt.getDay() - 1
          if (idx < 0) idx = 6 // Sunday
          buckets[idx] += Number(row.total || 0)
        }
        setRevenueData([
          { name: 'T2', value: buckets[0] },
          { name: 'T3', value: buckets[1] },
          { name: 'T4', value: buckets[2] },
          { name: 'T5', value: buckets[3] },
          { name: 'T6', value: buckets[4] },
          { name: 'T7', value: buckets[5] },
          { name: 'CN', value: buckets[6] },
        ])
      }

      // Occupancy percentage (in-use spaces / total spaces) + by type
      const { count: totalSpaces } = await supabase
        .from('không gian')
        .select('space_id', { count: 'exact', head: true })

      // Determine in-use by booking_status only (Đang sử dụng)
      let inUseSpaceIds: Set<string> = new Set()
      try {
        const { data: usingBookings } = await supabase
          .from('đặt chỗ')
          .select('booking_id')
          .or(["booking_status.ilike.%đang sử dụng%","booking_status.ilike.%dang su dung%"].join(','))
        if ((usingBookings || []).length > 0) {
          const ids = (usingBookings || []).map((b: any) => b.booking_id)
          const { data: bookedDetails } = await supabase
            .from('chi tiết đặt chỗ')
            .select('space_id, booking_id')
            .in('booking_id', ids)
          inUseSpaceIds = new Set<string>((bookedDetails || []).map((d: any) => String(d.space_id)))
        }
      } catch (_) {}

      const inUseSpaces = inUseSpaceIds.size
      const occ = totalSpaces && totalSpaces > 0 ? Math.round((inUseSpaces / totalSpaces) * 100) : 0
      setOccupancyPercent(Math.min(100, Math.max(0, occ)))

      // Occupancy by space type for chart
      const { data: types } = await supabase
        .from('loại không gian')
        .select('space_type_id, space_name')
      const { data: spacesAll } = await supabase
        .from('không gian')
        .select('space_id, space_type_id')

      const typeNameById: Record<string, string> = {}
      ;(types || []).forEach((t: any) => { typeNameById[String(t.space_type_id)] = t.space_name || String(t.space_type_id) })
      const typeTotals: Record<string, number> = {}
      const typeUsed: Record<string, number> = {}
      ;(spacesAll || []).forEach((s: any) => {
        const tid = String(s.space_type_id)
        typeTotals[tid] = (typeTotals[tid] || 0) + 1
        if (inUseSpaceIds.has(String(s.space_id))) {
          typeUsed[tid] = (typeUsed[tid] || 0) + 1
        }
      })

      const byType: Array<{ name: string; value: number }> = []
      Object.keys(typeTotals).forEach(tid => {
        const total = typeTotals[tid] || 0
        const used = typeUsed[tid] || 0
        const pct = total > 0 ? Math.round((used / total) * 100) : 0
        byType.push({ name: typeNameById[tid] || tid, value: pct })
      })
      byType.sort((a, b) => b.value - a.value)
      setOccupancyData(byType)

      // Fetch booking distribution by space type from chi tiết đặt chỗ
      try {
        // Lấy tất cả chi tiết đặt chỗ
        const { data: bookingDetails } = await supabase
          .from('chi tiết đặt chỗ')
          .select('space_id')
        
        if (bookingDetails && bookingDetails.length > 0) {
          const spaceIds = bookingDetails.map((d: any) => d.space_id)
          
          // Lấy thông tin không gian để có space_type_id
          const { data: spaces } = await supabase
            .from('không gian')
            .select('space_id, space_type_id')
            .in('space_id', spaceIds)
          
          // Đếm số lượng đặt chỗ theo từng loại không gian
          const bookingCountByType: Record<string, number> = {}
          const totalBookings = bookingDetails.length
          
          if (spaces) {
            spaces.forEach((space: any) => {
              const typeId = String(space.space_type_id)
              bookingCountByType[typeId] = (bookingCountByType[typeId] || 0) + 1
            })
          }
          
          // Lấy tên loại không gian
          const { data: spaceTypes } = await supabase
            .from('loại không gian')
            .select('space_type_id, space_name')
          
          const typeNameMap: Record<string, string> = {}
          if (spaceTypes) {
            spaceTypes.forEach((t: any) => {
              typeNameMap[String(t.space_type_id)] = t.space_name || String(t.space_type_id)
            })
          }
          
          // Tính phần trăm và tạo dữ liệu cho chart
          const distributionData: Array<{ name: string; value: number }> = []
          Object.keys(bookingCountByType).forEach(typeId => {
            const count = bookingCountByType[typeId]
            const percentage = totalBookings > 0 ? Math.round((count / totalBookings) * 100) : 0
            distributionData.push({
              name: typeNameMap[typeId] || typeId,
              value: percentage
            })
          })
          
          // Sắp xếp theo phần trăm giảm dần
          distributionData.sort((a, b) => b.value - a.value)
          setPieData(distributionData)
        } else {
          setPieData([])
        }
      } catch (error) {
        console.error('Error fetching booking distribution:', error)
        setPieData([])
      }
    }

    fetchStats()
    // Optionally refresh periodically
    const id = setInterval(fetchStats, 10000)
    return () => clearInterval(id)
  }, [todayRange])

  // Simple semicircle gauge component
  const Gauge = ({ percent }: { percent: number }) => {
    const r = 180
    const cx = 210
    const cy = 210
    const sx = cx - r
    const sy = cy
    const ex = cx + r
    const ey = cy
    const pathD = `M ${sx} ${sy} A ${r} ${r} 0 0 1 ${ex} ${ey}`
    const arcLength = Math.PI * r
    const clamped = Math.max(0, Math.min(100, percent))
    const progress = (clamped / 100) * arcLength
    return (
      <svg width={420} height={260} viewBox="0 0 420 260">
        <path d={pathD} stroke="#e5e7eb" strokeWidth={30} fill="none" strokeLinecap="round" />
        <path
          d={pathD}
          stroke="#8b5cf6"
          strokeWidth={30}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${progress} ${arcLength - progress}`}
        />
        <text x={210} y={195} textAnchor="middle" fontSize="48" fontWeight={700} fill="#111827">{clamped}%</text>
      </svg>
    )
  }

  const borderColors = ['#bfdbfe', '#bbf7d0', '#fde68a', '#ddd6fe']

  return (
    <div className={styles.home}>
      <h1 className={styles.pageTitle}>Dashboard</h1>
      
      {/* Stats Cards */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard} style={{ ['--borderColor' as any]: borderColors[0], ['--valueColor' as any]: '#3b82f6' }}>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>Doanh thu hôm nay</p>
            <p className={styles.statValue} style={{ color: '#3b82f6' }}>{revenueToday.toLocaleString('vi-VN')} ₫</p>
          </div>
        </div>

        <div className={styles.statCard} style={{ ['--borderColor' as any]: borderColors[1], ['--valueColor' as any]: '#10b981' }}>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>Đặt chỗ hôm nay</p>
            <p className={styles.statValue} style={{ color: '#10b981' }}>{bookingsToday}</p>
          </div>
        </div>

        <div className={styles.statCard} style={{ ['--borderColor' as any]: borderColors[2], ['--valueColor' as any]: '#f59e0b' }}>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>Khách hàng đang sử dụng</p>
            <p className={styles.statValue} style={{ color: '#f59e0b' }}>{inUseCount}</p>
          </div>
        </div>

        <div className={styles.statCard} style={{ ['--borderColor' as any]: borderColors[3], ['--valueColor' as any]: '#8b5cf6' }}>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>Khách hàng chưa check-in</p>
            <p className={styles.statValue} style={{ color: '#8b5cf6' }}>{notCheckedInToday}</p>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className={styles.chartsGrid}>
        {/* Revenue Chart */}
        <div className={styles.chartCard}>
          <h3 className={styles.chartTitle}>Doanh thu theo ngày (Tuần này)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={revenueData} margin={{ top: 20, right: 16, left: 24, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis width={84} tickMargin={8} tickFormatter={(v) => Number(v).toLocaleString('vi-VN')} />
              <Tooltip formatter={(value) => `${value.toLocaleString('vi-VN')} ₫`} />
              <Bar dataKey="value" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Occupancy Gauge */}
        <div className={styles.chartCard}>
          <h3 className={styles.chartTitle}>Tỷ lệ lấp đầy hiện tại</h3>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
            <Gauge percent={occupancyPercent} />
          </div>
        </div>

        {/* Space Occupancy */}
        <div className={styles.chartCard}>
          <h3 className={styles.chartTitle}>Tỷ lệ lấp đầy theo loại không gian</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={occupancyData} layout="vertical" margin={{ top: 12, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}`}/>
              <YAxis dataKey="name" type="category" width={190} tickMargin={10} tick={{ textAnchor: 'end' }} />
              <Tooltip formatter={(v) => `${v}%`} />
              <Bar dataKey="value" fill="#f59e0b" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Space Distribution */}
        <div className={styles.chartCard}>
          <h3 className={styles.chartTitle}>Tỷ lệ đặt chỗ theo loại không gian</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, value }) => `${name}: ${value}%`}
                outerRadius={100}
                innerRadius={60}
                fill="#8884d8"
                dataKey="value"
              >
                {pieData.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `${value}%`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

    </div>
  )
}

export default Home

