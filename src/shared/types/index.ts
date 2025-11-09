// Global shared types

export interface User {
  id: string
  name: string
  email: string
  role: string
}

export interface Pagination {
  page: number
  pageSize: number
  total: number
}

