import { useEffect, useState } from 'react'
import { X, User, Mail, Phone, Briefcase, Hash, UserCheck } from 'lucide-react'
import './AddStaffModal.css'
import { supabase } from '../../../../config/supabaseClient'

interface AddStaffModalProps {
  isOpen: boolean
  onClose: () => void
  onAddStaff?: (staffData: StaffFormData) => void
  onSubmit?: (staffData: StaffFormData) => void
  initialData?: Partial<StaffFormData>
  title?: string
  submitLabel?: string
}

interface StaffFormData {
  id: string
  name: string
  citizenId: string
  phone: string
  email: string
  position: string
}

const AddStaffModal = ({ isOpen, onClose, onAddStaff, onSubmit, initialData, title, submitLabel }: AddStaffModalProps) => {
  const [formData, setFormData] = useState<StaffFormData>({
    id: '',
    name: '',
    citizenId: '',
    phone: '',
    email: '',
    position: ''
  })
  // Hydrate initial data when opening in edit mode
  if (isOpen && initialData && (formData.id === '' && (initialData.id || initialData.name))) {
    setFormData({
      id: initialData.id ?? '',
      name: initialData.name ?? '',
      citizenId: initialData.citizenId ?? '',
      phone: initialData.phone ?? '',
      email: initialData.email ?? '',
      position: initialData.position ?? ''
    })
  }


  const [errors, setErrors] = useState<Partial<StaffFormData>>({})
  const [positions, setPositions] = useState<string[]>([])
  const [loadingPositions, setLoadingPositions] = useState<boolean>(false)

  useEffect(() => {
    const loadPositions = async () => {
      setLoadingPositions(true)
      const { data, error } = await supabase
        .from('Chức vụ')
        .select('position_name')
        .order('position_name', { ascending: true })
      if (!error && Array.isArray(data)) {
        setPositions(data.map((d: any) => String(d.position_name)))
      }
      setLoadingPositions(false)
    }
    if (isOpen) {
      loadPositions()
    }
  }, [isOpen])

  const handleInputChange = (field: keyof StaffFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }))
    }
  }

  const validateForm = (): boolean => {
    const newErrors: Partial<StaffFormData> = {}

    if (!formData.id.trim()) {
      newErrors.id = 'Mã nhân viên không được để trống'
    } else if (!/^[A-Z0-9]+$/.test(formData.id)) {
      newErrors.id = 'Mã nhân viên chỉ được chứa chữ cái in hoa và số'
    }

    if (!formData.name.trim()) {
      newErrors.name = 'Họ tên không được để trống'
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'Họ tên phải có ít nhất 2 ký tự'
    }

    if (!formData.citizenId.trim()) {
      (newErrors as any).citizenId = 'CCCD/CMND không được để trống'
    } else if (!/^\d{9}$/.test(formData.citizenId) && !/^\d{12}$/.test(formData.citizenId)) {
      (newErrors as any).citizenId = 'CCCD/CMND phải gồm 9 hoặc 12 chữ số'
    }

    if (!formData.phone.trim()) {
      newErrors.phone = 'Số điện thoại không được để trống'
    } else if (!/^[0-9]{10,11}$/.test(formData.phone.replace(/\s/g, ''))) {
      newErrors.phone = 'Số điện thoại phải có 10-11 chữ số'
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email không được để trống'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Email không hợp lệ'
    }

    if (!formData.position.trim()) {
      newErrors.position = 'Chức vụ không được để trống'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (validateForm()) {
      if (onSubmit) {
        onSubmit(formData)
      } else if (onAddStaff) {
        onAddStaff(formData)
      }
      // Reset form
      setFormData({
        id: '',
        name: '',
        citizenId: '',
        phone: '',
        email: '',
        position: ''
      })
      setErrors({})
      onClose()
    }
  }

  const handleClose = () => {
    setFormData({
      id: '',
      name: '',
      citizenId: '',
      phone: '',
      email: '',
      position: ''
    })
    setErrors({})
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <UserCheck className="modal-icon" />
            <h2>{title || 'Thêm nhân viên mới'}</h2>
          </div>
          <button className="close-btn" onClick={handleClose}>
            <X />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="staff-form">
          <div className="form-grid">
            {/* Mã nhân viên */}
            <div className="form-group">
              <label htmlFor="id" className="form-label">
                <Hash className="label-icon" />
                Mã nhân viên *
              </label>
              <input
                type="text"
                id="id"
                value={formData.id}
                onChange={(e) => handleInputChange('id', e.target.value.toUpperCase())}
                className={`form-input ${errors.id ? 'error' : ''}`}
                placeholder="VD: S001"
                maxLength={10}
              />
              {errors.id && <span className="error-message">{errors.id}</span>}
            </div>

            {/* Họ tên */}
            <div className="form-group">
              <label htmlFor="name" className="form-label">
                <User className="label-icon" />
                Họ tên *
              </label>
              <input
                type="text"
                id="name"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className={`form-input ${errors.name ? 'error' : ''}`}
                placeholder="Nhập họ và tên đầy đủ"
              />
              {errors.name && <span className="error-message">{errors.name}</span>}
            </div>

            {/* CCCD/CMND */}
            <div className="form-group">
              <label htmlFor="citizenId" className="form-label">
                <Hash className="label-icon" />
                CCCD / CMND *
              </label>
              <input
                type="text"
                id="citizenId"
                value={formData.citizenId}
                onChange={(e) => handleInputChange('citizenId', e.target.value.replace(/\D/g, ''))}
                className={`form-input ${(errors as any).citizenId ? 'error' : ''}`}
                placeholder="Nhập 9 hoặc 12 chữ số"
                maxLength={12}
              />
              {(errors as any).citizenId && <span className="error-message">{(errors as any).citizenId}</span>}
            </div>

            {/* Số điện thoại */}
            <div className="form-group">
              <label htmlFor="phone" className="form-label">
                <Phone className="label-icon" />
                Số điện thoại *
              </label>
              <input
                type="tel"
                id="phone"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value.replace(/\D/g, ''))}
                className={`form-input ${errors.phone ? 'error' : ''}`}
                placeholder="0901234567"
                maxLength={11}
              />
              {errors.phone && <span className="error-message">{errors.phone}</span>}
            </div>

            {/* Email */}
            <div className="form-group">
              <label htmlFor="email" className="form-label">
                <Mail className="label-icon" />
                Email *
              </label>
              <input
                type="email"
                id="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className={`form-input ${errors.email ? 'error' : ''}`}
                placeholder="example@company.com"
              />
              {errors.email && <span className="error-message">{errors.email}</span>}
            </div>

            {/* Chức vụ */}
            <div className="form-group">
              <label htmlFor="position" className="form-label">
                <Briefcase className="label-icon" />
                Chức vụ *
              </label>
              <select
                id="position"
                value={formData.position}
                onChange={(e) => handleInputChange('position', e.target.value)}
                className={`form-select ${errors.position ? 'error' : ''}`}
              >
                <option value="">{loadingPositions ? 'Đang tải...' : 'Chọn chức vụ'}</option>
                {!loadingPositions && positions.map((position) => (
                  <option key={position} value={position}>
                    {position}
                  </option>
                ))}
              </select>
              {errors.position && <span className="error-message">{errors.position}</span>}
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn-cancel" onClick={handleClose}>
              Hủy
            </button>
            <button type="submit" className="btn-submit">
              {submitLabel || 'Thêm nhân viên'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default AddStaffModal
