import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './shared/components/Layout'
import Login from './components/Login'
import ProtectedRoute from './components/ProtectedRoute'
import Home from './features/home'
import Bookings from './features/bookings'
import { Space, SpaceTypeDetail } from './features/space'
import Staff from './features/categories/components/staff/Staff'
import Customers from './features/categories/components/customers/Customers'
import Suppliers from './features/categories/components/suppliers/Suppliers'
import Utilities from './features/categories/components/utilities/Utilities'
import Services from './features/services'
import Reports from './features/reports'

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <Layout>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/bookings" element={<Bookings />} />
                  <Route path="/space" element={<Space />} />
                  <Route path="/space/:typeId" element={<SpaceTypeDetail />} />
                  <Route path="/categories" element={<Navigate to="/categories/staff" replace />} />
                  <Route path="/categories/staff" element={<Staff />} />
                  <Route path="/categories/customers" element={<Customers />} />
                  <Route path="/categories/suppliers" element={<Suppliers />} />
                  <Route path="/categories/utilities" element={<Utilities />} />
                  <Route path="/services" element={<Services />} />
                  <Route path="/reports" element={<Reports />} />
                </Routes>
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </Router>
  )
}

export default App

