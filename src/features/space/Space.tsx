import { useState, useEffect, useRef } from 'react'
import { MapPin, Users, Clock, DollarSign, Plus, Edit, Trash2, X } from 'lucide-react'
import './Space.css'
import { supabase } from '../../config/supabaseClient'
import { useNavigate } from 'react-router-dom'
import Toast from '../../shared/components/Toast'

interface SpaceType {
  id: string
  name: string
  capacity: number
  pricePerHour: number
  amenities: string[]
  totalCount: number
  availableCount: number
  occupiedCount: number
  icon: string
  unit?: string
  code?: string
}

interface SpaceDetail {
  id: string
  name: string
  status: string
  statusId: number
}

const Space = () => {
  const navigate = useNavigate()
  const [selectedSpace, setSelectedSpace] = useState<SpaceType | null>(null)
  const [spaceTypes, setSpaceTypes] = useState<SpaceType[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [spacesByType, setSpacesByType] = useState<Record<string, SpaceDetail[]>>({})
  const [spacesLoadingTypeId, setSpacesLoadingTypeId] = useState<string | null>(null)
  const [spacesError, setSpacesError] = useState<string | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Add Type modal state
  const [isAddTypeOpen, setIsAddTypeOpen] = useState(false)
  const [savingType, setSavingType] = useState(false)
  const [typeIdInput, setTypeIdInput] = useState('')
  const [typeCodeInput, setTypeCodeInput] = useState('')
  const [typeNameInput, setTypeNameInput] = useState('')
  const [unitInput, setUnitInput] = useState('')
  const [capacityInput, setCapacityInput] = useState('')
  const [priceInput, setPriceInput] = useState('')

  // Edit Type modal state (reuse same inputs)
  const [isEditTypeOpen, setIsEditTypeOpen] = useState(false)
  const [editTargetType, setEditTargetType] = useState<SpaceType | null>(null)
  const [isDeleteTypeOpen, setIsDeleteTypeOpen] = useState(false)
  const [deleteTargetType, setDeleteTargetType] = useState<SpaceType | null>(null)

  // Utilities management state
  const [allUtilities, setAllUtilities] = useState<Array<{utility_id: number, utility_name: string}>>([])
  const [spaceTypeUtilities, setSpaceTypeUtilities] = useState<Array<{utility_id: number, utility_name: string}>>([])
  const [selectedUtilityId, setSelectedUtilityId] = useState<string>('')
  const [loadingUtilities, setLoadingUtilities] = useState(false)
  const [utilitySearchTerm, setUtilitySearchTerm] = useState('')
  const [utilityDropdownOpen, setUtilityDropdownOpen] = useState(false)
  const utilityDropdownRef = useRef<HTMLDivElement>(null)
  
  // Utilities state for Add Type modal
  const [addTypeUtilities, setAddTypeUtilities] = useState<Array<{utility_id: number, utility_name: string}>>([])
  const [addTypeSelectedUtilityId, setAddTypeSelectedUtilityId] = useState<string>('')
  const [addTypeUtilitySearchTerm, setAddTypeUtilitySearchTerm] = useState('')
  const [addTypeUtilityDropdownOpen, setAddTypeUtilityDropdownOpen] = useState(false)
  const addTypeUtilityDropdownRef = useRef<HTMLDivElement>(null)

  // Toast
  const [toastMessage, setToastMessage] = useState('')
  const [toastVisible, setToastVisible] = useState(false)
  const showToast = (m: string) => { setToastMessage(m); setToastVisible(true) }

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (utilityDropdownRef.current && !utilityDropdownRef.current.contains(event.target as Node)) {
        setUtilityDropdownOpen(false)
      }
      if (addTypeUtilityDropdownRef.current && !addTypeUtilityDropdownRef.current.contains(event.target as Node)) {
        setAddTypeUtilityDropdownOpen(false)
      }
    }

    if (utilityDropdownOpen || addTypeUtilityDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [utilityDropdownOpen, addTypeUtilityDropdownOpen])

  useEffect(() => {
    fetchSpaceTypes()
    fetchAllUtilities()
  }, [])

  const fetchAllUtilities = async () => {
    const candidates = ['tiện ích', 'Tiện ích', 'utilities', 'utility']
    for (const table of candidates) {
      const { data, error } = await supabase
        .from(table)
        .select('utility_id, utility_name')
        .order('utility_id', { ascending: true })
      
      if (!error && Array.isArray(data)) {
        setAllUtilities(data.map((r: any) => ({
          utility_id: Number(r.utility_id),
          utility_name: String(r.utility_name ?? '')
        })))
        return
      }
    }
  }

  const fetchSpaceTypeUtilities = async (spaceTypeId: string) => {
    setLoadingUtilities(true)
    const candidates = ['chi tiết tiện ích', 'Chi tiết tiện ích', 'utility_details', 'utility_detail']
    
    for (const table of candidates) {
      const { data, error } = await supabase
        .from(table)
        .select('utility_id')
        .eq('space_type_id', Number(spaceTypeId))
      
      if (!error && Array.isArray(data)) {
        const utilityIds = data.map((r: any) => Number(r.utility_id))
        
        // Lấy thông tin tiện ích từ bảng tiện ích
        const utilityCandidates = ['tiện ích', 'Tiện ích', 'utilities', 'utility']
        for (const utilTable of utilityCandidates) {
          const { data: utilData, error: utilError } = await supabase
            .from(utilTable)
            .select('utility_id, utility_name')
            .in('utility_id', utilityIds)
          
          if (!utilError && Array.isArray(utilData)) {
            setSpaceTypeUtilities(utilData.map((r: any) => ({
              utility_id: Number(r.utility_id),
              utility_name: String(r.utility_name ?? '')
            })))
            setLoadingUtilities(false)
            return
          }
        }
      }
    }
    setSpaceTypeUtilities([])
    setLoadingUtilities(false)
  }

  const handleAddUtilityToSpaceType = async (spaceTypeId: string, utilityId: number) => {
    const candidates = ['chi tiết tiện ích', 'Chi tiết tiện ích', 'utility_details', 'utility_detail']
    
    for (const table of candidates) {
      const { error } = await supabase
        .from(table)
        .insert([{
          utility_id: utilityId,
          space_type_id: Number(spaceTypeId)
        }])
      
      if (!error) {
        await fetchSpaceTypeUtilities(spaceTypeId)
        const utility = allUtilities.find(u => u.utility_id === utilityId)
        showToast(`Đã thêm tiện ích "${utility?.utility_name}"`)
        setSelectedUtilityId('')
        setUtilitySearchTerm('')
        setUtilityDropdownOpen(false)
        
        // Cập nhật amenities cho tất cả loại không gian
        const allSpaceTypeIds = spaceTypes.map(st => st.id)
        await fetchUtilitiesForAllSpaceTypes(allSpaceTypeIds)
        return
      }
    }
    alert('Không thể thêm tiện ích')
  }

  const handleRemoveUtilityFromSpaceType = async (spaceTypeId: string, utilityId: number) => {
    const candidates = ['chi tiết tiện ích', 'Chi tiết tiện ích', 'utility_details', 'utility_detail']
    
    for (const table of candidates) {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('utility_id', utilityId)
        .eq('space_type_id', Number(spaceTypeId))
      
      if (!error) {
        await fetchSpaceTypeUtilities(spaceTypeId)
        const utility = allUtilities.find(u => u.utility_id === utilityId)
        showToast(`Đã xóa tiện ích "${utility?.utility_name}"`)
        
        // Cập nhật amenities cho tất cả loại không gian
        const allSpaceTypeIds = spaceTypes.map(st => st.id)
        await fetchUtilitiesForAllSpaceTypes(allSpaceTypeIds)
        return
      }
    }
    alert('Không thể xóa tiện ích')
  }

  const fetchSpaceTypes = async () => {
    setLoading(true)
    setError(null)
    const candidates = ['loại không gian', 'space_types']
    for (const table of candidates) {
      const { data, error } = await supabase.from(table).select('space_type_id, space_name, capacity, unit_price_hourly, unit, space_type_code')
      if (!error && Array.isArray(data)) {
        const spaceTypesData = data.map((row: any) => ({
          id: String(row.space_type_id),
          name: row.space_name,
          capacity: Number(row.capacity ?? 0),
          pricePerHour: Number(row.unit_price_hourly ?? 0),
          amenities: [] as string[], // Sẽ được cập nhật từ bảng chi tiết tiện ích
          totalCount: 0,
          availableCount: 0,
          occupiedCount: 0,
          icon: '🏢', // Icon chung cho tất cả loại không gian
          unit: row.unit ?? '',
          code: row.space_type_code ?? ''
        }))
        
        setSpaceTypes(spaceTypesData)
        await updateCountsFromSpaces()
        
        // Fetch utilities cho tất cả loại không gian
        await fetchUtilitiesForAllSpaceTypes(spaceTypesData.map(st => st.id))
        
        setLoading(false)
        return
      }
    }
    setError('Không thể tải danh sách loại không gian');
    setSpaceTypes([])
    setLoading(false)
  }

  const fetchUtilitiesForAllSpaceTypes = async (spaceTypeIds: string[]) => {
    const candidates = ['chi tiết tiện ích', 'Chi tiết tiện ích', 'utility_details', 'utility_detail']
    
    for (const table of candidates) {
      const { data, error } = await supabase
        .from(table)
        .select('utility_id, space_type_id')
        .in('space_type_id', spaceTypeIds.map(id => Number(id)))
      
      if (!error && Array.isArray(data)) {
        // Group utilities by space_type_id
        const utilitiesBySpaceType: Record<string, number[]> = {}
        data.forEach((row: any) => {
          const spaceTypeId = String(row.space_type_id)
          if (!utilitiesBySpaceType[spaceTypeId]) {
            utilitiesBySpaceType[spaceTypeId] = []
          }
          utilitiesBySpaceType[spaceTypeId].push(Number(row.utility_id))
        })

        // Fetch utility names
        const allUtilityIds = Array.from(new Set(data.map((r: any) => Number(r.utility_id))))
        
        const utilityMap: Record<number, string> = {}
        
        if (allUtilityIds.length > 0) {
          const utilityCandidates = ['tiện ích', 'Tiện ích', 'utilities', 'utility']
          for (const utilTable of utilityCandidates) {
            const { data: utilData, error: utilError } = await supabase
              .from(utilTable)
              .select('utility_id, utility_name')
              .in('utility_id', allUtilityIds)
            
            if (!utilError && Array.isArray(utilData)) {
              utilData.forEach((r: any) => {
                utilityMap[Number(r.utility_id)] = String(r.utility_name ?? '')
              })
              break
            }
          }
        }

        // Update spaceTypes with actual utilities (always update, even if no utilities)
        setSpaceTypes(prev => prev.map(st => {
          const utilityIds = utilitiesBySpaceType[st.id] || []
          const utilityNames = utilityIds.map(id => utilityMap[id]).filter(Boolean)
          return {
            ...st,
            amenities: utilityNames
          }
        }))
        return
      }
    }
  }

  const updateCountsFromSpaces = async () => {
    // 1) Fetch all spaces with type
    const { data: spaces, error: spacesErr } = await supabase
      .from('không gian')
      .select('space_id, space_type_id')
    if (spacesErr || !Array.isArray(spaces)) return

    // 2) Get bookings with status 'Đang sử dụng' (case-insensitive, accent variants)
    const { data: usingBookings } = await supabase
      .from('đặt chỗ')
      .select('booking_id, booking_status')
      .or(["booking_status.ilike.%đang sử dụng%","booking_status.ilike.%dang su dung%"].join(','))

    let inUseSpaceIds = new Set<string>()
    if ((usingBookings || []).length > 0) {
      const ids = (usingBookings || []).map((b: any) => b.booking_id)
      const { data: details } = await supabase
        .from('chi tiết đặt chỗ')
        .select('space_id, booking_id')
        .in('booking_id', ids)
      inUseSpaceIds = new Set<string>((details || []).map((d: any) => String(d.space_id)))
    }

    // 3) Aggregate by space type based on 'Đang sử dụng' set
    const counts: Record<string, { total: number; available: number; occupied: number }> = {}
    spaces.forEach((r: any) => {
      const tid = String(r.space_type_id)
      if (!counts[tid]) counts[tid] = { total: 0, available: 0, occupied: 0 }
      counts[tid].total += 1
      if (inUseSpaceIds.has(String(r.space_id))) counts[tid].occupied += 1
    })
    Object.keys(counts).forEach(tid => {
      counts[tid].available = Math.max(0, counts[tid].total - counts[tid].occupied)
    })

    setSpaceTypes(prev => prev.map(st => ({
      ...st,
      totalCount: counts[st.id]?.total || 0,
      availableCount: counts[st.id]?.available || 0,
      occupiedCount: counts[st.id]?.occupied || 0,
    })))
  }

  const fetchSpacesByType = async (typeId: string) => {
    setSpacesLoadingTypeId(typeId)
    setSpacesError(null)

    // Lấy map trạng thái từ bảng 'trạng thái không gian'
    let statusMap: Record<string, string> = {}
    const { data: statusData, error: statusError } = await supabase.from('trạng thái không gian').select('space_status_id, space_status_name')
    if (!statusError && Array.isArray(statusData)) {
      statusData.forEach((row: any) => {
        statusMap[String(row.space_status_id)] = row.space_status_name
      })
    }

    // Ép kiểu về số nếu trường int - truy vấn cả số và chuỗi đề phòng DB có kiểu không đồng nhất
    const numericTypeId = Number(typeId)
    let spacesData: any[] = [];
    let spacesError = null

    // Thử INT
    let resp = await supabase
      .from('không gian')
      .select('space_id, space_type_id, space_status_id')
      .eq('space_type_id', numericTypeId)
    console.log('⚡ KHONG GIAN TRY NUM:', resp.data, resp.error, 'with space_type_id =', numericTypeId)
    if (Array.isArray(resp.data) && resp.data.length > 0) {
      spacesData = resp.data
      spacesError = resp.error
    } else {
      // Thử chuỗi (trường hợp DB này lưu kiểu TEXT/CHAR)
      resp = await supabase
        .from('không gian')
        .select('space_id, space_name, space_type_id, space_status_id')
        .eq('space_type_id', String(typeId))
      console.log('⚡ KHONG GIAN TRY STR:', resp.data, resp.error, 'with space_type_id =', String(typeId))
      spacesData = resp.data ?? [];
      spacesError = resp.error
    }
    if (!spacesError && Array.isArray(spacesData)) {
      setSpacesByType(prev => ({
        ...prev,
        [typeId]: spacesData.map((row: any) => ({
          id: String(row.space_id),
          name: row.space_name,
          status: statusMap[String(row.space_status_id)] || 'Không rõ',
          statusId: Number(row.space_status_id),
        }))
      }))
      setSpacesLoadingTypeId(null)
      return
    }
    setSpacesError('Không thể tải danh sách không gian')
    setSpacesLoadingTypeId(null)
  }

  const getOccupancyPercentage = (space: SpaceType) => {
    if (space.totalCount === 0) return 0
    return Math.round((space.occupiedCount / space.totalCount) * 100)
  }

  const totalSpaces = spaceTypes.reduce((sum, space) => sum + space.totalCount, 0)
  const totalAvailable = spaceTypes.reduce((sum, space) => sum + space.availableCount, 0)
  const totalOccupied = spaceTypes.reduce((sum, space) => sum + space.occupiedCount, 0)
  
  const availablePercentage = totalSpaces > 0 ? Math.round((totalAvailable / totalSpaces) * 100) : 0
  const occupiedPercentage = totalSpaces > 0 ? Math.round((totalOccupied / totalSpaces) * 100) : 0

  return (
    <div className="space">
      <div className="page-header">
        <h1 className="page-title">Quản lý Không gian</h1>
        <button className="btn-add-space-type" onClick={() => {
          setIsAddTypeOpen(true)
          setAddTypeUtilities([])
          setAddTypeSelectedUtilityId('')
          setAddTypeUtilitySearchTerm('')
          setAddTypeUtilityDropdownOpen(false)
        }}>
          <Plus className="btn-plus" size={22} />
          Thêm loại không gian
        </button>
      </div>

      {/* Overall Stats */}
      <div className="overall-stats">
        <div className="stat-card blue">
          <div className="stat-content">
            <p className="stat-label">Tổng số không gian</p>
            <p className="stat-value">{totalSpaces}</p>
          </div>
          <MapPin className="stat-icon" />
        </div>
        <div className="stat-card green">
          <div className="stat-content">
            <p className="stat-label">Đang trống</p>
            <p className="stat-value">{totalAvailable} <span style={{fontSize: '2rem', color: '#64748b', fontWeight: 500, marginLeft: '0.5rem'}}>({availablePercentage}%)</span></p>
          </div>
          <Users className="stat-icon" />
        </div>
        <div className="stat-card orange">
          <div className="stat-content">
            <p className="stat-label">Đang sử dụng</p>
            <p className="stat-value">{totalOccupied} <span style={{fontSize: '2rem', color: '#64748b', fontWeight: 500, marginLeft: '0.5rem'}}>({occupiedPercentage}%)</span></p>
          </div>
          <Clock className="stat-icon" />
        </div>
      </div>

      {/* Space Types Grid */}
      <div className="space-grid">
        {loading && <div className="no-results"><p>Đang tải loại không gian...</p></div>}
        {error && <div className="no-results"><p>{error}</p></div>}
        
        {spaceTypes.map((space) => (
          <div
            key={space.id}
            className="space-card"
            style={{cursor:'pointer'}}
            onClick={() => navigate(`/space/${space.id}`)}
          >
              <div className="space-header">
                <div className="space-title">
                  <span className="space-icon">{space.icon}</span>
                  <h3>{space.name}</h3>
                </div>
                <div className="space-actions">
                  <button className="icon-btn" onClick={(e) => { e.stopPropagation();
                    setEditTargetType(space)
                    setTypeIdInput(space.id)
                    setTypeCodeInput(space.code || '')
                    setTypeNameInput(space.name)
                    setUnitInput(space.unit || '')
                    setCapacityInput(String(space.capacity || ''))
                    setPriceInput(String(space.pricePerHour || ''))
                    setSelectedUtilityId('')
                    setUtilitySearchTerm('')
                    setUtilityDropdownOpen(false)
                    setIsEditTypeOpen(true)
                    fetchSpaceTypeUtilities(space.id)
                  }}>
                    <Edit />
                  </button>
                  <button className="icon-btn" onClick={(e) => { e.stopPropagation(); setDeleteTargetType(space); setIsDeleteTypeOpen(true) }}>
                    <Trash2 />
                  </button>
                </div>
              </div>
              <div className="space-stats-row">
                <div className="stat-item">
                  <p className="stat-label">Tổng số</p>
                  <p className="stat-value">{space.totalCount}</p>
                </div>
                <div className="stat-item">
                  <p className="stat-label">Đang trống</p>
                  <p className="stat-value success">{space.availableCount}</p>
                </div>
                <div className="stat-item">
                  <p className="stat-label">Đang dùng</p>
                  <p className="stat-value">{space.occupiedCount}</p>
                </div>
              </div>
              <div className="occupancy-bar">
                <div className="occupancy-fill" style={{ width: `${getOccupancyPercentage(space)}%` }} />
              </div>
              <div className="space-details">
                <div className="detail-item">
                  <Clock className="detail-icon" />
                  <span>Tỷ lệ sử dụng: {getOccupancyPercentage(space)}%</span>
                </div>
                <div className="detail-item">
                  <Users className="detail-icon" />
                  <span>Sức chứa: {space.capacity} người</span>
                </div>
                <div className="detail-item">
                  <DollarSign className="detail-icon" />
                  <span>{space.pricePerHour.toLocaleString('vi-VN')} ₫/giờ</span>
                </div>
              </div>
              <div className="amenities">
                <p className="amenities-label">TIỆN ÍCH:</p>
                <div className="amenities-list">
                  {space.amenities.map((amenity, idx) => (
                    <span key={idx} className="amenity-tag">{amenity}</span>
                  ))}
                </div>
              </div>
            </div>
        ))}
      </div>

      {isAddTypeOpen && (
        <div className="modal-overlay" onClick={() => {
          setIsAddTypeOpen(false)
          setAddTypeUtilities([])
          setAddTypeSelectedUtilityId('')
          setAddTypeUtilitySearchTerm('')
          setAddTypeUtilityDropdownOpen(false)
        }} style={{position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:10000}}>
          <div className="modal-content" onClick={(e)=>e.stopPropagation()} style={{background:'#fff', borderRadius:18, maxWidth:720, width:'92vw', maxHeight:'90vh', display:'flex', flexDirection:'column', boxShadow:'0 10px 40px rgba(0,0,0,0.18)'}}>
            <div className="modal-header" style={{display:'flex', alignItems:'center', gap:'1rem', padding:'1rem 1.25rem', background:'linear-gradient(135deg,#2563eb 0%, #1d4ed8 100%)', color:'#fff', borderTopLeftRadius:18, borderTopRightRadius:18}}>
              <h2 style={{margin:0}}>Thêm loại không gian</h2>
              <button onClick={()=>{
                setIsAddTypeOpen(false)
                setAddTypeUtilities([])
                setAddTypeSelectedUtilityId('')
                setAddTypeUtilitySearchTerm('')
                setAddTypeUtilityDropdownOpen(false)
              }} style={{marginLeft:'auto', background:'none', border:'none', fontSize:26, color:'#fff', cursor:'pointer'}}>×</button>
            </div>
            <div className="modal-body" style={{ padding:'1.25rem 1.25rem 1rem 1.25rem', overflowY:'auto'}}>
              <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:16}}>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Mã loại không gian</label>
                  <input value={typeIdInput} onChange={(e)=>setTypeIdInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10}} />
                </div>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Ký hiệu</label>
                  <input value={typeCodeInput} onChange={(e)=>setTypeCodeInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10}} />
                </div>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Tên loại không gian</label>
                  <input value={typeNameInput} onChange={(e)=>setTypeNameInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10}} />
                </div>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Đơn vị tính</label>
                  <input value={unitInput} onChange={(e)=>setUnitInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10}} />
                </div>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Sức chứa</label>
                  <input value={capacityInput} onChange={(e)=>setCapacityInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10}} />
                </div>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Giá tiền</label>
                  <div style={{display:'flex', alignItems:'stretch', width:'100%'}}>
                    <input
                      value={priceInput}
                      onChange={(e)=>setPriceInput(e.target.value)}
                      style={{flex:1, padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRight:'none', borderTopLeftRadius:10, borderBottomLeftRadius:10}}
                    />
                    <span
                      style={{display:'inline-flex', alignItems:'center', padding:'0 .9rem', background:'#f8fafc', border:'1px solid #d1d5db', borderTopRightRadius:10, borderBottomRightRadius:10, color:'#475569', fontWeight:600}}
                    >Đồng/h</span>
                  </div>
                </div>
              </div>

              {/* Utilities Section */}
              <div style={{marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid #e5e7eb'}}>
                <label style={{display:'block', fontWeight:600, marginBottom:12, color:'#0f172a', fontSize:'1rem'}}>Tiện ích</label>
                
                {/* Add Utility */}
                <div style={{display:'flex', gap:8, marginBottom:16, position:'relative'}}>
                  <div ref={addTypeUtilityDropdownRef} style={{flex:1, position:'relative'}}>
                    <input
                      type="text"
                      value={addTypeUtilitySearchTerm}
                      onChange={(e) => {
                        setAddTypeUtilitySearchTerm(e.target.value)
                        setAddTypeUtilityDropdownOpen(true)
                      }}
                      onFocus={() => setAddTypeUtilityDropdownOpen(true)}
                      placeholder="Tìm kiếm và chọn tiện ích để thêm..."
                      style={{
                        width:'100%',
                        padding:'.75rem .9rem',
                        border:'1px solid #d1d5db',
                        borderRadius:10,
                        background:'white'
                      }}
                    />
                    {addTypeUtilityDropdownOpen && (
                      <div
                        style={{
                          position:'absolute',
                          top:'100%',
                          left:0,
                          right:0,
                          marginTop:4,
                          background:'white',
                          border:'1px solid #d1d5db',
                          borderRadius:8,
                          boxShadow:'0 4px 6px rgba(0,0,0,0.1)',
                          maxHeight:200,
                          overflowY:'auto',
                          zIndex:1000
                        }}
                      >
                        {allUtilities
                          .filter(u => {
                            const isNotAdded = !addTypeUtilities.some(atu => atu.utility_id === u.utility_id)
                            const matchesSearch = addTypeUtilitySearchTerm.trim() === '' || 
                              u.utility_name.toLowerCase().includes(addTypeUtilitySearchTerm.toLowerCase())
                            return isNotAdded && matchesSearch
                          })
                          .map(utility => (
                            <div
                              key={utility.utility_id}
                              onClick={() => {
                                setAddTypeSelectedUtilityId(String(utility.utility_id))
                                setAddTypeUtilitySearchTerm(utility.utility_name)
                                setAddTypeUtilityDropdownOpen(false)
                              }}
                              style={{
                                padding:'.75rem 1rem',
                                cursor:'pointer',
                                borderBottom:'1px solid #f3f4f6',
                                transition:'background-color 0.2s'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = '#f9fafb'
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'white'
                              }}
                            >
                              {utility.utility_name}
                            </div>
                          ))}
                        {allUtilities.filter(u => {
                          const isNotAdded = !addTypeUtilities.some(atu => atu.utility_id === u.utility_id)
                          const matchesSearch = addTypeUtilitySearchTerm.trim() === '' || 
                            u.utility_name.toLowerCase().includes(addTypeUtilitySearchTerm.toLowerCase())
                          return isNotAdded && matchesSearch
                        }).length === 0 && (
                          <div style={{padding:'.75rem 1rem', color:'#9ca3af', textAlign:'center'}}>
                            Không tìm thấy tiện ích phù hợp
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      if (!addTypeSelectedUtilityId) {
                        alert('Vui lòng chọn tiện ích')
                        return
                      }
                      const utility = allUtilities.find(u => u.utility_id === Number(addTypeSelectedUtilityId))
                      if (utility) {
                        setAddTypeUtilities([...addTypeUtilities, utility])
                        setAddTypeUtilitySearchTerm('')
                        setAddTypeSelectedUtilityId('')
                        setAddTypeUtilityDropdownOpen(false)
                      }
                    }}
                    disabled={!addTypeSelectedUtilityId}
                    style={{
                      background: addTypeSelectedUtilityId ? '#3b82f6' : '#d1d5db',
                      color: addTypeSelectedUtilityId ? 'white' : '#9ca3af',
                      border:'none',
                      padding:'.75rem 1.25rem',
                      borderRadius:10,
                      fontWeight:600,
                      cursor: addTypeSelectedUtilityId ? 'pointer' : 'not-allowed',
                      whiteSpace: 'nowrap',
                      display:'flex',
                      alignItems:'center',
                      gap:6
                    }}
                  >
                    <Plus size={16} />
                    Thêm
                  </button>
                </div>

                {/* List of Utilities */}
                {addTypeUtilities.length === 0 ? (
                  <div style={{padding:'1rem', textAlign:'center', color:'#9ca3af', background:'#f9fafb', borderRadius:8}}>
                    Chưa có tiện ích nào. Hãy thêm tiện ích ở trên.
                  </div>
                ) : (
                  <div style={{display:'flex', flexWrap:'wrap', gap:8}}>
                    {addTypeUtilities.map(utility => (
                      <div
                        key={utility.utility_id}
                        style={{
                          display:'flex',
                          alignItems:'center',
                          gap:8,
                          padding:'.5rem .75rem',
                          background:'#f0f9ff',
                          border:'1px solid #bae6fd',
                          borderRadius:8,
                          color:'#0369a1'
                        }}
                      >
                        <span style={{fontSize:'0.875rem', fontWeight:500}}>{utility.utility_name}</span>
                        <button
                          onClick={() => {
                            setAddTypeUtilities(addTypeUtilities.filter(u => u.utility_id !== utility.utility_id))
                          }}
                          style={{
                            background:'none',
                            border:'none',
                            color:'#dc2626',
                            cursor:'pointer',
                            padding:2,
                            display:'flex',
                            alignItems:'center',
                            justifyContent:'center'
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="modal-actions" style={{display:'flex', justifyContent:'flex-end', gap:12, padding:'0.9rem 1.25rem 1.1rem 1.25rem', borderTop:'1px solid #e5e7eb'}}>
              <button style={{background:'#e5e7eb', border:'none', padding:'.75rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer'}} onClick={()=>{
                setIsAddTypeOpen(false)
                setAddTypeUtilities([])
                setAddTypeSelectedUtilityId('')
                setAddTypeUtilitySearchTerm('')
                setAddTypeUtilityDropdownOpen(false)
              }}>Hủy</button>
              <button style={{background:'#3b82f6', color:'#fff', border:'none', padding:'.75rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer', opacity: savingType ? .7 : 1}} onClick={async ()=>{
                if (!typeNameInput || !typeIdInput) { alert('Vui lòng nhập mã và tên loại không gian'); return }
                setSavingType(true)
                const spaceTypeId = Number(typeIdInput) || typeIdInput
                const insert = await supabase
                  .from('loại không gian')
                  .insert([{ 
                    space_type_id: spaceTypeId,
                    space_type_code: typeCodeInput || null,
                    space_name: typeNameInput,
                    unit: unitInput || null,
                    capacity: Number(capacityInput) || null,
                    unit_price_hourly: Number(priceInput) || null
                  }])
                setSavingType(false)
                if ((insert as any).error) { alert(`Không thể thêm loại không gian: ${(insert as any).error.message}`); return }
                
                // Thêm các tiện ích vào bảng chi tiết tiện ích
                if (addTypeUtilities.length > 0) {
                  const candidates = ['chi tiết tiện ích', 'Chi tiết tiện ích', 'utility_details', 'utility_detail']
                  for (const table of candidates) {
                    const utilityInserts = addTypeUtilities.map(util => ({
                      utility_id: util.utility_id,
                      space_type_id: spaceTypeId
                    }))
                    const { error: utilityError } = await supabase
                      .from(table)
                      .insert(utilityInserts)
                    if (!utilityError) break
                  }
                }
                
                setIsAddTypeOpen(false)
                setTypeIdInput(''); setTypeCodeInput(''); setTypeNameInput(''); setUnitInput(''); setCapacityInput(''); setPriceInput('')
                setAddTypeUtilities([])
                setAddTypeSelectedUtilityId('')
                setAddTypeUtilitySearchTerm('')
                setAddTypeUtilityDropdownOpen(false)
                await fetchSpaceTypes()
                showToast('Thêm loại không gian thành công')
              }}>Thêm</button>
            </div>
          </div>
        </div>
      )}

      {isEditTypeOpen && editTargetType && (
        <div className="modal-overlay" onClick={() => setIsEditTypeOpen(false)} style={{position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:10000}}>
          <div className="modal-content" onClick={(e)=>e.stopPropagation()} style={{background:'#fff', borderRadius:18, maxWidth:720, width:'92vw', maxHeight:'90vh', display:'flex', flexDirection:'column', boxShadow:'0 10px 40px rgba(0,0,0,0.18)'}}>
            <div className="modal-header" style={{display:'flex', alignItems:'center', gap:'1rem', padding:'1rem 1.25rem', background:'linear-gradient(135deg,#2563eb 0%, #1d4ed8 100%)', color:'#fff', borderTopLeftRadius:18, borderTopRightRadius:18}}>
              <h2 style={{margin:0}}>Cập nhật loại không gian</h2>
              <button onClick={()=>setIsEditTypeOpen(false)} style={{marginLeft:'auto', background:'none', border:'none', fontSize:26, color:'#fff', cursor:'pointer'}}>×</button>
            </div>
            <div className="modal-body" style={{ padding:'1.25rem 1.25rem 1rem 1.25rem', overflowY:'auto'}}>
              <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:16}}>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Mã loại không gian</label>
                  <input value={typeIdInput} onChange={(e)=>setTypeIdInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10}} />
                </div>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Ký hiệu</label>
                  <input value={typeCodeInput} onChange={(e)=>setTypeCodeInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10}} />
                </div>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Tên loại không gian</label>
                  <input value={typeNameInput} onChange={(e)=>setTypeNameInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10}} />
                </div>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Đơn vị tính</label>
                  <input value={unitInput} onChange={(e)=>setUnitInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10}} />
                </div>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Sức chứa</label>
                  <input value={capacityInput} onChange={(e)=>setCapacityInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10}} />
                </div>
                <div>
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Giá tiền</label>
                  <div style={{display:'flex', alignItems:'stretch', width:'100%'}}>
                    <input
                      value={priceInput}
                      onChange={(e)=>setPriceInput(e.target.value)}
                      style={{flex:1, padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRight:'none', borderTopLeftRadius:10, borderBottomLeftRadius:10}}
                    />
                    <span
                      style={{display:'inline-flex', alignItems:'center', padding:'0 .9rem', background:'#f8fafc', border:'1px solid #d1d5db', borderTopRightRadius:10, borderBottomRightRadius:10, color:'#475569', fontWeight:600}}
                    >Đồng/h</span>
                  </div>
                </div>
              </div>

              {/* Utilities Section */}
              <div style={{marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid #e5e7eb'}}>
                <label style={{display:'block', fontWeight:600, marginBottom:12, color:'#0f172a', fontSize:'1rem'}}>Tiện ích</label>
                
                {/* Add Utility */}
                <div style={{display:'flex', gap:8, marginBottom:16, position:'relative'}}>
                  <div ref={utilityDropdownRef} style={{flex:1, position:'relative'}}>
                    <input
                      type="text"
                      value={utilitySearchTerm}
                      onChange={(e) => {
                        setUtilitySearchTerm(e.target.value)
                        setUtilityDropdownOpen(true)
                      }}
                      onFocus={() => setUtilityDropdownOpen(true)}
                      placeholder="Tìm kiếm và chọn tiện ích để thêm..."
                      style={{
                        width:'100%',
                        padding:'.75rem .9rem',
                        border:'1px solid #d1d5db',
                        borderRadius:10,
                        background:'white'
                      }}
                    />
                    {utilityDropdownOpen && (
                      <div
                        style={{
                          position:'absolute',
                          top:'100%',
                          left:0,
                          right:0,
                          marginTop:4,
                          background:'white',
                          border:'1px solid #d1d5db',
                          borderRadius:8,
                          boxShadow:'0 4px 6px rgba(0,0,0,0.1)',
                          maxHeight:200,
                          overflowY:'auto',
                          zIndex:1000
                        }}
                      >
                        {allUtilities
                          .filter(u => {
                            const isNotAdded = !spaceTypeUtilities.some(stu => stu.utility_id === u.utility_id)
                            const matchesSearch = utilitySearchTerm.trim() === '' || 
                              u.utility_name.toLowerCase().includes(utilitySearchTerm.toLowerCase())
                            return isNotAdded && matchesSearch
                          })
                          .map(utility => (
                            <div
                              key={utility.utility_id}
                              onClick={() => {
                                setSelectedUtilityId(String(utility.utility_id))
                                setUtilitySearchTerm(utility.utility_name)
                                setUtilityDropdownOpen(false)
                              }}
                              style={{
                                padding:'.75rem 1rem',
                                cursor:'pointer',
                                borderBottom:'1px solid #f3f4f6',
                                transition:'background-color 0.2s'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = '#f9fafb'
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'white'
                              }}
                            >
                              {utility.utility_name}
                            </div>
                          ))}
                        {allUtilities.filter(u => {
                          const isNotAdded = !spaceTypeUtilities.some(stu => stu.utility_id === u.utility_id)
                          const matchesSearch = utilitySearchTerm.trim() === '' || 
                            u.utility_name.toLowerCase().includes(utilitySearchTerm.toLowerCase())
                          return isNotAdded && matchesSearch
                        }).length === 0 && (
                          <div style={{padding:'.75rem 1rem', color:'#9ca3af', textAlign:'center'}}>
                            Không tìm thấy tiện ích phù hợp
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      if (!selectedUtilityId) {
                        alert('Vui lòng chọn tiện ích')
                        return
                      }
                      handleAddUtilityToSpaceType(editTargetType?.id || '', Number(selectedUtilityId))
                      setUtilitySearchTerm('')
                      setSelectedUtilityId('')
                    }}
                    disabled={!selectedUtilityId || loadingUtilities}
                    style={{
                      background: selectedUtilityId && !loadingUtilities ? '#3b82f6' : '#d1d5db',
                      color: selectedUtilityId && !loadingUtilities ? 'white' : '#9ca3af',
                      border:'none',
                      padding:'.75rem 1.25rem',
                      borderRadius:10,
                      fontWeight:600,
                      cursor: selectedUtilityId && !loadingUtilities ? 'pointer' : 'not-allowed',
                      whiteSpace: 'nowrap',
                      display:'flex',
                      alignItems:'center',
                      gap:6
                    }}
                  >
                    <Plus size={16} />
                    Thêm
                  </button>
                </div>

                {/* List of Utilities */}
                {loadingUtilities ? (
                  <div style={{padding:'1rem', textAlign:'center', color:'#6b7280'}}>Đang tải tiện ích...</div>
                ) : spaceTypeUtilities.length === 0 ? (
                  <div style={{padding:'1rem', textAlign:'center', color:'#9ca3af', background:'#f9fafb', borderRadius:8}}>
                    Chưa có tiện ích nào. Hãy thêm tiện ích ở trên.
                  </div>
                ) : (
                  <div style={{display:'flex', flexWrap:'wrap', gap:8}}>
                    {spaceTypeUtilities.map(utility => (
                      <div
                        key={utility.utility_id}
                        style={{
                          display:'flex',
                          alignItems:'center',
                          gap:8,
                          padding:'.5rem .75rem',
                          background:'#f0f9ff',
                          border:'1px solid #bae6fd',
                          borderRadius:8,
                          color:'#0369a1'
                        }}
                      >
                        <span style={{fontSize:'0.875rem', fontWeight:500}}>{utility.utility_name}</span>
                        <button
                          onClick={() => {
                            if (confirm(`Bạn có chắc muốn xóa tiện ích "${utility.utility_name}"?`)) {
                              handleRemoveUtilityFromSpaceType(editTargetType?.id || '', utility.utility_id)
                            }
                          }}
                          style={{
                            background:'none',
                            border:'none',
                            color:'#dc2626',
                            cursor:'pointer',
                            padding:2,
                            display:'flex',
                            alignItems:'center',
                            justifyContent:'center'
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="modal-actions" style={{display:'flex', justifyContent:'flex-end', gap:12, padding:'0.9rem 1.25rem 1.1rem 1.25rem', borderTop:'1px solid #e5e7eb'}}>
              <button style={{background:'#e5e7eb', border:'none', padding:'.75rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer'}} onClick={()=>{
                setIsEditTypeOpen(false)
                setSpaceTypeUtilities([])
                setSelectedUtilityId('')
                setUtilitySearchTerm('')
                setUtilityDropdownOpen(false)
              }}>Hủy</button>
              <button style={{background:'#3b82f6', color:'#fff', border:'none', padding:'.75rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer'}} onClick={async ()=>{
                if (!typeNameInput || !typeIdInput) { alert('Vui lòng nhập mã và tên loại không gian'); return }
                const { error } = await supabase
                  .from('loại không gian')
                  .update({
                    space_type_id: Number(typeIdInput) || typeIdInput,
                    space_type_code: typeCodeInput || null,
                    space_name: typeNameInput,
                    unit: unitInput || null,
                    capacity: Number(capacityInput) || null,
                    unit_price_hourly: Number(priceInput) || null
                  })
                  .eq('space_type_id', editTargetType?.id)
                if (error) { alert(`Không thể cập nhật loại không gian: ${error.message}`); return }
                // Cập nhật tại chỗ để giữ nguyên vị trí
                setSpaceTypes(prev => {
                  const idx = prev.findIndex(s => s.id === editTargetType?.id)
                  if (idx === -1) return prev
                  const updated: SpaceType = {
                    ...prev[idx],
                    id: String(Number(typeIdInput) || typeIdInput),
                    code: typeCodeInput || '',
                    name: typeNameInput,
                    unit: unitInput || '',
                    capacity: Number(capacityInput) || 0,
                    pricePerHour: Number(priceInput) || 0,
                  }
                  const next = [...prev]
                  next[idx] = updated
                  return next
                })
                setIsEditTypeOpen(false)
                setSpaceTypeUtilities([])
                setSelectedUtilityId('')
                setUtilitySearchTerm('')
                setUtilityDropdownOpen(false)
                // cập nhật lại số lượng từ bảng không gian (không ảnh hưởng thứ tự)
                await updateCountsFromSpaces()
                showToast('Cập nhật loại không gian thành công')
              }}>Lưu</button>
            </div>
          </div>
        </div>
      )}

      {isDeleteTypeOpen && deleteTargetType && (
        <div className="modal-overlay" onClick={() => setIsDeleteTypeOpen(false)} style={{position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:10000}}>
          <div className="modal-content" onClick={(e)=>e.stopPropagation()} style={{background:'#fff', borderRadius:18, maxWidth:520, width:'92vw', boxShadow:'0 10px 40px rgba(0,0,0,0.18)'}}>
            <div className="modal-header" style={{padding:'1rem 1.25rem', background:'linear-gradient(135deg,#2563eb 0%, #1d4ed8 100%)', color:'#fff', borderTopLeftRadius:18, borderTopRightRadius:18}}>
              <h3 style={{margin:0}}>Xác nhận xóa</h3>
            </div>
            <div className="modal-body" style={{padding:'1rem 1.25rem'}}>
              <p>Bạn chắc chắn muốn xóa loại không gian <strong>{deleteTargetType.name}</strong>?</p>
              <p>Hành động này không thể hoàn tác.</p>
            </div>
            <div className="modal-actions" style={{display:'flex', justifyContent:'flex-end', gap:12, padding:'0 1.25rem 1rem 1.25rem'}}>
              <button style={{background:'#e5e7eb', border:'none', padding:'.7rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer'}} onClick={()=>setIsDeleteTypeOpen(false)}>Hủy</button>
              <button style={{background:'#ef4444', color:'#fff', border:'none', padding:'.7rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer'}} onClick={async ()=>{
                // Xóa các bản ghi trong bảng chi tiết tiện ích trước
                const candidates = ['chi tiết tiện ích', 'Chi tiết tiện ích', 'utility_details', 'utility_detail']
                for (const table of candidates) {
                  const { error: utilityError } = await supabase
                    .from(table)
                    .delete()
                    .eq('space_type_id', Number(deleteTargetType.id))
                  if (!utilityError) break
                }
                
                // Sau đó mới xóa loại không gian
                const { error } = await supabase.from('loại không gian').delete().eq('space_type_id', deleteTargetType.id)
                if (error) { alert(`Không thể xóa loại không gian: ${error.message}`); return }
                setSpaceTypes(prev => prev.filter(s => s.id !== deleteTargetType.id))
                setIsDeleteTypeOpen(false); setDeleteTargetType(null)
                await fetchSpaceTypes() // Refresh để cập nhật lại dữ liệu
                showToast('Xóa loại không gian thành công')
              }}>Xóa</button>
            </div>
      </div>
        </div>
      )}
 
      <Toast message={toastMessage} isVisible={toastVisible} onClose={()=>setToastVisible(false)} />
    </div>
  )
}

export default Space

