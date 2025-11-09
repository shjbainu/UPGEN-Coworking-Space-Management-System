# 📁 Cấu trúc Dự án Coworking Space Management System

## 🎯 Tổng quan

Project đã được tổ chức theo **Feature-based Structure** - mỗi module có thư mục riêng để dễ phát triển và maintain.

```
UPGEN-Coworking-Space-Management-System/
│
├── 📂 src/
│   │
│   ├── 📂 features/                    # 🔥 CÁC MODULE CHÍNH
│   │   │
│   │   ├── 📂 home/                   # 🏠 Dashboard
│   │   │   ├── Home.tsx
│   │   │   ├── Home.module.css
│   │   │   └── index.ts
│   │   │
│   │   ├── 📂 bookings/              # 📅 Quản lý Đặt chỗ  
│   │   │   ├── components/           # Components riêng (BookingCard, BookingForm...)
│   │   │   ├── hooks/               # Custom hooks (useBookings...)
│   │   │   ├── types/               # TypeScript interfaces
│   │   │   ├── utils/               # Helper functions
│   │   │   ├── Bookings.tsx
│   │   │   ├── Bookings.module.css
│   │   │   └── index.ts
│   │   │
│   │   ├── 📂 space/                # 🏢 Quản lý Không gian
│   │   │   ├── components/          # (SpaceCard, SpaceForm...)
│   │   │   ├── hooks/              # (useSpaces...)
│   │   │   ├── types/              # TypeScript types
│   │   │   ├── Space.tsx
│   │   │   ├── Space.module.css
│   │   │   └── index.ts
│   │   │
│   │   ├── 📂 categories/          # 📋 Danh mục
│   │   │   ├── components/
│   │   │   │   ├── staff/          # Sub-module Nhân viên
│   │   │   │   ├── services/      # Sub-module Dịch vụ
│   │   │   │   └── customers/     # Sub-module Khách hàng
│   │   │   ├── Categories.tsx
│   │   │   ├── Categories.module.css
│   │   │   └── index.ts
│   │   │
│   │   └── 📂 reports/             # 📊 Báo cáo
│   │       ├── components/         # (ReportChart, ExportButton...)
│   │       ├── utils/             # (exportHelpers, formatHelpers...)
│   │       ├── Reports.tsx
│   │       ├── Reports.module.css
│   │       └── index.ts
│   │
│   ├── 📂 shared/                   # 💡 CODE DÙNG CHUNG
│   │   ├── components/
│   │   │   └── Layout/             # Layout chính với sidebar
│   │   │       ├── Layout.tsx
│   │   │       ├── Layout.css
│   │   │       └── index.ts
│   │   ├── hooks/                  # (useLocalStorage, useAuth...)
│   │   ├── utils/                  # (dateHelpers, currencyHelpers...)
│   │   ├── types/                  # Global TypeScript types
│   │   └── constants/             # Constants (API_URL, STATUS...)
│   │
│   ├── App.tsx                      # Router chính
│   ├── main.tsx                     # Entry point
│   └── index.css                    # Global styles
│
├── 📂 node_modules/
├── 📂 public/
├── 📄 package.json
├── 📄 vite.config.ts
├── 📄 tsconfig.json
├── 📄 README.md
├── 📄 ARCHITECTURE.md              # Hướng dẫn architecture
├── 📄 ORGANIZATION_SUMMARY.md      # Tổng kết tổ chức
└── 📄 PROJECT_STRUCTURE.md         # File này

```

## 🎨 Từng Module Chi tiết

### 1. 📂 features/home (Dashboard)
**Chức năng:**
- Hiển thị doanh thu, số đặt chỗ
- Charts (Bar, Line, Pie)
- Hoạt động gần đây

**Files:**
```
home/
├── Home.tsx              # Main component
├── Home.module.css       # Styles (CSS Modules)
└── index.ts              # Export
```

### 2. 📂 features/bookings (Đặt chỗ)
**Chức năng:**
- Quản lý đơn đặt chỗ
- Filter và search
- Thống kê theo trạng thái

**Files:**
```
bookings/
├── components/          # Tách ra khi cần
│   ├── BookingCard.tsx
│   └── BookingForm.tsx
├── hooks/
│   └── useBookings.ts
├── types/
│   └── index.ts
├── utils/
│   └── bookingHelpers.ts
├── Bookings.tsx
├── Bookings.module.css
└── index.ts
```

