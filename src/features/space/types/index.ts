// Space types

export interface SpaceType {
  id: string
  name: string
  capacity: number
  pricePerHour: number
  amenities: string[]
  totalCount: number
  availableCount: number
  occupiedCount: number
  icon: string
}

