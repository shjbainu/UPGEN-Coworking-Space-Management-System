import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import './Login.css'

const Login = () => {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  // Redirect nếu đã đăng nhập
  useEffect(() => {
    const isAuthenticated = sessionStorage.getItem('isAuthenticated') === 'true'
    if (isAuthenticated) {
      navigate('/')
    }
  }, [navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    // Kiểm tra thông tin đăng nhập
    if (username === 'dattran' && password === '123') {
      // Lưu trạng thái đăng nhập vào sessionStorage
      sessionStorage.setItem('isAuthenticated', 'true')
      sessionStorage.setItem('username', username)
      
      // Chuyển hướng đến trang chủ
      navigate('/')
    } else {
      setError('Tài khoản hoặc mật khẩu không đúng')
    }
    
    setLoading(false)
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="brand-logo">
            <span className="brand-text brand-main">UPGEN</span>
            <span className="brand-text brand-subtitle">Coworking Space</span>
          </div>
          <h1 className="login-title">Đăng nhập</h1>
          <p className="login-subtitle">Hệ thống quản lý không gian làm việc chung</p>
        </div>
        
        <form onSubmit={handleSubmit} className="login-form">
          {error && (
            <div className="login-error">
              {error}
            </div>
          )}
          
          <div className="form-group">
            <label htmlFor="username">Tài khoản</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nhập tài khoản"
              required
              autoFocus
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="password">Mật khẩu</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              required
            />
          </div>
          
          <button 
            type="submit" 
            className="login-button"
            disabled={loading}
          >
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default Login

