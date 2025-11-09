import { useEffect, useState } from 'react'
import { Users, UserCircle, Plus, Search, Filter, X } from 'lucide-react'
import AddStaffModal from './components/staff/AddStaffModal'
import AddCustomerModal from './components/customers/AddCustomerModal'
import Toast from '../../shared/components/Toast'
import { supabase } from '../../config/supabaseClient'
import './Categories.css'

const Categories = () => {
  const [activeTab, setActiveTab] = useState<'staff' | 'customers'>('staff')

  // States for filtering and searching staff
  const [staffSearchTerm, setStaffSearchTerm] = useState('')
  const [selectedPosition, setSelectedPosition] = useState('all')
  
  // States for add staff modal
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false)

  // Staff data from Supabase
  type StaffView = {
    id: string
    name: string
    position: string
    email: string
    phone: string
    citizenId?: string
    status: 'active' | 'inactive'
  }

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
    fetchCustomers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Handle add new staff
  const handleAddStaff = async (staffData: any) => {
    // Resolve position_id from positions table (create if missing)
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
      // eslint-disable-next-line no-alert
      alert(`Không thể thêm nhân viên: ${error.message}`)
      return
    }
    showToast('Thêm nhân viên thành công')
    await fetchStaff()
  }

  const handleUpdateStaff = async (staffData: any) => {
    const employeeId = parseInt(String(staffData.id).replace(/\D/g, ''), 10)
    // Resolve position id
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

  const handleAddCustomer = async (data: { id: string; name: string; phone: string; email: string; customerTypeName: string }) => {
    const typeTable = customerTypeTableName || 'Nhóm khách hàng'
    const { data: type } = await supabase
      .from(typeTable)
      .select('customer_type_id')
      .eq('customer_type_name', data.customerTypeName)
      .maybeSingle()
    const typeId = type?.customer_type_id
    if (!typeId) {
      alert('Không tìm thấy nhóm khách hàng đã chọn. Vui lòng thử lại.')
      return
    }
    const custTable = customersTableName || 'Khách hàng'
    const insert = await supabase
      .from(custTable)
      .insert([{ customer_id: data.id ? Number(data.id) : undefined, customer_name: data.name, customer_phone: data.phone, customer_email: data.email || null, customer_type_id: typeId }])
    if ((insert as any).error) {
      alert(`Không thể thêm khách hàng: ${(insert as any).error.message}`)
      return
    }
    setIsAddCustomerModalOpen(false)
    showToast('Thêm khách hàng thành công')
    await fetchCustomers()
  }

  const handleUpdateCustomer = async (data: { id: string; name: string; phone: string; email: string; customerTypeName: string }) => {
    const typeTable = customerTypeTableName || 'Nhóm khách hàng'
    const { data: type } = await supabase
      .from(typeTable)
      .select('customer_type_id')
      .eq('customer_type_name', data.customerTypeName)
      .maybeSingle()
    const typeId = type?.customer_type_id
    if (!typeId) {
      alert('Không tìm thấy nhóm khách hàng đã chọn. Vui lòng thử lại.')
      return
    }
    const custTable = customersTableName || 'Khách hàng'
    const update = await supabase
      .from(custTable)
      .update({ customer_name: data.name, customer_phone: data.phone, customer_email: data.email || null, customer_type_id: typeId })
      .eq('customer_id', Number(data.id))
    if ((update as any).error) {
      alert(`Không thể cập nhật khách hàng: ${(update as any).error.message}`)
      return
    }
    setIsEditCustomerModalOpen(false)
    setEditCustomerTarget(null)
    showToast('Sửa khách hàng thành công')
    await fetchCustomers()
  }

  const handleDeleteCustomer = async (cust: CustomerView) => {
    const custTable = customersTableName || 'Khách hàng'
    const del = await supabase
      .from(custTable)
      .delete()
      .eq('customer_id', Number(cust.id))
    if ((del as any).error) {
      alert(`Không thể xóa khách hàng: ${(del as any).error.message}`)
      return
    }
    setIsDeleteCustomerModalOpen(false)
    setDeleteCustomerTarget(null)
    showToast('Xóa khách hàng thành công')
    await fetchCustomers()
  }

  // Data source now comes from Supabase
  const staffData = staffRows

  // Customers state
  type CustomerView = {
    id: string
    name: string
    email: string
    phone: string
    customerType: string
  }

  const [customersRows, setCustomersRows] = useState<CustomerView[]>([])
  const [loadingCustomers, setLoadingCustomers] = useState<boolean>(false)
  const [customersError, setCustomersError] = useState<string | null>(null)
  const [customerTypeTableName, setCustomerTypeTableName] = useState<string | null>(null)
  const [customersTableName, setCustomersTableName] = useState<string | null>(null)
  const [customerSearchTerm, setCustomerSearchTerm] = useState('')
  const [selectedCustomerType, setSelectedCustomerType] = useState('all')
  const [customerTypeNames, setCustomerTypeNames] = useState<string[]>([])
  const [isAddCustomerModalOpen, setIsAddCustomerModalOpen] = useState(false)
  const [isEditCustomerModalOpen, setIsEditCustomerModalOpen] = useState(false)
  const [editCustomerTarget, setEditCustomerTarget] = useState<CustomerView | null>(null)
  const [isDeleteCustomerModalOpen, setIsDeleteCustomerModalOpen] = useState(false)
  const [deleteCustomerTarget, setDeleteCustomerTarget] = useState<CustomerView | null>(null)

  // Toast state
  const [toastMessage, setToastMessage] = useState('')
  const [toastVisible, setToastVisible] = useState(false)

  const showToast = (message: string) => {
    setToastMessage(message)
    setToastVisible(true)
  }

  const resolveCustomerTypeTable = async (): Promise<{ map: Record<string, string>; table: string | null; error?: string }> => {
    const candidates = ['Nhóm khách hàng', 'nhóm khách hàng', 'customer_types', 'customer_type']
    for (const table of candidates) {
      const { data, error } = await supabase.from(table).select('customer_type_id, customer_type_name')
      if (!error && Array.isArray(data)) {
        const map: Record<string, string> = {}
        data.forEach((r: any) => {
          map[String(r.customer_type_id)] = String(r.customer_type_name ?? '')
        })
        return { map, table }
      }
    }
    return { map: {}, table: null, error: 'Không tìm thấy bảng nhóm khách hàng phù hợp' }
  }

  const fetchCustomers = async () => {
    setLoadingCustomers(true)
    setCustomersError(null)

    const [typeRes, customersRes] = await Promise.all([
      resolveCustomerTypeTable(),
      (async () => {
        const custCandidates = ['Khách hàng', 'khách hàng', 'customers', 'customer']
        for (const table of custCandidates) {
          const { data, error } = await supabase
            .from(table)
            .select('customer_id, customer_name, customer_email, customer_phone, customer_type_id')
            .order('customer_id', { ascending: true })
          if (!error && Array.isArray(data)) {
            return { data, table }
          }
        }
        return { data: null, table: null, error: 'Không tìm thấy bảng khách hàng phù hợp' as any }
      })(),
    ])

    if (typeRes.error) {
      setCustomersError(typeRes.error)
      setCustomersRows([])
      setLoadingCustomers(false)
      return
    }

    if (!customersRes.data) {
      setCustomersError('Không thể tải danh sách khách hàng')
      setCustomersRows([])
      setLoadingCustomers(false)
      return
    }

    setCustomerTypeTableName(typeRes.table)
    setCustomersTableName((customersRes as any).table || null)

    const rows: CustomerView[] = (customersRes.data as any[]).map((r) => ({
      id: String(r.customer_id),
      name: String(r.customer_name),
      email: String(r.customer_email ?? ''),
      phone: String(r.customer_phone ?? ''),
      customerType: typeRes.map[String(r.customer_type_id)] || '',
    }))
    setCustomersRows(rows)
    setCustomerTypeNames(Object.values(typeRes.map))
    setLoadingCustomers(false)
  }

  const customersData = customersRows
  const filteredCustomersData = customersData.filter((c) => {
    const q = customerSearchTerm.toLowerCase()
    const matchesSearch =
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      c.id.toLowerCase().includes(q)
    const matchesType = selectedCustomerType === 'all' || c.customerType === selectedCustomerType
    return matchesSearch && matchesType
  })

  // Get unique positions for filter
  const uniquePositions = ['all', ...((positions.length > 0 ? positions : Array.from(new Set(staffData.map(staff => staff.position)))))]

  // Filter staff data based on search term and position
  const filteredStaffData = staffData.filter(staff => {
    const matchesSearch = staff.name.toLowerCase().includes(staffSearchTerm.toLowerCase()) ||
                         staff.email.toLowerCase().includes(staffSearchTerm.toLowerCase()) ||
                         staff.phone.includes(staffSearchTerm) ||
                         staff.id.toLowerCase().includes(staffSearchTerm.toLowerCase())
    
    const matchesPosition = selectedPosition === 'all' || staff.position === selectedPosition
    
    return matchesSearch && matchesPosition
  })

  const tabs = [
    { id: 'staff' as const, label: 'Nhân viên', icon: UserCircle },
    { id: 'customers' as const, label: 'Khách hàng', icon: Users },
  ]

  const renderContent = () => {
    switch (activeTab) {
      case 'staff':
        return (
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
            
            {/* Filter and Search Bar */}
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
            
            {filteredStaffData.length === 0 && (
              <div className="no-results">
                <p>Không tìm thấy nhân viên nào phù hợp với tiêu chí tìm kiếm.</p>
              </div>
            )}
          </div>
        )

      case 'customers':
        return (
          <div className="table-container">
            <div className="table-header">
              <h3>Danh sách Khách hàng</h3>
              <button className="btn-primary" onClick={() => setIsAddCustomerModalOpen(true)}>
                <Plus /> Thêm khách hàng
              </button>
            </div>
            {/* Filter and Search Bar for Customers */}
            <div className="filter-search-bar">
              <div className="search-container">
                <Search className="search-icon" />
                <input
                  type="text"
                  placeholder="Tìm kiếm khách hàng theo tên, email, SĐT, mã..."
                  value={customerSearchTerm}
                  onChange={(e) => setCustomerSearchTerm(e.target.value)}
                  className="search-input"
                />
              </div>

              <div className="filter-container">
                <Filter className="filter-icon" />
                <select
                  value={selectedCustomerType}
                  onChange={(e) => setSelectedCustomerType(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">Tất cả nhóm</option>
                  {customerTypeNames.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>
            </div>
            
            {loadingCustomers && (
              <div className="no-results"><p>Đang tải danh sách khách hàng...</p></div>
            )}
            {customersError && (
              <div className="no-results"><p>Lỗi tải dữ liệu: {customersError}</p></div>
            )}
            <table>
              <thead>
                <tr>
                  <th>Mã KH</th>
                  <th>Họ tên</th>
                  <th>Email</th>
                  <th>Số điện thoại</th>
                  <th>Nhóm khách hàng</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomersData.map((customer) => (
                  <tr key={customer.id}>
                    <td className="id-cell">{customer.id}</td>
                    <td className="name-cell">{customer.name}</td>
                    <td>{customer.email}</td>
                    <td>{customer.phone}</td>
                    <td>{customer.customerType}</td>
                    <td>
                      <div className="action-buttons">
                        <button className="icon-btn" onClick={()=>{ setEditCustomerTarget(customer); setIsEditCustomerModalOpen(true) }}>✏️</button>
                        <button className="icon-btn" onClick={()=>{ setDeleteCustomerTarget(customer); setIsDeleteCustomerModalOpen(true) }}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            {customersData.length === 0 && !loadingCustomers && !customersError && (
              <div className="no-results">
                <p>Không có dữ liệu khách hàng.</p>
              </div>
            )}
          </div>
        )
    }
  }

  return (
    <div className="categories">
      <h1 className="page-title">Danh mục</h1>

      {/* Tabs */}
      <div className="tabs-container">
        {tabs.map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              className={`tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon className="tab-icon" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Content */}
      <div className="tab-content">
        {renderContent()}
      </div>

      {/* Add Staff Modal */}
      <AddStaffModal
        isOpen={isAddStaffModalOpen}
        onClose={() => setIsAddStaffModalOpen(false)}
        onAddStaff={handleAddStaff}
      />

      {/* Edit Staff Modal */}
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

      {/* Delete Confirmation Modal */}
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

      {/* Customer Modals */}
      <AddCustomerModal
        isOpen={isAddCustomerModalOpen}
        onClose={() => setIsAddCustomerModalOpen(false)}
        onSubmit={handleAddCustomer}
        title="Thêm khách hàng"
        submitLabel="Thêm khách hàng"
      />
      <AddCustomerModal
        isOpen={isEditCustomerModalOpen}
        onClose={() => setIsEditCustomerModalOpen(false)}
        onSubmit={handleUpdateCustomer}
        initialData={editCustomerTarget ? {
          id: editCustomerTarget.id,
          name: editCustomerTarget.name,
          phone: editCustomerTarget.phone,
          email: editCustomerTarget.email,
          customerTypeName: editCustomerTarget.customerType,
        } : undefined}
        title="Cập nhật khách hàng"
        submitLabel="Lưu thay đổi"
      />

      {isDeleteCustomerModalOpen && deleteCustomerTarget && (
        <div className="modal-overlay" onClick={() => setIsDeleteCustomerModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>Xác nhận xóa</h2>
              </div>
              <button className="close-btn" onClick={() => setIsDeleteCustomerModalOpen(false)}>
                <X />
              </button>
            </div>
            <div className="modal-body">
              <p>Bạn chắc chắn muốn xóa khách hàng <strong>{deleteCustomerTarget.name}</strong>?</p>
              <p>Hành động này không thể hoàn tác.</p>
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setIsDeleteCustomerModalOpen(false)}>Hủy</button>
              <button className="btn-submit" onClick={() => handleDeleteCustomer(deleteCustomerTarget)}>Xóa</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      <Toast
        message={toastMessage}
        isVisible={toastVisible}
        onClose={() => setToastVisible(false)}
      />
    </div>
  )
}

export default Categories

