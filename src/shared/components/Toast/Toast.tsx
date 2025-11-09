import { useEffect, useRef } from 'react'
import { CheckCircle2 } from 'lucide-react'
import './Toast.css'

interface ToastProps {
  message: string
  isVisible: boolean
  onClose: () => void
}

const Toast = ({ message, isVisible, onClose }: ToastProps) => {
  const onCloseRef = useRef(onClose)
  
  // Cập nhật ref mỗi khi onClose thay đổi
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => {
        onCloseRef.current()
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [isVisible])

  if (!isVisible) return null

  return (
    <div className="toast-container">
      <div className="toast">
        <CheckCircle2 className="toast-icon" />
        <span className="toast-message">{message}</span>
      </div>
    </div>
  )
}

export default Toast