### 3. 📂 features/space (Không gian)
**Chức năng:**
- Quản lý 6 loại không gian
- Hiển thị tỷ lệ lấp đầy
- Thông tin chi tiết

**Files:**
```
space/
├── components/
│   ├── SpaceCard.tsx
│   └── SpaceForm.tsx
├── hooks/
│   └── useSpaces.ts
├── types/
│   └── index.ts
├── Space.tsx
├── Space.module.css
└── index.ts
```

### 4. 📂 features/categories (Danh mục)
**Chức năng:**
- Nhân viên (Staff)
- Dịch vụ (Services)
- Khách hàng (Customers)

**Files:**
```
categories/
├── components/
│   ├── staff/
│   │   ├── StaffList.tsx
│   │   └── StaffForm.tsx
│   ├── services/
│   │   ├── ServicesList.tsx
│   │   └── ServiceForm.tsx
│   └── customers/
│       ├── CustomersList.tsx
│       └── CustomerForm.tsx
├── Categories.tsx
├── Categories.module.css
└── index.ts
```

### 5. 📂 features/reports (Báo cáo)
**Chức năng:**
- Doanh thu, chi phí, lợi nhuận
- So sánh theo kỳ
- Xuất Excel

**Files:**
```
reports/
├── components/
│   ├── ReportChart.tsx
│   └── ExportButton.tsx
├── utils/
│   └── exportHelpers.ts
├── Reports.tsx
├── Reports.module.css
└── index.ts
```

## 🔄 Import Paths

### Cách import từ features:
```tsx
// ✅ Import từ features
import Home from './features/home'
import Bookings from './features/bookings'
import Space from './features/space'
```

### Cách import shared components:
```tsx
// ✅ Import shared
import Layout from './shared/components/Layout'
```

## 🎯 Quy tắc Naming

### Files:
- **Components**: PascalCase (`BookingCard.tsx`)
- **Hooks**: camelCase với prefix `use` (`useBookings.ts`)
- **Utils**: camelCase (`formatDate.ts`)
- **CSS**: `.module.css` (CSS Modules)

### Folders:
- **Features**: lowercase (`bookings/`, `space/`)
- **Shared**: lowercase (`shared/`, `components/`)

## 📝 Best Practices

### 1. Module độc lập
Mỗi module có thể:
- Phát triển riêng
- Test riêng
- Deploy riêng (nếu cần)

### 2. Code organization
```
feature/
├── components/    # Chỉ dùng trong feature này
├── hooks/         # Custom hooks
├── types/         # TypeScript types
├── utils/         # Helper functions
└── index.ts       # Public API
```

### 3. Scalability
Dễ thêm:
- Features mới
- Components mới
- Functionality mới

## 🚀 Phát triển tiếp theo

### Bạn có thể:

1. **Thêm components** vào từng module
   ```
   bookings/
   └── components/
       ├── BookingCard.tsx      # Card hiển thị booking
       ├── BookingForm.tsx      # Form tạo/sửa booking
       └── BookingModal.tsx     # Modal xem chi tiết
   ```

2. **Thêm custom hooks**
   ```
   bookings/
   └── hooks/
       ├── useBookings.ts       # Fetch bookings
       ├── useBookingFilter.ts  # Filter logic
       └── useBookingCRUD.ts    # Create, Update, Delete
   ```

3. **Thêm utils**
   ```
   bookings/
   └── utils/
       ├── bookingHelpers.ts    # Helper functions
       ├── dateHelpers.ts        # Date formatting
       └── validationHelpers.ts  # Form validation
   ```

4. **Thêm types**
   ```
   bookings/
   └── types/
       ├── index.ts              # Export all types
       ├── Booking.ts
       └── BookingStatus.ts
   ```

## ✅ Status

✅ Project structure created  
✅ Files organized by feature  
✅ CSS Modules setup  
✅ Import paths updated  
✅ Ready for development  

## 📚 Tài liệu tham khảo

- `ARCHITECTURE.md` - Architecture guide
- `FOLDER_STRUCTURE.md` - Chi tiết folder structure  
- `ORGANIZATION_SUMMARY.md` - Tổng kết tổ chức
- `README.md` - Project overview

