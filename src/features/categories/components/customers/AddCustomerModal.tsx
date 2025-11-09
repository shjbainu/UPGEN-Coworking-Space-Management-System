import { useEffect, useState } from 'react'
import { X, Hash, User, Phone, Mail, Users2 } from 'lucide-react'
import '../../components/staff/AddStaffModal.css'
import { supabase } from '../../../../config/supabaseClient'

interface CustomerFormData {
  id: string
  name: string
  phone: string
  email: string
  customerTypeName: string
}

interface AddCustomerModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: CustomerFormData) => void
  initialData?: Partial<CustomerFormData>
  title?: string
  submitLabel?: string
}

const AddCustomerModal = ({ isOpen, onClose, onSubmit, initialData, title, submitLabel }: AddCustomerModalProps) => {
  const [formData, setFormData] = useState<CustomerFormData>({ id: '', name: '', phone: '', email: '', customerTypeName: '' })
  const [errors, setErrors] = useState<Partial<CustomerFormData>>({})
  const [groupNames, setGroupNames] = useState<string[]>([])

  useEffect(() => {
    if (!isOpen) return
    const loadGroups = async () => {
      const candidates = ['Nhóm khách hàng', 'nhóm khách hàng']
      for (const table of candidates) {
        const { data, error } = await supabase.from(table).select('customer_type_name').order('customer_type_name', { ascending: true })
        if (!error && Array.isArray(data)) {
          setGroupNames(data.map((d: any) => String(d.customer_type_name)))
          break
        }
      }
    }
    loadGroups()
  }, [isOpen])

  useEffect(() => {
    if (isOpen && initialData) {
      setFormData({
        id: initialData.id ?? '',
        name: initialData.name ?? '',
        phone: initialData.phone ?? '',
        email: initialData.email ?? '',
        customerTypeName: initialData.customerTypeName ?? '',
      })
    }
  }, [isOpen, initialData])

  const handleChange = (field: keyof CustomerFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: undefined }))
  }

  const validate = () => {
    const e: Partial<CustomerFormData> = {}
    if (!formData.id.trim()) e.id = 'Mã KH là bắt buộc'
    else if (!/^\d+$/.test(formData.id)) e.id = 'Mã KH phải là số'
    if (!formData.name.trim()) e.name = 'Tên khách hàng là bắt buộc'
    if (!formData.phone.trim()) e.phone = 'SĐT là bắt buộc'
    else if (!/^\d{9,11}$/.test(formData.phone.replace(/\D/g, ''))) e.phone = 'SĐT phải 9-11 chữ số'
    if (!formData.customerTypeName.trim()) e.customerTypeName = 'Vui lòng chọn nhóm khách hàng'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    onSubmit({ ...formData })
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Users2 className="modal-icon" />
            <h2>{title || 'Thêm khách hàng'}</h2>
          </div>
          <button className="close-btn" onClick={onClose}><X /></button>
        </div>
        <form className="staff-form" onSubmit={submit}>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="cid"><Hash className="label-icon"/>Mã KH *</label>
              <input id="cid" className={`form-input ${errors.id ? 'error' : ''}`} value={formData.id} onChange={(e)=>handleChange('id', e.target.value.replace(/\D/g, ''))} />
              {errors.id && <span className="error-message">{errors.id}</span>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cname"><User className="label-icon"/>Tên khách hàng *</label>
              <input id="cname" className={`form-input ${errors.name ? 'error' : ''}`} value={formData.name} onChange={(e)=>handleChange('name', e.target.value)} />
              {errors.name && <span className="error-message">{errors.name}</span>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cphone"><Phone className="label-icon"/>SĐT *</label>
              <input id="cphone" className={`form-input ${errors.phone ? 'error' : ''}`} value={formData.phone} onChange={(e)=>handleChange('phone', e.target.value.replace(/\D/g, ''))} />
              {errors.phone && <span className="error-message">{errors.phone}</span>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cemail"><Mail className="label-icon"/>Email</label>
              <input id="cemail" className="form-input" value={formData.email} onChange={(e)=>handleChange('email', e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="ctype"><Users2 className="label-icon"/>Nhóm khách hàng *</label>
              <select id="ctype" className={`form-select ${errors.customerTypeName ? 'error' : ''}`} value={formData.customerTypeName} onChange={(e)=>handleChange('customerTypeName', e.target.value)}>
                <option value="">Chọn nhóm</option>
                {groupNames.map((g)=> (<option key={g} value={g}>{g}</option>))}
              </select>
              {errors.customerTypeName && <span className="error-message">{errors.customerTypeName}</span>}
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

export default AddCustomerModal


