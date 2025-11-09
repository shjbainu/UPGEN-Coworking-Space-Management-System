import { useEffect, useState } from 'react'
import { X, Hash, Package, Tag, DollarSign, CheckCircle2 } from 'lucide-react'
import '../../categories/components/staff/AddStaffModal.css'

interface ServiceFormData {
  id: string
  name: string
  unit: string
  unitPrice: number | string
  inventory: number | null
}

interface AddServiceModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: ServiceFormData) => void
  initialData?: Partial<ServiceFormData>
  title?: string
  submitLabel?: string
}

const AddServiceModal = ({ isOpen, onClose, onSubmit, initialData, title, submitLabel }: AddServiceModalProps) => {
  const [formData, setFormData] = useState<ServiceFormData>({ id: '', name: '', unit: '', unitPrice: '', inventory: null })
  const [errors, setErrors] = useState<Partial<ServiceFormData>>({})

  useEffect(() => {
    if (isOpen && initialData) {
      setFormData({
        id: initialData.id ?? '',
        name: initialData.name ?? '',
        unit: initialData.unit ?? '',
        unitPrice: initialData.unitPrice ?? '',
        inventory: initialData.inventory ?? null,
      })
    } else if (isOpen && !initialData) {
      // Reset form when opening for new service
      setFormData({ id: '', name: '', unit: '', unitPrice: '', inventory: null })
    }
  }, [isOpen, initialData])

  const handleChange = (field: keyof ServiceFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: undefined }))
  }

  const validate = () => {
    const e: Partial<ServiceFormData> = {}
    if (!formData.id.trim()) e.id = 'Mã dịch vụ không được để trống'
    if (!formData.name.trim()) e.name = 'Tên dịch vụ không được để trống'
    if (!formData.unit.trim()) e.unit = 'Đơn vị không được để trống'
    if (String(formData.unitPrice).trim() === '' || isNaN(Number(formData.unitPrice))) e.unitPrice = 'Giá không hợp lệ'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    onSubmit({ ...formData, unitPrice: Number(formData.unitPrice) })
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <CheckCircle2 className="modal-icon" />
            <h2>{title || 'Thêm dịch vụ'}</h2>
          </div>
          <button className="close-btn" onClick={onClose}><X /></button>
        </div>
        <form className="staff-form" onSubmit={submit}>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="sid"><Hash className="label-icon"/>Mã dịch vụ *</label>
              <input id="sid" className={`form-input ${errors.id ? 'error' : ''}`} value={formData.id} onChange={(e)=>handleChange('id', e.target.value)} />
              {errors.id && <span className="error-message">{errors.id}</span>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sname"><Package className="label-icon"/>Tên dịch vụ *</label>
              <input id="sname" className={`form-input ${errors.name ? 'error' : ''}`} value={formData.name} onChange={(e)=>handleChange('name', e.target.value)} />
              {errors.name && <span className="error-message">{errors.name}</span>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="unit"><Tag className="label-icon"/>Đơn vị *</label>
              <input id="unit" className={`form-input ${errors.unit ? 'error' : ''}`} value={formData.unit} onChange={(e)=>handleChange('unit', e.target.value)} />
              {errors.unit && <span className="error-message">{errors.unit}</span>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="price"><DollarSign className="label-icon"/>Giá *</label>
              <input id="price" type="number" className={`form-input ${errors.unitPrice ? 'error' : ''}`} value={formData.unitPrice} onChange={(e)=>handleChange('unitPrice', e.target.value)} />
              {errors.unitPrice && <span className="error-message">{errors.unitPrice}</span>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="inventory"><Tag className="label-icon"/>Số lượng tồn kho</label>
              <input 
                id="inventory" 
                type="text" 
                className="form-input" 
                value={formData.inventory != null ? formData.inventory.toLocaleString('vi-VN') : '-'} 
                readOnly 
                disabled
                style={{ backgroundColor: '#f3f4f6', cursor: 'not-allowed' }}
              />
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn-cancel" onClick={onClose}>Hủy</button>
            <button type="submit" className="btn-submit">{submitLabel || 'Lưu'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default AddServiceModal

