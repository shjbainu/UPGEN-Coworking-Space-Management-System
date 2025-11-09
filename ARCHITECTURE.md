# Architecture - Tổ chức Project

## Cấu trúc thư mục

```
src/
├── features/                    # Các module tính năng chính
│   ├── home/                   # Module Dashboard
│   │   ├── Home.tsx
│   │   ├── Home.module.css
│   │   └── index.ts
│   │
│   ├── bookings/               # Module Quản lý Đặt chỗ
│   │   ├── components/         # Components riêng của module
│   │   ├── hooks/             # Custom hooks (nếu có)
│   │   ├── types/             # TypeScript types
│   │   ├── utils/             # Helper functions
│   │   ├── Bookings.tsx
│   │   ├── Bookings.module.css
│   │   └── index.ts
│   │
│   ├── space/                 # Module Quản lý Không gian
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── Space.tsx
│   │   ├── Space.module.css
│   │   └── index.ts
│   │
│   ├── categories/            # Module Danh mục
│   │   ├── components/
│   │   │   ├── Staff.tsx      # Sub-module Nhân viên
│   │   │   ├── Services.tsx  # Sub-module Dịch vụ
│   │   │   └── Customers.tsx  # Sub-module Khách hàng
│   │   ├── Categories.tsx
│   │   ├── Categories.module.css
│   │   └── index.ts
│   │
│   └── reports/               # Module Báo cáo
│       ├── components/
│       ├── utils/
│       ├── Reports.tsx
│       ├── Reports.module.css
│       └── index.ts
│
├── shared/                     # Code dùng chung cho toàn bộ app
│   ├── components/            # Components dùng chung
│   │   └── Layout/
│   │       ├── Layout.tsx
│   │       ├── Layout.css
│   │       └── index.ts
│   ├── hooks/                 # Hooks dùng chung
│   ├── utils/                 # Utilities dùng chung
│   ├── types/                 # Global types
│   └── constants/             # Constants
│
├── pages/                     # Routes/Pages (giữ lại để routing)
│
├── App.tsx                    # Main router
├── main.tsx                   # Entry point
└── index.css                  # Global styles
```

## Quy tắc tổ chức

### 1. Feature-based Structure
- Mỗi feature có thư mục riêng trong `src/features/`
- File chính của feature có tên giống tên feature
- Sử dụng CSS Modules cho styling (`*.module.css`)

### 2. Shared Components
- Components dùng chung cho nhiều feature đặt trong `src/shared/`
- Components chỉ dùng trong 1 feature đặt trong feature đó

### 3. Naming Conventions
- Component files: PascalCase (VD: `BookingCard.tsx`)
- Utility files: camelCase (VD: `formatDate.ts`)
- CSS Modules: `*.module.css`
- Folders: lowercase với kebab-case (VD: `booking-card/`)

### 4. Import Paths
- Import từ features: `from '@/features/bookings'`
- Import từ shared: `from '@/shared/components'`

### 5. Module Organization
Mỗi module nên có:
- File main component
- File styles (CSS Module)
- Index file để export
- Sub-folder cho components, hooks, types nếu cần

## Lợi ích

✅ Dễ tìm file cần sửa  
✅ Dễ mở rộng từng module riêng biệt  
✅ Dễ maintain và refactor  
✅ Tránh conflict khi làm việc nhóm  
✅ Code organization rõ ràng, professional  

## Các bước tiếp theo

1. Hoàn tất việc di chuyển các file vào cấu trúc mới
2. Update import paths trong tất cả files
3. Test để đảm bảo app vẫn hoạt động bình thường
4. Bắt đầu phát triển thêm features mới

