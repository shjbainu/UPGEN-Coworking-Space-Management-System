import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { 
  LayoutDashboard, 
  Calendar, 
  MapPin, 
  FolderTree,
  Package,
  FileText,
  Menu,
  X,
  UserCircle,
  Users,
  ChevronDown,
  ChevronRight,
  Truck,
  Wrench,
  LogOut
} from 'lucide-react'
import './Layout.css'

interface LayoutProps {
  children: React.ReactNode
}

const Layout = ({ children }: LayoutProps) => {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [categoriesExpanded, setCategoriesExpanded] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const prevPathnameRef = useRef(location.pathname)

  const menuItems = [
    { path: '/', label: 'Home', icon: LayoutDashboard },
    { path: '/bookings', label: 'Đặt chỗ', icon: Calendar },
    { path: '/space', label: 'Không gian', icon: MapPin },
    { path: '/services', label: 'Dịch vụ', icon: Package },
  ]

  const categoriesSubmenu = [
    { path: '/categories/staff', label: 'Nhân viên', icon: UserCircle },
    { path: '/categories/customers', label: 'Khách hàng', icon: Users },
    { path: '/categories/suppliers', label: 'Nhà cung cấp', icon: Truck },
    { path: '/categories/utilities', label: 'Tiện ích', icon: Wrench },
  ]

  const menuItemsAfter = [
    { path: '/reports', label: 'Báo cáo', icon: FileText },
  ]

  const isCategoriesActive = location.pathname.startsWith('/categories')

  // Tự động mở submenu khi chuyển từ trang khác sang trang categories
  // Tự động đóng submenu khi chuyển từ trang categories sang trang khác
  useEffect(() => {
    const prevPathname = prevPathnameRef.current
    const currentPathname = location.pathname
    
    // Tự động mở khi chuyển từ trang không phải categories sang categories
    if (isCategoriesActive && !prevPathname.startsWith('/categories')) {
      setCategoriesExpanded(true)
    }
    
    // Tự động đóng khi chuyển từ trang categories sang trang khác
    if (!isCategoriesActive && prevPathname.startsWith('/categories')) {
      setCategoriesExpanded(false)
    }
    
    prevPathnameRef.current = currentPathname
  }, [location.pathname, isCategoriesActive])

  const handleLogout = () => {
    sessionStorage.removeItem('isAuthenticated')
    sessionStorage.removeItem('username')
    navigate('/login')
  }

  return (
    <div className="layout">
      <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <h2 className="logo">UPGEN</h2>
          <button 
            className="toggle-btn"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X /> : <Menu />}
          </button>
        </div>
        <nav className="nav">
          {menuItems.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
              >
                <Icon className="nav-icon" />
                {sidebarOpen && <span>{item.label}</span>}
              </Link>
            )
          })}
          
          {/* Categories with submenu */}
          <div className="nav-group">
            <button
              type="button"
              className={`nav-item nav-group-header ${isCategoriesActive ? 'active' : ''}`}
              onClick={() => {
                if (!isCategoriesActive) {
                  // Nếu chưa ở trang categories, redirect đến trang categories
                  navigate('/categories')
                }
                setCategoriesExpanded(!categoriesExpanded)
              }}
            >
              <FolderTree className="nav-icon" />
              {sidebarOpen && (
                <>
                  <span>Danh mục</span>
                  {categoriesExpanded ? (
                    <ChevronDown className="nav-chevron" />
                  ) : (
                    <ChevronRight className="nav-chevron" />
                  )}
                </>
              )}
            </button>
            <div className={`nav-submenu ${categoriesExpanded && sidebarOpen ? 'expanded' : ''}`}>
              {categoriesSubmenu.map((subItem) => {
                const SubIcon = subItem.icon
                return (
                  <Link
                    key={subItem.path}
                    to={subItem.path}
                    className={`nav-item nav-subitem ${location.pathname === subItem.path ? 'active' : ''}`}
                  >
                    <SubIcon className="nav-icon" />
                    {sidebarOpen && <span>{subItem.label}</span>}
                  </Link>
                )
              })}
            </div>
          </div>

          {menuItemsAfter.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
              >
                <Icon className="nav-icon" />
                {sidebarOpen && <span>{item.label}</span>}
              </Link>
            )
          })}
          
          {/* Logout button */}
          <button
            type="button"
            className="nav-item logout-button"
            onClick={handleLogout}
          >
            <LogOut className="nav-icon" />
            {sidebarOpen && <span>Đăng xuất</span>}
          </button>
        </nav>
      </aside>
      <main className="main-content">
        <div className="content-wrapper">
          {children}
        </div>
      </main>
    </div>
  )
}

export default Layout

