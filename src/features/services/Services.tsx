import { useEffect, useState, useRef } from 'react'
import { Plus, Search, X } from 'lucide-react'
import AddServiceModal from './components/AddServiceModal'
import Toast from '../../shared/components/Toast'
import { supabase } from '../../config/supabaseClient'
import './Services.css'

type ServiceView = {
  id: string
  name: string
  unit: string
  unitPrice: number
  inventory: number | null
}

type ImportView = {
  import_id: string
  supplier_id: string
  supplier_name: string
  create_date: string
  total: number
}

type ImportDetail = {
  service_id: string
  service_name: string
  quantity: number
  price: number
}

const Services = () => {
  // Tab state
  const [activeTab, setActiveTab] = useState<'services' | 'imports'>('services')

  // Services state
  const [servicesRows, setServicesRows] = useState<ServiceView[]>([])
  const [loadingServices, setLoadingServices] = useState<boolean>(false)
  const [servicesError, setServicesError] = useState<string | null>(null)
  const [serviceSearchTerm, setServiceSearchTerm] = useState('')
  const [isAddServiceModalOpen, setIsAddServiceModalOpen] = useState(false)
  const [isEditServiceModalOpen, setIsEditServiceModalOpen] = useState(false)
  const [editServiceTarget, setEditServiceTarget] = useState<ServiceView | null>(null)
  const [isDeleteServiceModalOpen, setIsDeleteServiceModalOpen] = useState(false)
  const [deleteServiceTarget, setDeleteServiceTarget] = useState<ServiceView | null>(null)

  // Imports state
  const [importsRows, setImportsRows] = useState<ImportView[]>([])
  const [loadingImports, setLoadingImports] = useState<boolean>(false)
  const [importsError, setImportsError] = useState<string | null>(null)
  const [importSearchTerm, setImportSearchTerm] = useState('')
  const [isAddImportModalOpen, setIsAddImportModalOpen] = useState(false)
  const [isViewImportDetailModalOpen, setIsViewImportDetailModalOpen] = useState(false)
  const [selectedImportId, setSelectedImportId] = useState<string>('')
  const [selectedImportInfo, setSelectedImportInfo] = useState<{importId: string, supplierName: string, createDate: string} | null>(null)
  const [importDetails, setImportDetails] = useState<ImportDetail[]>([])
  const [loadingImportDetails, setLoadingImportDetails] = useState(false)

  // Add Import form state
  const [newImportId, setNewImportId] = useState('')
  const [selectedSupplierId, setSelectedSupplierId] = useState('')
  const [suppliers, setSuppliers] = useState<Array<{supplier_id: string, supplier_name: string}>>([])
  const [importDate, setImportDate] = useState(new Date().toISOString().split('T')[0])
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [employees, setEmployees] = useState<Array<{employee_id: string, employee_name: string}>>([])
  const [importServiceList, setImportServiceList] = useState<Array<{service_id: string, service_name: string, quantity: number, price: number}>>([])
  const [availableServices, setAvailableServices] = useState<Array<{service_id: string, service_name: string}>>([])
  const [addingImport, setAddingImport] = useState(false)
  const [serviceSearchTerms, setServiceSearchTerms] = useState<Record<number, string>>({})
  const [serviceDropdownOpen, setServiceDropdownOpen] = useState<Record<number, boolean>>({})
  const serviceDropdownRefs = useRef<Record<number, HTMLDivElement | null>>({})

  // Toast state
  const [toastMessage, setToastMessage] = useState('')
  const [toastVisible, setToastVisible] = useState(false)

  const showToast = (message: string) => {
    setToastMessage(message)
    setToastVisible(true)
  }

  const fetchServices = async () => {
    setLoadingServices(true)
    setServicesError(null)

    const svcCandidates = ['dịch vụ']
    for (const table of svcCandidates) {
      const { data, error } = await supabase
        .from(table)
        .select('service_id, service_name, unit, unit_price, inventory')
        .order('service_id', { ascending: true })
      if (!error && Array.isArray(data)) {
        const rows: ServiceView[] = (data as any[]).map((r) => ({
          id: String(r.service_id),
          name: String(r.service_name),
          unit: String(r.unit ?? ''),
          unitPrice: Number(r.unit_price ?? 0),
          inventory: r.inventory != null ? Number(r.inventory) : null,
        }))
        setServicesRows(rows)
        setLoadingServices(false)
        return
      }
    }
    setServicesError('Không thể tải danh sách dịch vụ')
    setServicesRows([])
    setLoadingServices(false)
  }

  useEffect(() => {
    fetchServices()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (activeTab === 'imports') {
      fetchImports()
      fetchSuppliers()
      fetchAvailableServices()
      fetchEmployees()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab])

  // Handle click outside for service dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      Object.keys(serviceDropdownOpen).forEach((indexStr) => {
        const index = Number(indexStr)
        const ref = serviceDropdownRefs.current[index]
        if (ref && !ref.contains(event.target as Node)) {
          setServiceDropdownOpen(prev => ({ ...prev, [index]: false }))
        }
      })
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [serviceDropdownOpen])

  const fetchImports = async () => {
    setLoadingImports(true)
    setImportsError(null)
    try {
      const candidates = ['phiếu nhập', 'Phiếu nhập', 'imports', 'import']
      for (const table of candidates) {
        const { data, error } = await supabase
          .from(table)
          .select('import_id, supplier_id, create_date, total')
          .order('create_date', { ascending: false })
        
        if (!error && Array.isArray(data)) {
          // Fetch supplier names
          const supplierIds = [...new Set(data.map((r: any) => r.supplier_id).filter(Boolean))]
          const { data: suppliersData } = await supabase
            .from('nhà cung cấp')
            .select('supplier_id, supplier_name')
            .in('supplier_id', supplierIds)
          
          const supplierMap: Record<string, string> = {}
          if (Array.isArray(suppliersData)) {
            suppliersData.forEach((s: any) => {
              supplierMap[String(s.supplier_id)] = s.supplier_name || 'Không rõ'
            })
          }

          const rows: ImportView[] = (data as any[]).map((r) => ({
            import_id: String(r.import_id),
            supplier_id: String(r.supplier_id || ''),
            supplier_name: supplierMap[String(r.supplier_id)] || 'Không rõ',
            create_date: r.create_date || '',
            total: Number(r.total || 0),
          }))
          setImportsRows(rows)
          setLoadingImports(false)
          return
        }
      }
      setImportsError('Không thể tải danh sách phiếu nhập')
      setImportsRows([])
    } catch (error) {
      setImportsError('Không thể tải danh sách phiếu nhập')
      setImportsRows([])
    } finally {
      setLoadingImports(false)
    }
  }

  const fetchSuppliers = async () => {
    const candidates = ['nhà cung cấp', 'Nhà cung cấp', 'suppliers', 'supplier']
    for (const table of candidates) {
      const { data, error } = await supabase
        .from(table)
        .select('supplier_id, supplier_name')
        .order('supplier_id', { ascending: true })
      
      if (!error && Array.isArray(data)) {
        setSuppliers(data.map((s: any) => ({
          supplier_id: String(s.supplier_id),
          supplier_name: String(s.supplier_name || '')
        })))
        return
      }
    }
  }

  const fetchAvailableServices = async () => {
    const { data, error } = await supabase
      .from('dịch vụ')
      .select('service_id, service_name')
      .order('service_id', { ascending: true })
    
    if (!error && Array.isArray(data)) {
      setAvailableServices(data.map((s: any) => ({
        service_id: String(s.service_id),
        service_name: String(s.service_name || '')
      })))
    }
  }

  const fetchEmployees = async () => {
    try {
      const { data, error } = await supabase
        .from('Nhân viên')
        .select('employee_id, name')
        .order('employee_id', { ascending: true })
      
      if (error) {
        console.error('Error fetching employees:', error)
        setEmployees([])
        return
      }
      
      if (Array.isArray(data) && data.length > 0) {
        setEmployees(data.map((e: any) => ({
          employee_id: String(e.employee_id),
          employee_name: String(e.name || '')
        })))
      } else {
        console.log('No employees found')
        setEmployees([])
      }
    } catch (error) {
      console.error('Error in fetchEmployees:', error)
      setEmployees([])
    }
  }

  const fetchImportDetails = async (importId: string) => {
    setLoadingImportDetails(true)
    try {
      const candidates = ['chi tiết phiếu nhập', 'Chi tiết phiếu nhập', 'import_details', 'import_detail']
      for (const table of candidates) {
        const { data, error } = await supabase
          .from(table)
          .select('service_id, quantity, price')
          .eq('import_id', importId)
        
        if (!error && Array.isArray(data)) {
          // Fetch service names
          const serviceIds = data.map((d: any) => d.service_id).filter(Boolean)
          const { data: servicesData } = await supabase
            .from('dịch vụ')
            .select('service_id, service_name')
            .in('service_id', serviceIds)
          
          const serviceMap: Record<string, string> = {}
          if (Array.isArray(servicesData)) {
            servicesData.forEach((s: any) => {
              serviceMap[String(s.service_id)] = s.service_name || 'Không rõ'
            })
          }

          const details: ImportDetail[] = (data as any[]).map((d: any) => ({
            service_id: String(d.service_id),
            service_name: serviceMap[String(d.service_id)] || 'Không rõ',
            quantity: Number(d.quantity || 0),
            price: Number(d.price || 0),
          }))
          setImportDetails(details)
          setLoadingImportDetails(false)
          return
        }
      }
      setImportDetails([])
    } catch (error) {
      setImportDetails([])
    } finally {
      setLoadingImportDetails(false)
    }
  }

  const handleAddImport = async () => {
    if (!selectedSupplierId) {
      alert('Vui lòng chọn nhà cung cấp')
      return
    }
    if (importServiceList.length === 0) {
      alert('Vui lòng thêm ít nhất một dịch vụ')
      return
    }

    setAddingImport(true)
    try {
      // Nếu mã phiếu nhập để trống, tự động tạo mã tăng dần
      let importId: string = newImportId.trim()
      if (!importId) {
        // Lấy mã lớn nhất hiện có
        const candidates = ['phiếu nhập', 'Phiếu nhập', 'imports', 'import']
        let maxId = 0
        
        for (const table of candidates) {
          const { data, error } = await supabase
            .from(table)
            .select('import_id')
            .order('import_id', { ascending: false })
            .limit(1)
          
          if (!error && data && data.length > 0) {
            // Thử parse import_id thành số
            const currentId = data[0].import_id
            const parsedId = Number(currentId)
            if (!isNaN(parsedId)) {
              maxId = Math.max(maxId, parsedId)
            } else {
              // Nếu không phải số, thử extract số từ string
              const match = String(currentId).match(/\d+/)
              if (match) {
                maxId = Math.max(maxId, Number(match[0]))
              }
            }
            break
          }
        }
        
        // Tăng lên 1
        importId = String(maxId + 1)
      }

      // Calculate total
      const total = importServiceList.reduce((sum, item) => sum + (item.quantity * item.price), 0)

      // Insert phiếu nhập
      const candidates = ['phiếu nhập', 'Phiếu nhập', 'imports', 'import']
      let importInserted = false
      for (const table of candidates) {
        const { error: importError } = await supabase
          .from(table)
          .insert([{
            import_id: importId,
            supplier_id: Number(selectedSupplierId),
            create_date: importDate,
            employee_id: selectedEmployeeId ? Number(selectedEmployeeId) : null,
            total: total
          }])
        
        if (!importError) {
          importInserted = true
          break
        }
      }

      if (!importInserted) {
        alert('Không thể thêm phiếu nhập')
        setAddingImport(false)
        return
      }

      // Insert chi tiết phiếu nhập
      const detailCandidates = ['chi tiết phiếu nhập', 'Chi tiết phiếu nhập', 'import_details', 'import_detail']
      for (const table of detailCandidates) {
        const detailInserts = importServiceList.map(item => ({
          import_id: importId,
          service_id: Number(item.service_id),
          quantity: Number(item.quantity),
          price: Number(item.price)
        }))
        
        const { error: detailError } = await supabase
          .from(table)
          .insert(detailInserts)
        
        if (!detailError) {
          break
        }
      }

      // Update inventory for each service
      for (const item of importServiceList) {
        // Get current inventory
        const { data: currentService } = await supabase
          .from('dịch vụ')
          .select('inventory')
          .eq('service_id', Number(item.service_id))
          .maybeSingle()
        
        const currentInventory = currentService?.inventory || 0
        const newInventory = currentInventory + Number(item.quantity)

        // Update inventory
        await supabase
          .from('dịch vụ')
          .update({ inventory: newInventory })
          .eq('service_id', Number(item.service_id))
      }

      showToast('Thêm phiếu nhập thành công')
      setIsAddImportModalOpen(false)
      setNewImportId('')
      setSelectedSupplierId('')
      setImportDate(new Date().toISOString().split('T')[0])
      setSelectedEmployeeId('')
      setImportServiceList([])
      await fetchImports()
      await fetchServices() // Refresh services to show updated inventory
    } catch (error) {
      alert('Không thể thêm phiếu nhập')
    } finally {
      setAddingImport(false)
    }
  }

  const handleDeleteService = async (service: ServiceView) => {
    const { error } = await supabase
      .from('dịch vụ')
      .delete()
      .eq('service_id', Number(service.id))
    if (error) {
      alert(`Không thể xóa dịch vụ: ${error.message}`)
      return
    }
    setIsDeleteServiceModalOpen(false)
    setDeleteServiceTarget(null)
    showToast('Xóa dịch vụ thành công')
    await fetchServices()
  }

  const servicesData = servicesRows
  const filteredServicesData = servicesData.filter((svc) => {
    const q = serviceSearchTerm.toLowerCase()
    const matchesSearch =
      svc.name.toLowerCase().includes(q) ||
      svc.unit.toLowerCase().includes(q) ||
      svc.id.toLowerCase().includes(q)
    return matchesSearch
  })

  const importsData = importsRows
  const filteredImportsData = importsData.filter((imp) => {
    const q = importSearchTerm.toLowerCase()
    const matchesSearch =
      imp.import_id.toLowerCase().includes(q) ||
      imp.supplier_name.toLowerCase().includes(q) ||
      imp.create_date.toLowerCase().includes(q)
    return matchesSearch
  })

  const formatDate = (dateStr: string) => {
    if (!dateStr) return ''
    try {
      const date = new Date(dateStr)
      return date.toLocaleDateString('vi-VN')
    } catch {
      return dateStr
    }
  }

  return (
    <div className="services">
      <h1 className="page-title">Dịch vụ</h1>

      {/* Tabs */}
      <div style={{display: 'flex', gap: '1rem', marginBottom: '1rem', borderBottom: '2px solid #e2e8f0'}}>
        <button
          onClick={() => setActiveTab('services')}
          style={{
            padding: '0.75rem 1.5rem',
            background: activeTab === 'services' ? '#3b82f6' : 'transparent',
            color: activeTab === 'services' ? 'white' : '#64748b',
            border: 'none',
            borderBottom: activeTab === 'services' ? '2px solid #3b82f6' : '2px solid transparent',
            borderRadius: '8px 8px 0 0',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          Danh sách Dịch vụ
        </button>
        <button
          onClick={() => setActiveTab('imports')}
          style={{
            padding: '0.75rem 1.5rem',
            background: activeTab === 'imports' ? '#3b82f6' : 'transparent',
            color: activeTab === 'imports' ? 'white' : '#64748b',
            border: 'none',
            borderBottom: activeTab === 'imports' ? '2px solid #3b82f6' : '2px solid transparent',
            borderRadius: '8px 8px 0 0',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          Danh sách phiếu nhập
        </button>
      </div>

      {/* Services Tab */}
      {activeTab === 'services' && (
      <div className="table-container">
        <div className="table-header">
          <h3>Danh sách Dịch vụ</h3>
          <button className="btn-primary" onClick={() => setIsAddServiceModalOpen(true)}>
            <Plus /> Thêm dịch vụ
          </button>
        </div>
        {/* Filter and Search Bar for Services */}
        <div className="filter-search-bar">
          <div className="search-container">
            <Search className="search-icon" />
            <input
              type="text"
              placeholder="Tìm kiếm dịch vụ theo tên, đơn vị, mã..."
              value={serviceSearchTerm}
              onChange={(e) => setServiceSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>

        </div>
        {loadingServices && (
          <div className="no-results"><p>Đang tải danh sách dịch vụ...</p></div>
        )}
        {servicesError && (
          <div className="no-results"><p>Lỗi tải dữ liệu: {servicesError}</p></div>
        )}
        <table>
          <thead>
            <tr>
              <th>Mã DV</th>
              <th>Tên dịch vụ</th>
              <th>Giá</th>
              <th>Đơn vị</th>
              <th>Tồn kho</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filteredServicesData.map((service) => (
              <tr key={service.id}>
                <td className="id-cell">{service.id}</td>
                <td className="name-cell">{service.name}</td>
                <td className="price-cell">{service.unitPrice.toLocaleString('vi-VN')} ₫</td>
                <td>{service.unit}</td>
                <td>{service.inventory != null ? service.inventory.toLocaleString('vi-VN') : '-'}</td>
                <td>
                  <div className="action-buttons">
                    <button className="icon-btn" onClick={()=>{ setEditServiceTarget(service); setIsEditServiceModalOpen(true) }}>✏️</button>
                    <button className="icon-btn" onClick={()=>{ setDeleteServiceTarget(service); setIsDeleteServiceModalOpen(true) }}>🗑️</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredServicesData.length === 0 && !loadingServices && !servicesError && (
          <div className="no-results">
            <p>Không tìm thấy dịch vụ nào phù hợp với tiêu chí tìm kiếm.</p>
          </div>
        )}
      </div>
      )}

      {/* Imports Tab */}
      {activeTab === 'imports' && (
      <div className="table-container">
        <div className="table-header">
          <h3>Danh sách phiếu nhập</h3>
          <button className="btn-primary" onClick={() => setIsAddImportModalOpen(true)}>
            <Plus /> Thêm phiếu nhập
          </button>
        </div>
        {/* Filter and Search Bar for Imports */}
        <div className="filter-search-bar">
          <div className="search-container">
            <Search className="search-icon" />
            <input
              type="text"
              placeholder="Tìm kiếm phiếu nhập theo mã, nhà cung cấp, ngày..."
              value={importSearchTerm}
              onChange={(e) => setImportSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
        </div>
        {loadingImports && (
          <div className="no-results"><p>Đang tải danh sách phiếu nhập...</p></div>
        )}
        {importsError && (
          <div className="no-results"><p>Lỗi tải dữ liệu: {importsError}</p></div>
        )}
        <table>
          <thead>
            <tr>
              <th>Mã phiếu nhập</th>
              <th>Nhà cung cấp</th>
              <th>Ngày tạo</th>
              <th>Tổng tiền</th>
            </tr>
          </thead>
          <tbody>
            {filteredImportsData.map((imp) => (
              <tr 
                key={imp.import_id}
                onClick={() => {
                  setSelectedImportId(imp.import_id)
                  setSelectedImportInfo({
                    importId: imp.import_id,
                    supplierName: imp.supplier_name,
                    createDate: imp.create_date
                  })
                  setIsViewImportDetailModalOpen(true)
                  fetchImportDetails(imp.import_id)
                }}
                style={{ cursor: 'pointer' }}
              >
                <td className="id-cell">{imp.import_id}</td>
                <td className="name-cell">{imp.supplier_name}</td>
                <td>{formatDate(imp.create_date)}</td>
                <td className="price-cell">{imp.total.toLocaleString('vi-VN')} ₫</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredImportsData.length === 0 && !loadingImports && !importsError && (
          <div className="no-results">
            <p>Không tìm thấy phiếu nhập nào phù hợp với tiêu chí tìm kiếm.</p>
          </div>
        )}
      </div>
      )}

      {/* Service Modals */}
      <AddServiceModal
        isOpen={isAddServiceModalOpen}
        onClose={() => setIsAddServiceModalOpen(false)}
        onSubmit={async (data) => {
          const insert = await supabase
            .from('dịch vụ')
            .insert([{ service_id: Number(data.id), service_name: data.name, unit: data.unit, unit_price: Number(data.unitPrice) }])
          if ((insert as any).error) {
            alert(`Không thể thêm dịch vụ: ${(insert as any).error.message}`)
            return
          }
          showToast('Thêm dịch vụ thành công')
          await fetchServices()
        }}
        title="Thêm dịch vụ"
        submitLabel="Thêm dịch vụ"
      />

      <AddServiceModal
        isOpen={isEditServiceModalOpen}
        onClose={() => setIsEditServiceModalOpen(false)}
        onSubmit={async (data) => {
          const update = await supabase
            .from('dịch vụ')
            .update({ service_name: data.name, unit: data.unit, unit_price: Number(data.unitPrice) })
            .eq('service_id', Number(data.id))
          if ((update as any).error) {
            alert(`Không thể cập nhật dịch vụ: ${(update as any).error.message}`)
            return
          }
          setIsEditServiceModalOpen(false)
          setEditServiceTarget(null)
          showToast('Sửa dịch vụ thành công')
          await fetchServices()
        }}
        initialData={editServiceTarget ? { id: editServiceTarget.id, name: editServiceTarget.name, unit: editServiceTarget.unit, unitPrice: editServiceTarget.unitPrice, inventory: editServiceTarget.inventory } : undefined}
        title="Cập nhật dịch vụ"
        submitLabel="Lưu thay đổi"
      />

      {/* Delete Service Confirmation Modal */}
      {isDeleteServiceModalOpen && deleteServiceTarget && (
        <div className="modal-overlay" onClick={() => setIsDeleteServiceModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>Xác nhận xóa</h2>
              </div>
              <button className="close-btn" onClick={() => setIsDeleteServiceModalOpen(false)}>
                <X />
              </button>
            </div>
            <div className="modal-body">
              <p>Bạn chắc chắn muốn xóa dịch vụ <strong>{deleteServiceTarget.name}</strong>?</p>
              <p>Hành động này không thể hoàn tác.</p>
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setIsDeleteServiceModalOpen(false)}>Hủy</button>
              <button className="btn-submit" onClick={() => handleDeleteService(deleteServiceTarget)}>Xóa</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Import Modal */}
      {isAddImportModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAddImportModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{maxWidth: '1200px', width: '95vw', maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column'}}>
            <div className="modal-header" style={{position: 'sticky', top: 0, zIndex: 10}}>
              <div className="modal-title">
                <h2>Thêm phiếu nhập</h2>
              </div>
              <button className="close-btn" onClick={() => setIsAddImportModalOpen(false)}>
                <X />
              </button>
            </div>
            <div className="modal-body">
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem'}}>
                <div>
                  <label style={{display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: '#0f172a'}}>Mã phiếu nhập</label>
                  <input
                    type="text"
                    value={newImportId}
                    onChange={(e) => setNewImportId(e.target.value)}
                    style={{width: '100%', padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '1rem'}}
                    placeholder="Để trống để tự động tạo mã"
                  />
                </div>
                <div>
                  <label style={{display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: '#0f172a'}}>Nhà cung cấp *</label>
                  <select
                    value={selectedSupplierId}
                    onChange={(e) => setSelectedSupplierId(e.target.value)}
                    style={{width: '100%', padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '1rem'}}
                  >
                    <option value="">Chọn nhà cung cấp</option>
                    {suppliers.map(s => (
                      <option key={s.supplier_id} value={s.supplier_id}>{s.supplier_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: '#0f172a'}}>Ngày tạo *</label>
                  <input
                    type="date"
                    value={importDate}
                    onChange={(e) => setImportDate(e.target.value)}
                    style={{width: '100%', padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '1rem'}}
                  />
                </div>
                <div>
                  <label style={{display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: '#0f172a'}}>Nhân viên</label>
                  <select
                    value={selectedEmployeeId}
                    onChange={(e) => setSelectedEmployeeId(e.target.value)}
                    style={{width: '100%', padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '1rem'}}
                  >
                    <option value="">Chọn nhân viên (tùy chọn)</option>
                    {employees.map(e => (
                      <option key={e.employee_id} value={e.employee_id}>{e.employee_name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{marginTop: '2rem', borderTop: '1px solid #e5e7eb', paddingTop: '1.5rem'}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
                  <h3 style={{margin: 0, fontSize: '1.1rem', fontWeight: 600}}>Danh sách dịch vụ</h3>
                  <button
                    type="button"
                    onClick={() => {
                      const newService = {service_id: '', service_name: '', quantity: 0, price: 0}
                      setImportServiceList([...importServiceList, newService])
                      const newIndex = importServiceList.length
                      setServiceSearchTerms(prev => ({ ...prev, [newIndex]: '' }))
                      setServiceDropdownOpen(prev => ({ ...prev, [newIndex]: false }))
                    }}
                    style={{
                      background: '#10b981',
                      color: 'white',
                      border: 'none',
                      padding: '0.5rem 1rem',
                      borderRadius: '8px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <Plus style={{width: '16px', height: '16px', display: 'inline', marginRight: '0.25rem'}} />
                    Thêm dịch vụ
                  </button>
                </div>

                {importServiceList.map((item, index) => {
                  const searchTerm = serviceSearchTerms[index] || ''
                  const isDropdownOpen = serviceDropdownOpen[index] || false
                  const filteredServices = availableServices.filter(s => {
                    const matchesSearch = searchTerm.trim() === '' || 
                      s.service_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      s.service_id.toLowerCase().includes(searchTerm.toLowerCase())
                    return matchesSearch
                  })

                  return (
                  <div key={index} style={{display: 'grid', gridTemplateColumns: '4fr 0.6fr 1fr 1fr auto', gap: '0.75rem', marginBottom: '1rem', alignItems: 'center', padding: '1rem', background: '#f8fafc', borderRadius: '8px'}}>
                    <div ref={(el) => { serviceDropdownRefs.current[index] = el }} style={{position: 'relative'}}>
                      <input
                        type="text"
                        value={item.service_id ? item.service_name : searchTerm}
                        onChange={(e) => {
                          const value = e.target.value
                          setServiceSearchTerms(prev => ({ ...prev, [index]: value }))
                          setServiceDropdownOpen(prev => ({ ...prev, [index]: true }))
                          // Clear selection if user types
                          if (item.service_id) {
                            const updated = [...importServiceList]
                            updated[index] = {
                              ...updated[index],
                              service_id: '',
                              service_name: ''
                            }
                            setImportServiceList(updated)
                          }
                        }}
                        onFocus={() => {
                          setServiceDropdownOpen(prev => ({ ...prev, [index]: true }))
                          if (!item.service_id) {
                            setServiceSearchTerms(prev => ({ ...prev, [index]: '' }))
                          }
                        }}
                        placeholder="Tìm kiếm và chọn dịch vụ..."
                        style={{width: '100%', padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '0.9rem'}}
                      />
                      {isDropdownOpen && (
                        <div
                          style={{
                            position: 'absolute',
                            top: '100%',
                            left: 0,
                            right: 0,
                            marginTop: '4px',
                            background: 'white',
                            border: '1px solid #d1d5db',
                            borderRadius: '8px',
                            boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                            maxHeight: '200px',
                            overflowY: 'auto',
                            zIndex: 1000
                          }}
                        >
                          {filteredServices.length > 0 ? (
                            filteredServices.map(service => (
                              <div
                                key={service.service_id}
                                onClick={() => {
                                  const updated = [...importServiceList]
                                  updated[index] = {
                                    ...updated[index],
                                    service_id: service.service_id,
                                    service_name: service.service_name
                                  }
                                  setImportServiceList(updated)
                                  setServiceSearchTerms(prev => ({ ...prev, [index]: '' }))
                                  setServiceDropdownOpen(prev => ({ ...prev, [index]: false }))
                                }}
                                style={{
                                  padding: '0.75rem 1rem',
                                  cursor: 'pointer',
                                  borderBottom: '1px solid #f3f4f6',
                                  transition: 'background-color 0.2s'
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.backgroundColor = '#f9fafb'
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.backgroundColor = 'white'
                                }}
                              >
                                {service.service_name}
                              </div>
                            ))
                          ) : (
                            <div style={{padding: '0.75rem 1rem', color: '#9ca3af', textAlign: 'center'}}>
                              Không tìm thấy dịch vụ phù hợp
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <input
                      type="number"
                      value={item.quantity || ''}
                      onChange={(e) => {
                        const updated = [...importServiceList]
                        updated[index] = {...updated[index], quantity: Number(e.target.value) || 0}
                        setImportServiceList(updated)
                      }}
                      placeholder="Số lượng"
                      min="0"
                      style={{padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '0.9rem'}}
                    />
                    <input
                      type="number"
                      value={item.price || ''}
                      onChange={(e) => {
                        const updated = [...importServiceList]
                        updated[index] = {...updated[index], price: Number(e.target.value) || 0}
                        setImportServiceList(updated)
                      }}
                      placeholder="Giá nhập"
                      min="0"
                      style={{padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '0.9rem'}}
                    />
                    <div style={{fontWeight: 600, color: '#10b981', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                      {(item.quantity * item.price).toLocaleString('vi-VN')} ₫
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = importServiceList.filter((_, i) => i !== index)
                        setImportServiceList(updated)
                      }}
                      style={{
                        background: '#ef4444',
                        color: 'white',
                        border: 'none',
                        padding: '0.5rem',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        width: '36px',
                        height: '36px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <X style={{width: '16px', height: '16px'}} />
                    </button>
                  </div>
                  )
                })}

                {importServiceList.length > 0 && (
                  <div style={{marginTop: '1rem', paddingTop: '1rem', borderTop: '2px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <span style={{fontSize: '1.1rem', fontWeight: 600}}>Tổng tiền:</span>
                    <span style={{fontSize: '1.25rem', fontWeight: 700, color: '#10b981'}}>
                      {importServiceList.reduce((sum, item) => sum + (item.quantity * item.price), 0).toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => {
                setIsAddImportModalOpen(false)
                setNewImportId('')
                setSelectedSupplierId('')
                setImportDate(new Date().toISOString().split('T')[0])
                setSelectedEmployeeId('')
                setImportServiceList([])
                setServiceSearchTerms({})
                setServiceDropdownOpen({})
              }}>Hủy</button>
              <button className="btn-submit" onClick={handleAddImport} disabled={addingImport}>
                {addingImport ? 'Đang thêm...' : 'Thêm phiếu nhập'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Import Detail Modal */}
      {isViewImportDetailModalOpen && (
        <div className="modal-overlay" onClick={() => {
          setIsViewImportDetailModalOpen(false)
          setSelectedImportInfo(null)
        }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{maxWidth: '700px'}}>
            <div className="modal-header">
              <div className="modal-title">
                <h2>Chi tiết phiếu nhập  {selectedImportId}</h2>
              </div>
              <button className="close-btn" onClick={() => {
                setIsViewImportDetailModalOpen(false)
                setSelectedImportInfo(null)
              }}>
                <X />
              </button>
            </div>
            <div className="modal-body">
              {/* Thông tin phiếu nhập */}
              {selectedImportInfo && (
                <div style={{marginBottom: '1.5rem', padding: '1rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0'}}>
                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1.5rem'}}>
                    <div>
                      <div style={{fontSize: '0.875rem', color: '#64748b', marginBottom: '0.25rem'}}>Mã phiếu nhập</div>
                      <div style={{fontSize: '1rem', fontWeight: 600, color: '#0f172a'}}>{selectedImportInfo.importId}</div>
                    </div>
                    <div>
                      <div style={{fontSize: '0.875rem', color: '#64748b', marginBottom: '0.25rem'}}>Nhà cung cấp</div>
                      <div style={{fontSize: '1rem', fontWeight: 600, color: '#0f172a'}}>{selectedImportInfo.supplierName}</div>
                    </div>
                    <div>
                      <div style={{fontSize: '0.875rem', color: '#64748b', marginBottom: '0.25rem'}}>Ngày tạo</div>
                      <div style={{fontSize: '1rem', fontWeight: 600, color: '#0f172a'}}>{formatDate(selectedImportInfo.createDate)}</div>
                    </div>
                  </div>
                </div>
              )}
              
              {loadingImportDetails ? (
                <div style={{textAlign: 'center', padding: '2rem'}}>Đang tải...</div>
              ) : importDetails.length === 0 ? (
                <div style={{textAlign: 'center', padding: '2rem'}}>Không có chi tiết</div>
              ) : (
                <table style={{width: '100%', borderCollapse: 'collapse'}}>
                  <thead>
                    <tr style={{background: '#f1f5f9', borderBottom: '2px solid #cbd5e1'}}>
                      <th style={{padding: '0.75rem', textAlign: 'left', fontWeight: 600}}>Dịch vụ</th>
                      <th style={{padding: '0.75rem', textAlign: 'right', fontWeight: 600}}>Số lượng</th>
                      <th style={{padding: '0.75rem', textAlign: 'right', fontWeight: 600}}>Giá nhập</th>
                      <th style={{padding: '0.75rem', textAlign: 'right', fontWeight: 600}}>Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importDetails.map((detail, index) => (
                      <tr key={index} style={{borderBottom: '1px solid #e5e7eb'}}>
                        <td style={{padding: '0.75rem'}}>{detail.service_name}</td>
                        <td style={{padding: '0.75rem', textAlign: 'right'}}>{detail.quantity.toLocaleString('vi-VN')}</td>
                        <td style={{padding: '0.75rem', textAlign: 'right'}}>{detail.price.toLocaleString('vi-VN')} ₫</td>
                        <td style={{padding: '0.75rem', textAlign: 'right', fontWeight: 600, color: '#10b981'}}>
                          {(detail.quantity * detail.price).toLocaleString('vi-VN')} ₫
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={{borderTop: '2px solid #cbd5e1', background: '#f8fafc'}}>
                      <td colSpan={3} style={{padding: '0.75rem', fontWeight: 600, textAlign: 'right'}}>Tổng tiền:</td>
                      <td style={{padding: '0.75rem', fontWeight: 700, color: '#10b981', textAlign: 'right', fontSize: '1.1rem'}}>
                        {importDetails.reduce((sum, d) => sum + (d.quantity * d.price), 0).toLocaleString('vi-VN')} ₫
                      </td>
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => {
                setIsViewImportDetailModalOpen(false)
                setSelectedImportInfo(null)
              }}>Đóng</button>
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

export default Services

