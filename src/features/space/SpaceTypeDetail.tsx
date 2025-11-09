import { useParams, useNavigate } from 'react-router-dom'
import { useEffect, useState, CSSProperties } from 'react'
import { Plus } from 'lucide-react'
import { supabase } from '../../config/supabaseClient'
import Toast from '../../shared/components/Toast'

interface SpaceDetail {
  id: string
  name: string
  status: string
  statusId: number
  description?: string
}

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 120px))',
  gap: 22,
  padding: '0 4px',
  alignItems: 'stretch',
  minWidth: 280,
  justifyContent: 'start',
}

const baseSquareStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'space-between',
  aspectRatio: '1 / 1',
  width: '120px',
  borderRadius: 12,
  boxShadow: '0 2px 10px rgba(0,0,0,0.09)',
  background: '#f8fafc',
  fontWeight: 700,
  fontSize: '1.1rem',
  border: '3px solid transparent',
  cursor: 'pointer',
  transition: 'transform .12s ease, box-shadow .12s ease, border-width .12s ease',
  padding: '0.75rem 0.5rem'
}

function getSquareStyle(statusId: number, hovered?: boolean, isInUse?: boolean): CSSProperties {
  let style: CSSProperties = { ...baseSquareStyle }
  // Nếu ghế đang được sử dụng (từ booking), hiển thị màu đỏ
  if (isInUse) {
    style = { ...style, background: 'linear-gradient(135deg,#fee2e2 0%,#fecaca 100%)', color: '#dc2626', borderColor: '#f75555' }
  } else if (statusId === 1) {
    // Ghế trống, hiển thị màu xanh
    style = { ...style, background: 'linear-gradient(135deg,#d1fae5 0%,#bbf7d0 100%)', color: '#047857', borderColor: '#36d399' }
  } else if (statusId === 2) {
    style = { ...style, background: 'linear-gradient(135deg,#fee2e2 0%,#fecaca 100%)', color: '#dc2626', borderColor: '#f75555' }
  }
  if (hovered) {
    style = { ...style, transform: 'translateY(-3px) scale(1.02)', boxShadow: '0 12px 28px rgba(0,0,0,0.15)', borderWidth: 4 }
  }
  return style
}

