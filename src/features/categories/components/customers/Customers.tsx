import { useEffect, useState } from 'react'
import { Plus, Search, Filter, X } from 'lucide-react'
import AddCustomerModal from './AddCustomerModal'
import Toast from '../../../../shared/components/Toast'
import { supabase } from '../../../../config/supabaseClient'
import '../../Categories.css'

type CustomerView = {
  id: string
  name: string
  email: string
  phone: string
  customerType: string
}

type CustomerTypeView = {
  id: string
  name: string
  discount: number | null
}

const Customers = () => {
  // Tab state
  const [activeTab, setActiveTab] = useState<'customers' | 'customerTypes'>('customers')

  // Customers state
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

  // Customer Types state
  const [customerTypesRows, setCustomerTypesRows] = useState<CustomerTypeView[]>([])
  const [loadingCustomerTypes, setLoadingCustomerTypes] = useState<boolean>(false)
  const [customerTypesError, setCustomerTypesError] = useState<string | null>(null)
  const [customerTypeSearchTerm, setCustomerTypeSearchTerm] = useState('')
  const [isAddCustomerTypeModalOpen, setIsAddCustomerTypeModalOpen] = useState(false)
  const [isEditCustomerTypeModalOpen, setIsEditCustomerTypeModalOpen] = useState(false)
  const [editCustomerTypeTarget, setEditCustomerTypeTarget] = useState<CustomerTypeView | null>(null)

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

  useEffect(() => {
    fetchCustomers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (activeTab === 'customerTypes') {
      fetchCustomerTypes()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab])

  const fetchCustomerTypes = async () => {
    setLoadingCustomerTypes(true)
    setCustomerTypesError(null)

    try {
      const candidates = ['nhóm khách hàng', 'Nhóm khách hàng', 'customer_types', 'customer_type']
      for (const table of candidates) {
        const { data, error } = await supabase
          .from(table)
          .select('customer_type_id, customer_type_name, discount')
          .order('customer_type_id', { ascending: true })
        
        if (!error && Array.isArray(data)) {
          setCustomerTypeTableName(table)
          const rows: CustomerTypeView[] = (data as any[]).map((r) => ({
            id: String(r.customer_type_id),
            name: String(r.customer_type_name || ''),
            discount: r.discount != null ? Number(r.discount) : null,
          }))
          setCustomerTypesRows(rows)
          setLoadingCustomerTypes(false)
          return
        }
      }
      setCustomerTypesError('Không thể tải danh sách nhóm khách hàng')
      setCustomerTypesRows([])
    } catch (error) {
      setCustomerTypesError('Không thể tải danh sách nhóm khách hàng')
      setCustomerTypesRows([])
    } finally {
      setLoadingCustomerTypes(false)
    }
  }

  const handleAddCustomerType = async (data: { id: string; name: string; discount: string }) => {
    const table = customerTypeTableName || 'nhóm khách hàng'
    const discountValue = data.discount.trim() === '' ? null : Number(data.discount)
    
    try {
      const { error } = await supabase
        .from(table)
        .insert([{
          customer_type_id: data.id ? Number(data.id) : undefined,
          customer_type_name: data.name,
          discount: discountValue
        }])
      
      if (error) {
        alert(`Không thể thêm nhóm khách hàng: ${error.message}`)
        return
      }
      
      setIsAddCustomerTypeModalOpen(false)
      showToast('Thêm nhóm khách hàng thành công')
      await fetchCustomerTypes()
    } catch (error) {
      alert('Không thể thêm nhóm khách hàng')
    }
  }

  const handleUpdateCustomerType = async (data: { id: string; name: string; discount: string }) => {
    const table = customerTypeTableName || 'nhóm khách hàng'
    const discountValue = data.discount.trim() === '' ? null : Number(data.discount)
    
    try {
      const { error } = await supabase
        .from(table)
        .update({
          customer_type_name: data.name,
          discount: discountValue
        })
        .eq('customer_type_id', Number(data.id))
      
      if (error) {
        alert(`Không thể cập nhật nhóm khách hàng: ${error.message}`)
        return
      }
      
      setIsEditCustomerTypeModalOpen(false)
      setEditCustomerTypeTarget(null)
      showToast('Cập nhật nhóm khách hàng thành công')
      await fetchCustomerTypes()
    } catch (error) {
      alert('Không thể cập nhật nhóm khách hàng')
    }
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

  const customerTypesData = customerTypesRows
  const filteredCustomerTypesData = customerTypesData.filter((ct) => {
    const q = customerTypeSearchTerm.toLowerCase()
    return (
      ct.id.toLowerCase().includes(q) ||
      ct.name.toLowerCase().includes(q)
    )
  })

  return (
    <div className="categories">
      <h1 className="page-title">Khách hàng</h1>

      {/* Tabs */}
      <div style={{display: 'flex', gap: '1rem', marginBottom: '1rem', borderBottom: '2px solid #e2e8f0'}}>
        <button
          onClick={() => setActiveTab('customers')}
          style={{
            padding: '0.75rem 1.5rem',
            background: activeTab === 'customers' ? '#3b82f6' : 'transparent',
            color: activeTab === 'customers' ? 'white' : '#64748b',
            border: 'none',
            borderBottom: activeTab === 'customers' ? '2px solid #3b82f6' : '2px solid transparent',
            borderRadius: '8px 8px 0 0',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          Danh sách Khách hàng
        </button>
        <button
          onClick={() => setActiveTab('customerTypes')}
          style={{
            padding: '0.75rem 1.5rem',
            background: activeTab === 'customerTypes' ? '#3b82f6' : 'transparent',
            color: activeTab === 'customerTypes' ? 'white' : '#64748b',
            border: 'none',
            borderBottom: activeTab === 'customerTypes' ? '2px solid #3b82f6' : '2px solid transparent',
            borderRadius: '8px 8px 0 0',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          Danh sách nhóm khách hàng
        </button>
      </div>

      {/* Customers Tab */}
      {activeTab === 'customers' && (
      <div className="table-container">
        <div className="table-header">
          <h3>Danh sách Khách hàng</h3>
          <button className="btn-primary" onClick={() => setIsAddCustomerModalOpen(true)}>
            <Plus /> Thêm khách hàng
          </button>
        </div>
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
        
        {filteredCustomersData.length === 0 && !loadingCustomers && !customersError && (
          <div className="no-results">
            <p>Không có dữ liệu khách hàng.</p>
          </div>
        )}
      </div>
      )}

      {/* Customer Types Tab */}
      {activeTab === 'customerTypes' && (
      <div className="table-container">
        <div className="table-header">
          <h3>Danh sách nhóm khách hàng</h3>
          <button className="btn-primary" onClick={() => setIsAddCustomerTypeModalOpen(true)}>
            <Plus /> Thêm nhóm khách hàng
          </button>
        </div>
        <div className="filter-search-bar">
          <div className="search-container">
            <Search className="search-icon" />
            <input
              type="text"
              placeholder="Tìm kiếm nhóm khách hàng theo mã, tên..."
              value={customerTypeSearchTerm}
              onChange={(e) => setCustomerTypeSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
        </div>
        
        {loadingCustomerTypes && (
          <div className="no-results"><p>Đang tải danh sách nhóm khách hàng...</p></div>
        )}
        {customerTypesError && (
          <div className="no-results"><p>Lỗi tải dữ liệu: {customerTypesError}</p></div>
        )}
        <table>
          <thead>
            <tr>
              <th>Mã nhóm</th>
              <th>Tên nhóm</th>
              <th>Giảm giá</th>
            </tr>
          </thead>
          <tbody>
            {filteredCustomerTypesData.map((customerType) => (
              <tr 
                key={customerType.id}
                onClick={() => {
                  setEditCustomerTypeTarget(customerType)
                  setIsEditCustomerTypeModalOpen(true)
                }}
                style={{ cursor: 'pointer' }}
              >
                <td className="id-cell">{customerType.id}</td>
                <td className="name-cell">{customerType.name}</td>
                <td>{customerType.discount != null ? `${customerType.discount}%` : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {filteredCustomerTypesData.length === 0 && !loadingCustomerTypes && !customerTypesError && (
          <div className="no-results">
            <p>Không có dữ liệu nhóm khách hàng.</p>
          </div>
        )}
      </div>
      )}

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

      {/* Add Customer Type Modal */}
      {isAddCustomerTypeModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAddCustomerTypeModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>Thêm nhóm khách hàng</h2>
              </div>
              <button className="close-btn" onClick={() => setIsAddCustomerTypeModalOpen(false)}>
                <X />
              </button>
            </div>
            <CustomerTypeForm
              onSubmit={handleAddCustomerType}
              onCancel={() => setIsAddCustomerTypeModalOpen(false)}
              submitLabel="Thêm nhóm khách hàng"
            />
          </div>
        </div>
      )}

      {/* Edit Customer Type Modal */}
      {isEditCustomerTypeModalOpen && editCustomerTypeTarget && (
        <div className="modal-overlay" onClick={() => setIsEditCustomerTypeModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>Cập nhật nhóm khách hàng</h2>
              </div>
              <button className="close-btn" onClick={() => setIsEditCustomerTypeModalOpen(false)}>
                <X />
              </button>
            </div>
            <CustomerTypeForm
              initialData={{
                id: editCustomerTypeTarget.id,
                name: editCustomerTypeTarget.name,
                discount: editCustomerTypeTarget.discount != null ? String(editCustomerTypeTarget.discount) : ''
              }}
              onSubmit={handleUpdateCustomerType}
              onCancel={() => {
                setIsEditCustomerTypeModalOpen(false)
                setEditCustomerTypeTarget(null)
              }}
              submitLabel="Lưu thay đổi"
            />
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

// Customer Type Form Component
type CustomerTypeFormProps = {
  initialData?: {
    id: string
    name: string
    discount: string
  }
  onSubmit: (data: { id: string; name: string; discount: string }) => void
  onCancel: () => void
  submitLabel: string
}

const CustomerTypeForm = ({ initialData, onSubmit, onCancel, submitLabel }: CustomerTypeFormProps) => {
  const [id, setId] = useState(initialData?.id || '')
  const [name, setName] = useState(initialData?.name || '')
  const [discount, setDiscount] = useState(initialData?.discount || '')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      alert('Vui lòng nhập tên nhóm khách hàng')
      return
    }
    onSubmit({ id, name, discount })
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="modal-body">
        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: '#0f172a' }}>
            Mã nhóm khách hàng {!initialData && '(tùy chọn)'}
          </label>
          <input
            type="text"
            value={id}
            onChange={(e) => setId(e.target.value)}
            disabled={!!initialData}
            style={{
              width: '100%',
              padding: '0.75rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              fontSize: '1rem',
              background: initialData ? '#f3f4f6' : 'white'
            }}
            placeholder={initialData ? undefined : "Để trống để tự động tạo mã"}
          />
        </div>

        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: '#0f172a' }}>
            Tên nhóm khách hàng *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            style={{
              width: '100%',
              padding: '0.75rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              fontSize: '1rem'
            }}
            placeholder="Nhập tên nhóm khách hàng"
          />
        </div>

        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: '#0f172a' }}>
            Giảm giá (%)
          </label>
          <input
            type="number"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            min="0"
            max="100"
            style={{
              width: '100%',
              padding: '0.75rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              fontSize: '1rem'
            }}
            placeholder="Nhập phần trăm giảm giá (tùy chọn)"
          />
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn-cancel" onClick={onCancel}>
          Hủy
        </button>
        <button type="submit" className="btn-submit">
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

export default Customers

