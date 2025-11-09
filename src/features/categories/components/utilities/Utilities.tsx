import { useEffect, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import Toast from '../../../../shared/components/Toast'
import { supabase } from '../../../../config/supabaseClient'
import '../../Categories.css'
import '../staff/AddStaffModal.css'

type UtilityView = {
  id: string
  name: string
  description: string
}

const Utilities = () => {
  const [utilitySearchTerm, setUtilitySearchTerm] = useState('')
  const [isAddUtilityModalOpen, setIsAddUtilityModalOpen] = useState(false)
  const [utilitiesRows, setUtilitiesRows] = useState<UtilityView[]>([])
  const [loadingUtilities, setLoadingUtilities] = useState<boolean>(false)
  const [utilitiesError, setUtilitiesError] = useState<string | null>(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<UtilityView | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<UtilityView | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [toastVisible, setToastVisible] = useState(false)

  // Form state
  const [formData, setFormData] = useState({
    id: '',
    name: '',
    description: '',
  })

  const showToast = (message: string) => {
    setToastMessage(message)
    setToastVisible(true)
  }

  const fetchUtilities = async () => {
    setLoadingUtilities(true)
    setUtilitiesError(null)

    const candidates = ['tiện ích', 'Tiện ích', 'utilities', 'utility']
    for (const table of candidates) {
      const { data, error } = await supabase
        .from(table)
        .select('utility_id, utility_name, description')
        .order('utility_id', { ascending: true })
      
      if (!error && Array.isArray(data)) {
        const mapped: UtilityView[] = (data as any[]).map((r) => ({
          id: String(r.utility_id),
          name: String(r.utility_name ?? ''),
          description: String(r.description ?? ''),
        }))
        setUtilitiesRows(mapped)
        setLoadingUtilities(false)
        return
      }
    }
    
    setUtilitiesError('Không thể tải danh sách tiện ích')
    setUtilitiesRows([])
    setLoadingUtilities(false)
  }

  useEffect(() => {
    fetchUtilities()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleAddUtility = async () => {
    if (!formData.name.trim()) {
      alert('Vui lòng nhập tên tiện ích')
      return
    }

    // Nếu mã tiện ích để trống, tự động tạo mã tăng dần
    let utilityId: number | undefined = undefined
    if (!formData.id.trim()) {
      // Lấy mã lớn nhất hiện có
      const candidates = ['tiện ích', 'Tiện ích', 'utilities', 'utility']
      let maxId = 0
      
      for (const table of candidates) {
        const { data, error } = await supabase
          .from(table)
          .select('utility_id')
          .order('utility_id', { ascending: false })
          .limit(1)
        
        if (!error && data && data.length > 0) {
          const currentMaxId = Number(data[0].utility_id) || 0
          maxId = Math.max(maxId, currentMaxId)
          break
        }
      }
      
      // Tăng lên 1
      utilityId = maxId + 1
    } else {
      utilityId = Number(formData.id)
      if (isNaN(utilityId)) {
        alert('Mã tiện ích phải là số')
        return
      }
    }

    const candidates = ['tiện ích', 'Tiện ích', 'utilities', 'utility']
    for (const table of candidates) {
      const { error } = await supabase.from(table).insert([
        {
          utility_id: utilityId,
          utility_name: formData.name,
          description: formData.description || null,
        },
      ])
      
      if (!error) {
        showToast('Thêm tiện ích thành công')
        setIsAddUtilityModalOpen(false)
        setFormData({ id: '', name: '', description: '' })
        await fetchUtilities()
        return
      }
    }
    
    alert('Không thể thêm tiện ích')
  }

  const handleUpdateUtility = async () => {
    if (!formData.name.trim()) {
      alert('Vui lòng nhập tên tiện ích')
      return
    }

    const candidates = ['tiện ích', 'Tiện ích', 'utilities', 'utility']
    for (const table of candidates) {
      const { error } = await supabase
        .from(table)
        .update({
          utility_name: formData.name,
          description: formData.description || null,
        })
        .eq('utility_id', Number(editTarget?.id))
      
      if (!error) {
        showToast('Sửa tiện ích thành công')
        setIsEditModalOpen(false)
        setEditTarget(null)
        setFormData({ id: '', name: '', description: '' })
        await fetchUtilities()
        return
      }
    }
    
    alert('Không thể cập nhật tiện ích')
  }

  const handleDeleteUtility = async (utility: UtilityView) => {
    const candidates = ['tiện ích', 'Tiện ích', 'utilities', 'utility']
    for (const table of candidates) {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('utility_id', Number(utility.id))
      
      if (!error) {
        setIsDeleteModalOpen(false)
        setDeleteTarget(null)
        showToast('Xóa tiện ích thành công')
        await fetchUtilities()
        return
      }
    }
    
    alert('Không thể xóa tiện ích')
  }

  const utilitiesData = utilitiesRows
  const filteredUtilitiesData = utilitiesData.filter((utility) => {
    const q = utilitySearchTerm.toLowerCase()
    const matchesSearch =
      utility.name.toLowerCase().includes(q) ||
      utility.description.toLowerCase().includes(q) ||
      utility.id.toLowerCase().includes(q)
    return matchesSearch
  })

  return (
    <div className="categories">
      <h1 className="page-title">Tiện ích</h1>

      <div className="table-container">
        <div className="table-header">
          <h3>Danh sách Tiện ích</h3>
          <button 
            className="btn-primary"
            onClick={() => {
              setFormData({ id: '', name: '', description: '' })
              setIsAddUtilityModalOpen(true)
            }}
          >
            <Plus /> Thêm tiện ích
          </button>
        </div>
        
        <div className="filter-search-bar">
          <div className="search-container">
            <Search className="search-icon" />
            <input
              type="text"
              placeholder="Tìm kiếm tiện ích theo tên, mô tả, mã..."
              value={utilitySearchTerm}
              onChange={(e) => setUtilitySearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
        </div>
        
        {loadingUtilities && (
          <div className="no-results"><p>Đang tải danh sách tiện ích...</p></div>
        )}
        {utilitiesError && (
          <div className="no-results"><p>Lỗi tải dữ liệu: {utilitiesError}</p></div>
        )}
        <table>
          <thead>
            <tr>
              <th>Mã tiện ích</th>
              <th>Tên tiện ích</th>
              <th>Mô tả</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredUtilitiesData.map((utility) => (
              <tr key={utility.id}>
                <td className="id-cell">{utility.id}</td>
                <td className="name-cell">{utility.name}</td>
                <td>{utility.description}</td>
                <td>
                  <div className="action-buttons">
                    <button className="icon-btn" onClick={() => {
                      setEditTarget(utility)
                      setFormData({
                        id: utility.id,
                        name: utility.name,
                        description: utility.description,
                      })
                      setIsEditModalOpen(true)
                    }}>✏️</button>
                    <button className="icon-btn" onClick={() => {
                      setDeleteTarget(utility)
                      setIsDeleteModalOpen(true)
                    }}>🗑️</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {filteredUtilitiesData.length === 0 && !loadingUtilities && !utilitiesError && (
          <div className="no-results">
            <p>Không tìm thấy tiện ích nào phù hợp với tiêu chí tìm kiếm.</p>
          </div>
        )}
      </div>

      {/* Add Utility Modal */}
      {isAddUtilityModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAddUtilityModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>Thêm tiện ích</h2>
              </div>
              <button className="close-btn" onClick={() => setIsAddUtilityModalOpen(false)}>
                <X />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Mã tiện ích</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.id}
                    onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                    placeholder="Tự động nếu để trống"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Tên tiện ích *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Mô tả</label>
                  <textarea
                    className="form-input"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    style={{ resize: 'vertical' }}
                  />
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button 
                className="btn-cancel" 
                onClick={() => setIsAddUtilityModalOpen(false)}
              >
                Hủy
              </button>
              <button 
                className="btn-submit" 
                onClick={handleAddUtility}
              >
                Thêm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Utility Modal */}
      {isEditModalOpen && editTarget && (
        <div className="modal-overlay" onClick={() => setIsEditModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>Cập nhật tiện ích</h2>
              </div>
              <button className="close-btn" onClick={() => setIsEditModalOpen(false)}>
                <X />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Mã tiện ích</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.id}
                    disabled
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Tên tiện ích *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Mô tả</label>
                  <textarea
                    className="form-input"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    style={{ resize: 'vertical' }}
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
                onClick={handleUpdateUtility}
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
              <p>Bạn chắc chắn muốn xóa tiện ích <strong>{deleteTarget.name}</strong>?</p>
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
                onClick={() => handleDeleteUtility(deleteTarget)}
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

export default Utilities

