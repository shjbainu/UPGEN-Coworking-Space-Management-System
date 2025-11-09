import { useEffect, useState } from 'react'
import { Plus, Search, Filter, X } from 'lucide-react'
import AddStaffModal from './AddStaffModal'
import Toast from '../../../../shared/components/Toast'
import { supabase } from '../../../../config/supabaseClient'
import '../../Categories.css'

type StaffView = {
  id: string
  name: string
  position: string
  email: string
  phone: string
  citizenId?: string
  status: 'active' | 'inactive'
}

const Staff = () => {
  const [staffSearchTerm, setStaffSearchTerm] = useState('')
  const [selectedPosition, setSelectedPosition] = useState('all')
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false)
  const [staffRows, setStaffRows] = useState<StaffView[]>([])
  const [loadingStaff, setLoadingStaff] = useState<boolean>(false)
  const [staffError, setStaffError] = useState<string | null>(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<StaffView | null>(null)
  const [positionsMap, setPositionsMap] = useState<Record<string, string>>({})
  const [positions, setPositions] = useState<string[]>([])
  const [positionsTableName, setPositionsTableName] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<StaffView | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [toastVisible, setToastVisible] = useState(false)

  const showToast = (message: string) => {
    setToastMessage(message)
    setToastVisible(true)
  }

  const fetchPositions = async (): Promise<{ map: Record<string, string>; names: string[]; table: string | null; error?: string }> => {
    const candidates = ['Chức vụ']
    for (const table of candidates) {
      const { data, error } = await supabase.from(table).select('position_id, position_name')
      if (!error && Array.isArray(data)) {
        const map: Record<string, string> = {}
        const names: string[] = []
        data.forEach((p: any) => {
          const key = String(p.position_id)
          map[key] = String(p.position_name ?? '')
          if (p.position_name) names.push(String(p.position_name))
        })
        return { map, names, table }
      }
    }
    return { map: {}, names: [], table: null, error: 'Không tìm thấy bảng chức vụ phù hợp' }
  }

  const fetchStaff = async () => {
    setLoadingStaff(true)
    setStaffError(null)
    const [pos, employeesRes] = await Promise.all([
      fetchPositions(),
      supabase.from('Nhân viên')
        .select('employee_id, name, email, phone_number, identity_card, position_id')
        .order('employee_id', { ascending: true }),
    ])

    if (pos.error) {
      setStaffError(pos.error)
      setStaffRows([])
    } else {
      setPositionsMap(pos.map)
      setPositions(pos.names)
      setPositionsTableName(pos.table)
      if (employeesRes.error) {
        setStaffError(employeesRes.error.message)
        setStaffRows([])
      } else {
        const mapped: StaffView[] = (employeesRes.data as any[] | null)?.map((r) => ({
          id: String(r.employee_id),
          name: r.name,
          position: pos.map[String(r.position_id)] || '',
          email: r.email,
          phone: r.phone_number ?? '',
          citizenId: r.identity_card != null ? String(r.identity_card) : undefined,
          status: 'active',
        })) || []
        setStaffRows(mapped)
      }
    }
    setLoadingStaff(false)
  }

  useEffect(() => {
    fetchStaff()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleAddStaff = async (staffData: any) => {
    let positionId: number | null = null
    const tableToUse = positionsTableName || 'positions'
    const { data: pos, error: posErr } = await supabase
      .from(tableToUse)
      .select('position_id')
      .eq('position_name', staffData.position)
      .maybeSingle()
    if (posErr && posErr.code !== 'PGRST116') {
      alert(`Lỗi lấy chức vụ: ${posErr.message}`)
      return
    }
    if (pos && pos.position_id) {
      positionId = pos.position_id as number
    } else {
      const { data: insertedPos, error: insertPosErr } = await supabase
        .from(tableToUse)
        .insert([{ position_name: staffData.position }])
        .select('position_id')
        .single()
      if (insertPosErr) {
        alert(`Lỗi tạo chức vụ: ${insertPosErr.message}`)
        return
      }
      positionId = insertedPos.position_id as number
    }

    const employeeId = parseInt(String(staffData.id).replace(/\D/g, ''), 10)
    const identityCard = parseInt(String(staffData.citizenId || '').replace(/\D/g, ''), 10)
    const phone = String(staffData.phone || '').replace(/\D/g, '')
    if (Number.isNaN(employeeId)) {
      alert('Mã nhân viên phải là số (ví dụ: 1, 2, 3).')
      return
    }

    const { error } = await supabase.from('Nhân viên').insert([
      {
        employee_id: employeeId,
        name: staffData.name,
        email: staffData.email,
        phone_number: phone,
        identity_card: Number.isNaN(identityCard) ? null : identityCard,
        position_id: positionId,
      },
    ])
    if (error) {
      alert(`Không thể thêm nhân viên: ${error.message}`)
      return
    }
    showToast('Thêm nhân viên thành công')
    await fetchStaff()
  }

  const handleUpdateStaff = async (staffData: any) => {
    const employeeId = parseInt(String(staffData.id).replace(/\D/g, ''), 10)
    let positionId: number | null = null
    const tableLookup = positionsTableName || 'positions'
    const { data: pos } = await supabase
      .from(tableLookup)
      .select('position_id')
      .eq('position_name', staffData.position)
      .maybeSingle()
    if (pos?.position_id) positionId = pos.position_id

    const identityCard = parseInt(String(staffData.citizenId || '').replace(/\D/g, ''), 10)
    const phone = String(staffData.phone || '').replace(/\D/g, '')

    const { error } = await supabase
      .from('Nhân viên')
      .update({
        name: staffData.name,
        email: staffData.email,
        phone_number: phone,
        identity_card: Number.isNaN(identityCard) ? null : identityCard,
        ...(positionId ? { position_id: positionId } : {}),
      })
      .eq('employee_id', employeeId)

    if (error) {
      alert(`Không thể cập nhật: ${error.message}`)
      return
    }
    setIsEditModalOpen(false)
    setEditTarget(null)
    showToast('Sửa nhân viên thành công')
    await fetchStaff()
  }

  const handleDeleteStaff = async (staff: StaffView) => {
    const employeeId = parseInt(staff.id, 10)
    const { error } = await supabase
      .from('Nhân viên')
      .delete()
      .eq('employee_id', employeeId)

    if (error) {
      alert(`Không thể xóa nhân viên: ${error.message}`)
      return
    }
    
    setIsDeleteModalOpen(false)
    setDeleteTarget(null)
    showToast('Xóa nhân viên thành công')
    await fetchStaff()
  }

  const staffData = staffRows
  const uniquePositions = ['all', ...((positions.length > 0 ? positions : Array.from(new Set(staffData.map(staff => staff.position)))))]

  const filteredStaffData = staffData.filter(staff => {
    const matchesSearch = staff.name.toLowerCase().includes(staffSearchTerm.toLowerCase()) ||
                         staff.email.toLowerCase().includes(staffSearchTerm.toLowerCase()) ||
                         staff.phone.includes(staffSearchTerm) ||
                         staff.id.toLowerCase().includes(staffSearchTerm.toLowerCase())
    
    const matchesPosition = selectedPosition === 'all' || staff.position === selectedPosition
    
    return matchesSearch && matchesPosition
  })

  return (
    <div className="categories">
      <h1 className="page-title">Nhân viên</h1>

      <div className="table-container">
        <div className="table-header">
          <h3>Danh sách Nhân viên</h3>
          <button 
            className="btn-primary"
            onClick={() => setIsAddStaffModalOpen(true)}
          >
            <Plus /> Thêm nhân viên
          </button>
        </div>
        
        <div className="filter-search-bar">
          <div className="search-container">
            <Search className="search-icon" />
            <input
              type="text"
              placeholder="Tìm kiếm nhân viên theo tên, email, số điện thoại..."
              value={staffSearchTerm}
              onChange={(e) => setStaffSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
          
          <div className="filter-container">
            <Filter className="filter-icon" />
            <select
              value={selectedPosition}
              onChange={(e) => setSelectedPosition(e.target.value)}
              className="filter-select"
            >
              {uniquePositions.map(position => (
                <option key={position} value={position}>
                  {position === 'all' ? 'Tất cả chức vụ' : position}
                </option>
              ))}
            </select>
          </div>
        </div>
        
        {loadingStaff && (
          <div className="no-results"><p>Đang tải danh sách nhân viên...</p></div>
        )}
        {staffError && (
          <div className="no-results"><p>Lỗi tải dữ liệu: {staffError}</p></div>
        )}
        <table>
          <thead>
            <tr>
              <th>Mã NV</th>
              <th>Họ tên</th>
              <th>Chức vụ</th>
              <th>Email</th>
              <th>Số điện thoại</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredStaffData.map((staff) => (
              <tr key={staff.id}>
                <td className="id-cell">{staff.id}</td>
                <td className="name-cell">{staff.name}</td>
                <td>{staff.position}</td>
                <td>{staff.email}</td>
                <td>{staff.phone}</td>
                <td>
                  <div className="action-buttons">
                    <button className="icon-btn" onClick={() => {
                      setEditTarget(staff)
                      setIsEditModalOpen(true)
                    }}>✏️</button>
                    <button className="icon-btn" onClick={() => {
                      setDeleteTarget(staff)
                      setIsDeleteModalOpen(true)
                    }}>🗑️</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {filteredStaffData.length === 0 && !loadingStaff && !staffError && (
          <div className="no-results">
            <p>Không tìm thấy nhân viên nào phù hợp với tiêu chí tìm kiếm.</p>
          </div>
        )}
      </div>

      <AddStaffModal
        isOpen={isAddStaffModalOpen}
        onClose={() => setIsAddStaffModalOpen(false)}
        onAddStaff={handleAddStaff}
      />

      <AddStaffModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSubmit={handleUpdateStaff}
        initialData={editTarget ? {
          id: editTarget.id,
          name: editTarget.name,
          phone: editTarget.phone,
          email: editTarget.email,
          position: editTarget.position,
          citizenId: editTarget.citizenId,
        } : undefined}
        title="Cập nhật nhân viên"
        submitLabel="Lưu thay đổi"
      />

      {isDeleteModalOpen && deleteTarget && (
        <div className="modal-overlay" onClick={() => setIsDeleteModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>Xác nhận xóa</h2>
              </div>
              <button className="close-btn" onClick={() => setIsDeleteModalOpen(false)}>
                <X />
              </button>
            </div>
            <div className="modal-body">
              <p>Bạn chắc chắn muốn xóa nhân viên <strong>{deleteTarget.name}</strong>?</p>
              <p>Hành động này không thể hoàn tác.</p>
            </div>
            <div className="modal-actions">
              <button 
                className="btn-cancel" 
                onClick={() => setIsDeleteModalOpen(false)}
              >
                Hủy
              </button>
              <button 
                className="btn-submit" 
                onClick={() => handleDeleteStaff(deleteTarget)}
              >
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast
        message={toastMessage}
        isVisible={toastVisible}
        onClose={() => setToastVisible(false)}
      />
    </div>
  )
}

export default Staff

