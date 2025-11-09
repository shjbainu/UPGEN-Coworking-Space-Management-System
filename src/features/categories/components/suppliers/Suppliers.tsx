import { useEffect, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import Toast from '../../../../shared/components/Toast'
import { supabase } from '../../../../config/supabaseClient'
import '../../Categories.css'
import '../staff/AddStaffModal.css'

type SupplierView = {
  id: string
  name: string
  phone: string
  email: string
}

const Suppliers = () => {
  const [supplierSearchTerm, setSupplierSearchTerm] = useState('')
  const [isAddSupplierModalOpen, setIsAddSupplierModalOpen] = useState(false)
  const [suppliersRows, setSuppliersRows] = useState<SupplierView[]>([])
  const [loadingSuppliers, setLoadingSuppliers] = useState<boolean>(false)
  const [suppliersError, setSuppliersError] = useState<string | null>(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<SupplierView | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<SupplierView | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [toastVisible, setToastVisible] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    id: '',
    name: '',
    phone: '',
    email: '',
  })

  const showToast = (message: string) => {
    setToastMessage(message)
    setToastVisible(true)
  }

  const fetchSuppliers = async () => {
    setLoadingSuppliers(true)
    setSuppliersError(null)

    const candidates = ['nhà cung cấp', 'Nhà cung cấp', 'suppliers', 'supplier']
    for (const table of candidates) {
      const { data, error } = await supabase
        .from(table)
        .select('supplier_id, supplier_name, supplier_phone, supplier_email')
        .order('supplier_id', { ascending: true })
      
      if (!error && Array.isArray(data)) {
        const mapped: SupplierView[] = (data as any[]).map((r) => ({
          id: String(r.supplier_id),
          name: String(r.supplier_name ?? ''),
          phone: String(r.supplier_phone ?? ''),
          email: String(r.supplier_email ?? ''),
        }))
        setSuppliersRows(mapped)
        setLoadingSuppliers(false)
        return
      }
    }
    
    setSuppliersError('Không thể tải danh sách nhà cung cấp')
    setSuppliersRows([])
    setLoadingSuppliers(false)
  }

  useEffect(() => {
    fetchSuppliers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleAddSupplier = async () => {
    if (!formData.name.trim()) {
      alert('Vui lòng nhập tên nhà cung cấp')
      return
    }

    // Nếu mã nhà cung cấp để trống, tự động tạo mã tăng dần
    let supplierId: number | undefined = undefined
    if (!formData.id.trim()) {
      // Lấy mã lớn nhất hiện có
      const candidates = ['nhà cung cấp', 'Nhà cung cấp', 'suppliers', 'supplier']
      let maxId = 0
      
      for (const table of candidates) {
        const { data, error } = await supabase
          .from(table)
          .select('supplier_id')
          .order('supplier_id', { ascending: false })
          .limit(1)
        
        if (!error && data && data.length > 0) {
          const currentMaxId = Number(data[0].supplier_id) || 0
          maxId = Math.max(maxId, currentMaxId)
          break
        }
      }
      
      // Tăng lên 1
      supplierId = maxId + 1
    } else {
      supplierId = Number(formData.id)
      if (isNaN(supplierId)) {
        alert('Mã nhà cung cấp phải là số')
        return
      }
    }

    const candidates = ['nhà cung cấp', 'Nhà cung cấp', 'suppliers', 'supplier']
    for (const table of candidates) {
      const { error } = await supabase.from(table).insert([
        {
          supplier_id: supplierId,
          supplier_name: formData.name,
          supplier_phone: formData.phone || null,
          supplier_email: formData.email || null,
        },
      ])
      
      if (!error) {
        showToast('Thêm nhà cung cấp thành công')
        setIsAddSupplierModalOpen(false)
        setFormData({ id: '', name: '', phone: '', email: '' })
        await fetchSuppliers()
        return
      }
    }
    
    alert('Không thể thêm nhà cung cấp')
  }

  const handleUpdateSupplier = async () => {
    if (!formData.name.trim()) {
      alert('Vui lòng nhập tên nhà cung cấp')
      return
    }

    const candidates = ['nhà cung cấp', 'Nhà cung cấp', 'suppliers', 'supplier']
    for (const table of candidates) {
      const { error } = await supabase
        .from(table)
        .update({
          supplier_name: formData.name,
          supplier_phone: formData.phone || null,
          supplier_email: formData.email || null,
        })
        .eq('supplier_id', Number(editTarget?.id))
      
      if (!error) {
        showToast('Sửa nhà cung cấp thành công')
        setIsEditModalOpen(false)
        setEditTarget(null)
        setFormData({ id: '', name: '', phone: '', email: '' })
        await fetchSuppliers()
        return
      }
    }
    
    alert('Không thể cập nhật nhà cung cấp')
  }

  const handleDeleteSupplier = async (supplier: SupplierView) => {
    const candidates = ['nhà cung cấp', 'Nhà cung cấp', 'suppliers', 'supplier']
    for (const table of candidates) {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('supplier_id', Number(supplier.id))
      
      if (!error) {
        setIsDeleteModalOpen(false)
        setDeleteTarget(null)
        showToast('Xóa nhà cung cấp thành công')
        await fetchSuppliers()
        return
      }
    }
    
    alert('Không thể xóa nhà cung cấp')
  }

  const suppliersData = suppliersRows
  const filteredSuppliersData = suppliersData.filter((supplier) => {
    const q = supplierSearchTerm.toLowerCase()
    const matchesSearch =
      supplier.name.toLowerCase().includes(q) ||
      supplier.email.toLowerCase().includes(q) ||
      supplier.phone.includes(q) ||
      supplier.id.toLowerCase().includes(q)
    return matchesSearch
  })

  return (
    <div className="categories">
      <h1 className="page-title">Nhà cung cấp</h1>

      <div className="table-container">
        <div className="table-header">
          <h3>Danh sách Nhà cung cấp</h3>
          <button 
            className="btn-primary"
            onClick={() => {
              setFormData({ id: '', name: '', phone: '', email: '' })
              setIsAddSupplierModalOpen(true)
            }}
          >
            <Plus /> Thêm nhà cung cấp
          </button>
        </div>
        
        <div className="filter-search-bar">
          <div className="search-container">
            <Search className="search-icon" />
            <input
              type="text"
              placeholder="Tìm kiếm nhà cung cấp theo tên, email, số điện thoại..."
              value={supplierSearchTerm}
              onChange={(e) => setSupplierSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
        </div>
        
        {loadingSuppliers && (
          <div className="no-results"><p>Đang tải danh sách nhà cung cấp...</p></div>
        )}
        {suppliersError && (
          <div className="no-results"><p>Lỗi tải dữ liệu: {suppliersError}</p></div>
        )}
        <table>
          <thead>
            <tr>
              <th>Mã NCC</th>
              <th>Tên nhà cung cấp</th>
              <th>Số điện thoại</th>
              <th>Email</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredSuppliersData.map((supplier) => (
              <tr key={supplier.id}>
                <td className="id-cell">{supplier.id}</td>
                <td className="name-cell">{supplier.name}</td>
                <td>{supplier.phone}</td>
                <td>{supplier.email}</td>
                <td>
                  <div className="action-buttons">
                    <button className="icon-btn" onClick={() => {
                      setEditTarget(supplier)
                      setFormData({
                        id: supplier.id,
                        name: supplier.name,
                        phone: supplier.phone,
                        email: supplier.email,
                      })
                      setIsEditModalOpen(true)
                    }}>✏️</button>
                    <button className="icon-btn" onClick={() => {
                      setDeleteTarget(supplier)
                      setIsDeleteModalOpen(true)
                    }}>🗑️</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {filteredSuppliersData.length === 0 && !loadingSuppliers && !suppliersError && (
          <div className="no-results">
            <p>Không tìm thấy nhà cung cấp nào phù hợp với tiêu chí tìm kiếm.</p>
          </div>
        )}
      </div>

      {/* Add Supplier Modal */}
      {isAddSupplierModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAddSupplierModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>Thêm nhà cung cấp</h2>
              </div>
              <button className="close-btn" onClick={() => setIsAddSupplierModalOpen(false)}>
                <X />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Mã nhà cung cấp</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.id}
                    onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                    placeholder="Tự động nếu để trống"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Tên nhà cung cấp *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Số điện thoại</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-input"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button 
                className="btn-cancel" 
                onClick={() => setIsAddSupplierModalOpen(false)}
              >
                Hủy
              </button>
              <button 
                className="btn-submit" 
                onClick={handleAddSupplier}
              >
                Thêm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Supplier Modal */}
      {isEditModalOpen && editTarget && (
        <div className="modal-overlay" onClick={() => setIsEditModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>Cập nhật nhà cung cấp</h2>
              </div>
              <button className="close-btn" onClick={() => setIsEditModalOpen(false)}>
                <X />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Mã nhà cung cấp</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.id}
                    disabled
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Tên nhà cung cấp *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Số điện thoại</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-input"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button 
                className="btn-cancel" 
                onClick={() => setIsEditModalOpen(false)}
              >
                Hủy
              </button>
              <button 
                className="btn-submit" 
                onClick={handleUpdateSupplier}
              >
                Lưu
              </button>
            </div>
          </div>
        </div>
      )}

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
              <p>Bạn chắc chắn muốn xóa nhà cung cấp <strong>{deleteTarget.name}</strong>?</p>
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
                onClick={() => handleDeleteSupplier(deleteTarget)}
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

export default Suppliers