const SpaceTypeDetail = () => {
  const { typeId } = useParams()
  const navigate = useNavigate()
  const [spaces, setSpaces] = useState<SpaceDetail[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string|null>(null)
  const [typeName, setTypeName] = useState<string>('')

  // Toast state
  const [toastMessage, setToastMessage] = useState('')
  const [toastVisible, setToastVisible] = useState(false)
  const showToast = (msg: string) => { setToastMessage(msg); setToastVisible(true) }

  // Hover state
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  // Realtime booking status: danh sách space_id đang được sử dụng
  const [occupiedSpaceIds, setOccupiedSpaceIds] = useState<Set<string>>(new Set())

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isCreateMode, setIsCreateMode] = useState(false)
  const [selectedSpace, setSelectedSpace] = useState<SpaceDetail | null>(null)
  const [codeInput, setCodeInput] = useState<string>('')
  const [noteInput, setNoteInput] = useState<string>('')
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  // History modal states
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false)
  const [historySpaceId, setHistorySpaceId] = useState<string>('')
  const [historyData, setHistoryData] = useState<Array<{customerName: string, checkinDate: string}>>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  useEffect(() => {
    if (typeId) {
      fetchSpaceType(typeId)
      fetchSpaces(Number(typeId))
      fetchOccupiedSpaces() // Fetch trạng thái realtime
    }
    // eslint-disable-next-line
  }, [typeId])

  // Fetch danh sách ghế đang được sử dụng từ booking
  const fetchOccupiedSpaces = async () => {
    try {
      // Lấy tất cả booking để kiểm tra trạng thái
      const { data: allBookings, error: bookingError } = await supabase
        .from('đặt chỗ')
        .select('booking_id, booking_status')

      if (bookingError || !Array.isArray(allBookings)) {
        console.error('Error fetching bookings:', bookingError)
        return
      }

      // Lọc các booking có trạng thái "Đang sử dụng" (case-insensitive)
      const activeBookings = allBookings.filter((booking: any) => {
        const status = String(booking.booking_status || '').toLowerCase()
        return status.includes('đang sử dụng') || status.includes('dang su dung')
      })

      if (activeBookings.length === 0) {
        setOccupiedSpaceIds(new Set())
        return
      }

      // Lấy danh sách space_id từ các booking đang active
      const bookingIds = activeBookings.map(b => b.booking_id)
      const { data: bookingDetails, error: detailError } = await supabase
        .from('chi tiết đặt chỗ')
        .select('space_id')
        .in('booking_id', bookingIds)

      if (detailError || !Array.isArray(bookingDetails)) {
        console.error('Error fetching booking details:', detailError)
        return
      }

      // Tạo Set chứa các space_id đang được sử dụng
      const occupiedIds = new Set<string>(
        bookingDetails.map((detail: any) => String(detail.space_id))
      )
      setOccupiedSpaceIds(occupiedIds)
    } catch (error) {
      console.error('Error in fetchOccupiedSpaces:', error)
    }
  }

  // Polling để cập nhật trạng thái realtime mỗi 5 giây
  useEffect(() => {
    if (!typeId) return

    // Fetch ngay lập tức
    fetchOccupiedSpaces()

    // Setup interval để polling mỗi 5 giây
    const interval = setInterval(() => {
      fetchOccupiedSpaces()
    }, 5000) // 5 giây

    // Cleanup interval khi component unmount hoặc typeId thay đổi
    return () => clearInterval(interval)
  }, [typeId])

  const fetchSpaceType = async (id: string) => {
    const { data } = await supabase
      .from('loại không gian')
      .select('space_name')
      .eq('space_type_id', Number(id))
      .maybeSingle()
    if (data && data.space_name) setTypeName(data.space_name)
  }

  const fetchSpaces = async (typeIdNum: number) => {
    setLoading(true)
    setError(null)
    let statusMap: Record<string, string> = {}
    const { data: statusData } = await supabase.from('trạng thái không gian').select('space_status_id, space_status_name')
    if (Array.isArray(statusData)) {
      statusData.forEach((row: any) => {
        statusMap[String(row.space_status_id)] = row.space_status_name
      })
    }
    let resp = await supabase
      .from('không gian')
      .select('space_id, space_status_id, description, space_type_id')
      .eq('space_type_id', typeIdNum)
    let spacesData = resp.data ?? []
    setSpaces(
      spacesData.map((row: any) => ({
        id: String(row.space_id),
        name: '',
        status: statusMap[String(row.space_status_id)] || 'Không rõ',
        statusId: Number(row.space_status_id),
        description: row.description ? String(row.description) : ''
      }))
    )
    setLoading(false)
  }

  const openEditModal = (space: SpaceDetail) => {
    setIsCreateMode(false)
    setSelectedSpace(space)
    setCodeInput(space.id)
    setNoteInput(space.description || '')
    setIsModalOpen(true)
  }

  const openCreateModal = () => {
    setIsCreateMode(true)
    setSelectedSpace(null)
    setCodeInput('')
    setNoteInput('')
    setIsModalOpen(true)
  }

  const isSeatType = ['Ghế đơn linh hoạt','Ghế đơn cố định','Ghế đôi','Ghế nhóm'].includes(typeName)

  const handleSave = async () => {
    if (!typeId) return
    const newId = codeInput.trim()
    const newDesc = noteInput.trim()
    if (!newId) { alert('Mã không được để trống'); return }
    setSaving(true)

    if (isCreateMode) {
      const insert = await supabase
        .from('không gian')
        .insert([{ space_id: newId, space_type_id: Number(typeId), space_status_id: 1, description: newDesc || null }])
      setSaving(false)
      if ((insert as any).error) { alert(`Không thể thêm: ${(insert as any).error.message}`); return }
      setSpaces(prev => ([...prev, { id: newId, name: '', status: 'Available', statusId: 1, description: newDesc }]))
      setIsModalOpen(false)
      showToast(isSeatType ? 'Thêm ghế thành công' : 'Thêm phòng thành công')
      return
    }

    if (!selectedSpace) return
    const { error: updateError } = await supabase
      .from('không gian')
      .update({ space_id: newId, description: newDesc })
      .eq('space_id', selectedSpace.id)
    setSaving(false)
    if (updateError) { alert(`Không thể cập nhật: ${updateError.message}`); return }
    setSpaces(prev => prev.map(s => s.id === selectedSpace.id ? { ...s, id: newId, description: newDesc } : s))
    setIsModalOpen(false)
    showToast(isSeatType ? 'Sửa ghế thành công' : 'Sửa phòng thành công')
  }

  const handleDelete = async () => {
    if (!selectedSpace) return
    const { error: delErr } = await supabase
      .from('không gian')
      .delete()
      .eq('space_id', selectedSpace.id)
    if (delErr) { alert(`Không thể xóa: ${delErr.message}`); return }
    setSpaces(prev => prev.filter(s => s.id !== selectedSpace.id))
    setIsDeleteConfirmOpen(false)
    setIsModalOpen(false)
    setSelectedSpace(null)
    showToast(isSeatType ? 'Xóa ghế thành công' : 'Xóa phòng thành công')
  }

  const fetchHistory = async (spaceId: string) => {
    setLoadingHistory(true)
    setHistoryData([])
    try {
      // Lấy các booking_id từ chi tiết đặt chỗ dựa trên space_id
      const { data: bookingDetails, error: detailError } = await supabase
        .from('chi tiết đặt chỗ')
        .select('booking_id')
        .eq('space_id', spaceId)

      if (detailError || !Array.isArray(bookingDetails) || bookingDetails.length === 0) {
        setLoadingHistory(false)
        return
      }

      const bookingIds = bookingDetails.map((d: any) => d.booking_id)

      // Lấy thông tin booking (customer_id và checkin)
      const { data: bookings, error: bookingError } = await supabase
        .from('đặt chỗ')
        .select('booking_id, customer_id, checkin')
        .in('booking_id', bookingIds)
        .not('checkin', 'is', null)
        .order('checkin', { ascending: false })

      if (bookingError || !Array.isArray(bookings) || bookings.length === 0) {
        setLoadingHistory(false)
        return
      }

      // Lấy customer_id để map với tên khách hàng
      const customerIds = [...new Set(bookings.map((b: any) => b.customer_id).filter(Boolean))]
      const { data: customers, error: customerError } = await supabase
        .from('Khách hàng')
        .select('customer_id, customer_name')
        .in('customer_id', customerIds)

      if (customerError || !Array.isArray(customers)) {
        setLoadingHistory(false)
        return
      }

      const customerMap: Record<string, string> = {}
      customers.forEach((c: any) => {
        customerMap[String(c.customer_id)] = c.customer_name || 'Không rõ'
      })

      // Kết hợp dữ liệu
      const history: Array<{customerName: string, checkinDate: string}> = bookings.map((b: any) => ({
        customerName: customerMap[String(b.customer_id)] || 'Không rõ',
        checkinDate: b.checkin || ''
      }))

      setHistoryData(history)
    } catch (error) {
      console.error('Error fetching history:', error)
    } finally {
      setLoadingHistory(false)
    }
  }

  const openHistoryModal = async (spaceId: string, e: React.MouseEvent) => {
    e.stopPropagation() // Ngăn mở modal chỉnh sửa
    setHistorySpaceId(spaceId)
    setIsHistoryModalOpen(true)
    await fetchHistory(spaceId)
  }

  const formatDate = (iso: string) => {
    if (!iso) return ''
    const date = new Date(iso)
    return date.toLocaleString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <div className="space-detail-page" style={{padding: '0.5rem 1.5rem 1.2rem 1.5rem'}}>
      <div className="detail-header" style={{display:'flex', alignItems:'center', gap:'1rem', marginBottom:'1rem'}}>
        <button className="btn-back" onClick={() => navigate('/space')} style={{background:'#e0e7ef', border:'none', padding:'0.6rem 1.1rem', borderRadius:10, fontSize:'0.95rem', fontWeight:700, cursor:'pointer', lineHeight:1}}>← Trở về</button>
        <h2 style={{margin:0, fontSize:'1.6rem', lineHeight:1.2, flex:1}}>
          Danh sách: <span style={{color:'#3b82f6'}}>{typeName || typeId}</span>
        </h2>
        <button onClick={openCreateModal} className="btn-primary">
          <Plus /> {isSeatType ? 'Thêm ghế mới' : 'Thêm phòng mới'}
        </button>
      </div>
      <div style={{borderTop:'1px solid #e5e7eb', margin:'0.5rem 0 1rem 0', opacity:0.8}} />
      {loading && <div className="no-results"><p>Đang tải...</p></div>}
      {error && <div className="no-results"><p>{error}</p></div>}
      <div style={gridStyle}>
        {spaces.map(detail => {
          const isInUse = occupiedSpaceIds.has(detail.id)
          return (
            <div
              key={detail.id}
              style={getSquareStyle(detail.statusId, hoveredId === detail.id, isInUse)}
              onClick={() => openEditModal(detail)}
              onMouseEnter={() => setHoveredId(detail.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <div style={{display:'flex', flexDirection:'column', justifyContent:'space-between', alignItems:'center', width:'100%', height:'100%'}}>
                <span style={{fontSize:'1.05rem', fontWeight:600, textAlign:'center', paddingTop: '0.5rem'}}>{detail.id}</span>
                <button
                  onClick={(e) => openHistoryModal(detail.id, e)}
                  style={{
                    background: 'rgba(59, 130, 246, 0.1)',
                    color: '#3b82f6',
                    border: '1px solid #3b82f6',
                    borderRadius: '8px',
                    padding: '0.4rem 0.75rem',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    width: '90%',
                    marginBottom: '0.5rem',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#3b82f6'
                    e.currentTarget.style.color = 'white'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)'
                    e.currentTarget.style.color = '#3b82f6'
                  }}
                >
                  Lịch sử
                </button>
              </div>
            </div>
          )
        })}
        {spaces.length === 0 && !loading && <div style={{textAlign:'center', color:'#64748b', width:'100%'}}>Không có không gian cụ thể.</div>}
      </div>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)} style={{position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:10000}}>
          <div className="modal-content large-modal" onClick={e => e.stopPropagation()} style={{background:'#fff', borderRadius:18, maxWidth:760, width:'92vw', maxHeight:'90vh', display:'flex', flexDirection:'column', padding:'0', boxShadow:'0 10px 40px rgba(0,0,0,0.18)'}}>
            <div className="modal-header" style={{display:'flex', alignItems:'center', gap:'1rem', padding:'1rem 1.25rem', background:'linear-gradient(135deg,#2563eb 0%, #1d4ed8 100%)', color:'#fff', borderTopLeftRadius:18, borderTopRightRadius:18}}>
              <h2 style={{margin:0}}>{isCreateMode ? 'Thêm không gian' : 'Thông tin không gian'}</h2>
              <button className="close-btn" onClick={() => setIsModalOpen(false)} style={{marginLeft:'auto', background:'none',border:'none',fontSize:26, cursor:'pointer', color:'#fff'}}>×</button>
            </div>
            <div className="modal-body" style={{ padding:'1.25rem 1.25rem 1rem 1.25rem', maxHeight: '60vh', overflowY: 'auto', flex:1 }}>
              <div className="form-grid" style={{display:'grid', gridTemplateColumns:'1fr', gap:16}}>
                <div className="form-item">
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Mã {isSeatType ? 'ghế' : 'phòng'}</label>
                  <input value={codeInput} onChange={(e)=>setCodeInput(e.target.value)} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10, fontSize:'1rem'}} />
                </div>
                <div className="form-item">
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Loại không gian</label>
                  <input value={typeName} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #e5e7eb', borderRadius:10, fontSize:'1rem', background:'#f8fafc', color:'#475569'}} disabled />
                </div>
                <div className="form-item">
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Trạng thái</label>
                  <input value={isCreateMode ? 'Available' : (selectedSpace?.status || '')} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #e5e7eb', borderRadius:10, fontSize:'1rem', background:'#f8fafc', color:'#475569'}} disabled />
                </div>
                <div className="form-item">
                  <label style={{display:'block', fontWeight:600, marginBottom:6, color:'#0f172a'}}>Ghi chú</label>
                  <textarea value={noteInput} onChange={(e)=>setNoteInput(e.target.value)} rows={4} style={{width:'100%', padding:'.75rem .9rem', border:'1px solid #d1d5db', borderRadius:10, fontSize:'1rem', resize:'vertical'}} />
                </div>
              </div>
            </div>
            <div className="modal-actions" style={{display:'flex', justifyContent:'space-between', alignItems:'center', gap:12, padding:'0.9rem 1.25rem 1.1rem 1.25rem', borderTop:'1px solid #e5e7eb'}}>
              {!isCreateMode && (
                <button style={{background:'#ef4444', color:'#fff', border:'none', padding:'.75rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer'}} onClick={() => setIsDeleteConfirmOpen(true)}>Xóa</button>
              )}
              <div style={{display:'flex', gap:12, marginLeft:'auto'}}>
                <button style={{background:'#e5e7eb', border:'none', padding:'.75rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer'}} onClick={()=>setIsModalOpen(false)}>Hủy</button>
                <button style={{background:'#3b82f6', color:'#fff', border:'none', padding:'.75rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer', opacity: saving ? .7 : 1}} onClick={handleSave} disabled={saving}>{saving ? 'Đang lưu...' : (isCreateMode ? 'Thêm' : 'Lưu')}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isDeleteConfirmOpen && selectedSpace && (
        <div className="modal-overlay" onClick={() => setIsDeleteConfirmOpen(false)} style={{position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:10001}}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{maxWidth:520, width:'92vw', borderRadius:18, overflow:'hidden', background:'#fff', boxShadow:'0 10px 40px rgba(0,0,0,0.18)'}}>
            <div className="modal-header" style={{padding:'1rem 1.25rem', background:'linear-gradient(135deg,#2563eb 0%, #1d4ed8 100%)', color:'#fff'}}>
              <h3 style={{margin:0, fontSize:'1.25rem'}}>Xác nhận xóa</h3>
            </div>
            <div className="modal-body" style={{padding:'1.25rem 1.25rem 0 1.25rem'}}>
              <p style={{margin:'0 0 .75rem 0', color:'#111827'}}>Bạn chắc chắn muốn xóa {isSeatType ? 'ghế' : 'phòng'} <strong>{selectedSpace.id}</strong>?</p>
              <p style={{margin:'0 0 1rem 0', color:'#6b7280'}}>Hành động này không thể hoàn tác.</p>
            </div>
            <div className="modal-actions" style={{display:'flex', justifyContent:'flex-end', gap:12, padding:'0 1.25rem 1.1rem 1.25rem'}}>
              <button style={{background:'#e5e7eb', border:'none', padding:'.7rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer'}} onClick={()=>setIsDeleteConfirmOpen(false)}>Hủy</button>
              <button style={{background:'#ef4444', color:'#fff', border:'none', padding:'.7rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer'}} onClick={handleDelete}>Xóa</button>
            </div>
          </div>
        </div>
      )}

      {isHistoryModalOpen && (
        <div className="modal-overlay" onClick={() => setIsHistoryModalOpen(false)} style={{position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:10000}}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{background:'#fff', borderRadius:18, maxWidth:600, width:'92vw', maxHeight:'80vh', display:'flex', flexDirection:'column', padding:'0', boxShadow:'0 10px 40px rgba(0,0,0,0.18)'}}>
            <div className="modal-header" style={{display:'flex', alignItems:'center', gap:'1rem', padding:'1rem 1.25rem', background:'linear-gradient(135deg,#2563eb 0%, #1d4ed8 100%)', color:'#fff', borderTopLeftRadius:18, borderTopRightRadius:18}}>
              <h2 style={{margin:0}}>Lịch sử sử dụng - {historySpaceId}</h2>
              <button className="close-btn" onClick={() => setIsHistoryModalOpen(false)} style={{marginLeft:'auto', background:'none',border:'none',fontSize:26, cursor:'pointer', color:'#fff'}}>×</button>
            </div>
            <div className="modal-body" style={{ padding:'1.25rem 1.25rem 1rem 1.25rem', maxHeight: '60vh', overflowY: 'auto', flex:1 }}>
              {loadingHistory ? (
                <div style={{textAlign:'center', padding:'2rem', color:'#64748b'}}>Đang tải...</div>
              ) : historyData.length === 0 ? (
                <div style={{textAlign:'center', padding:'2rem', color:'#64748b'}}>Chưa có lịch sử sử dụng</div>
              ) : (
                <div style={{display:'flex', flexDirection:'column', gap:'0.75rem'}}>
                  {historyData.map((item, index) => (
                    <div
                      key={index}
                      style={{
                        padding: '1rem',
                        background: '#f8fafc',
                        borderRadius: '10px',
                        border: '1px solid #e5e7eb',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <div style={{flex: 1}}>
                        <div style={{fontWeight: 600, color: '#0f172a', marginBottom: '0.25rem'}}>{item.customerName}</div>
                        <div style={{fontSize: '0.9rem', color: '#64748b'}}>{formatDate(item.checkinDate)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-actions" style={{display:'flex', justifyContent:'flex-end', gap:12, padding:'0.9rem 1.25rem 1.1rem 1.25rem', borderTop:'1px solid #e5e7eb'}}>
              <button style={{background:'#3b82f6', color:'#fff', border:'none', padding:'.75rem 1.35rem', borderRadius:10, fontWeight:600, cursor:'pointer'}} onClick={() => setIsHistoryModalOpen(false)}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      <Toast message={toastMessage} isVisible={toastVisible} onClose={() => setToastVisible(false)} />
    </div>
  )
}

export default SpaceTypeDetail
