// Booking types

export interface Booking {
  id: string
  customerName: string
  spaceType: string
  date: string
  time: string
  duration: string
  status: 'confirmed' | 'pending' | 'cancelled' | 'completed'
  amount: number
}

export type BookingStatus = 'confirmed' | 'pending' | 'cancelled' | 'completed'

