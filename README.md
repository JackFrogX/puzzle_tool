# Hướng dẫn sử dụng Trình chỉnh sửa cấp độ Xếp hình

Chào mừng bạn đến với công cụ thiết kế màn chơi. Đây là hướng dẫn chi tiết về các tính năng và cách điều khiển.

## 1. Điều khiển chuột cơ bản

Đây là thay đổi quan trọng nhất trong phiên bản này để tối ưu hóa tốc độ vẽ:

*   **Chuột trái (Left Click):** Dùng để thực hiện hành động chính của công cụ đang chọn (Vẽ, Tạo cửa, Bật ô).
*   **Chuột phải (Right Click):** Dùng để **XÓA** trong mọi chế độ. 
    *   *Lưu ý:* Menu chuột phải của trình duyệt đã bị vô hiệu hóa trên khu vực làm việc để tránh gây gián đoạn.
*   **Kéo chuột (Drag):** Bạn có thể giữ và kéo chuột để thực hiện hành động liên tục trên nhiều ô.

---

## 2. Các công cụ (Tools)

### 🖌️ Vẽ (Paint)
*   **Chuột trái:** Tô màu ô để tạo mảnh ghép.
*   **Chuột phải:** Xóa màu ô (Erase).
*   **Xác nhận mảnh:** Khi bạn vẽ xong một hình dạng hợp lệ (như thanh 1x3, khối L, v.v.), bảng **"Mảnh vừa vẽ"** sẽ hiện ra ở bên trái.
    *   Nhấn **"Xác nhận"** để lưu mảnh.
    *   Mảnh đã xác nhận sẽ có viền dày hơn và có thể được đính vít (🔒) hoặc đóng băng (❄️).
    *   **Xóa mảnh đã xác nhận:** Chỉ cần click chuột phải vào bất kỳ ô nào của mảnh đó để xóa toàn bộ mảnh.

### 📐 Giới hạn (Shape)
*   **Chuột trái:** Kích hoạt ô (làm ô trở nên khả dụng để vẽ).
*   **Chuột phải:** Vô hiệu hóa ô (biến ô thành khoảng trống/hố).

### 🚪 Cửa (Door)
*   **Chuột trái:** Nhấn và kéo qua các ô để tạo một vùng cửa hình chữ nhật. Sau khi thả chuột, hãy nhập số hiển thị trên cửa.
*   **Chuột phải:** Click vào vùng cửa đã tạo để xóa nó.

---

## 3. Thư viện mảnh ghép & Biến thể

Hệ thống tự động nhận diện các loại hình dạng sau khi bạn vẽ xong (trên bảng hoặc trong kho):

### Các loại hình dạng (Types)
| Nhóm | Tên loại | Số ô | Mô tả |
| :--- | :--- | :--- | :--- |
| **Khối chữ nhật** | `1x1`, `1x2`, `1x3`, `1x4` | 1-4 | Các thanh thẳng hoặc ô đơn |
| | `2x2`, `2x3`, `2x4` | 4, 6, 8 | Các khối hình chữ nhật đặc |
| **Khối chữ L** | `L 2x2` | 3 | Hình chữ L nhỏ (chiếm khung 2x2) |
| | `L 2x3`, `L 3x3`, `L 3x4` | 4, 5, 6 | Các biến thể chữ L dài hơn hoặc to hơn |
| **Khối chữ T** | `T 2x3`, `T 3x3` | 4, 5 | Hình chữ T tiêu chuẩn hoặc T dài |
| **Khối chữ U** | `U 2x3`, `U 3x3` | 5, 7 | Hình chữ U hoặc hình cái chén |

### Các biến thể xoay (Variants)
Mỗi mảnh ghép khi lưu sẽ có một chỉ số `variant` đại diện cho trạng thái xoay và lật:
*   **0-3:** Đại diện cho 4 góc xoay thuận chiều kim đồng hồ (0°, 90°, 180°, 270°).
*   **4-7:** (Chỉ có ở các khối không đối xứng như chữ L) Đại diện cho 4 góc xoay của hình ảnh **phản chiếu (Mirror)** của mảnh đó.

Ví dụ: Nếu mảnh gốc là chữ **L**, variant 0-3 là các góc xoay của chữ L, variant 4-7 là các góc xoay của chữ **J**.

---

## 4. Các tính năng nâng cao (Piece Inspector)

Khi chọn một mảnh vừa vẽ, bạn có các tùy chọn:
*   **🔒 Đính vít:** Mảnh sẽ cố định không thể di chuyển (hiển thị biểu tượng ổ khóa).
*   **❄️ Đóng băng:** Mảnh cần được "phá băng" trước khi có thể tương tác (hiển thị số lớp băng).
*   **⬛ Mảnh nhiều lớp:** Thêm một lớp màu khác nằm dưới mảnh chính.

---

## 5. Quản lý dữ liệu

*   **Level (màn)**: Số thứ tự cấp độ đang thực hiện.
*   **+ Màn mới**: Tự động tăng level +1, dọn sạch bảng và kho, đặt lại thời gian về 0.5 phút.
*   **Kích thước ô (px):** Điều chỉnh độ phóng đại của bảng.
*   **Thời gian (phút):** Thiết lập giới hạn thời gian cho màn chơi.
*   **Chế độ 2 cột:** Thiết kế màn chơi kép (thường dùng cho các màn có sự liên kết giữa hai bảng).
*   **Xuất JSON (Export):** Lưu thiết kế của bạn thành file `level [number].json`.
*   **Nhập JSON (Import):** Mở lại các file thiết kế cũ để chỉnh sửa tiếp.

## 6. Dành cho Lập trình viên (Cấu trúc dữ liệu JSON)

Khi nhấn **"Xuất JSON"**, công cụ sẽ tạo ra một file có cấu trúc như sau để dev có thể dễ dàng tích hợp vào game:

### Cấu trúc tổng quát
```json
{
  "metadata": {
    "createdAt": "Thời gian tạo",
    "level": 1,
    "inventorySize": { "rows": 3, "cols": 8 },
    "timeLimit": 5,
    "isInfiniteTime": false
  },
  "inventory": [ /* Mảng các mảnh ghép trong kho */ ],
  "inventoryDoors": [ /* Mảng các cửa trong kho */ ],
  "rowLinks": [ /* Các chỉ số hàng có sự liên kết giữa 2 cột */ ],
  "columns": [
    {
      "id": 0,
      "boards": [ /* Mảng các bảng (level) trong cột này */ ]
    }
  ]
}
```

### Chi tiết một Mảnh ghép (Piece)
Mỗi mảnh ghép trong `inventory` hoặc `boards` chứa các thông tin:
*   `type`: Loại mảnh (vídụ: "1x1", "L 2x3", "T 2x3"...).
*   `variant`: Chỉ số xoay/biến thể (0-3 hoặc 0-7).
*   `color`: Mã màu Hex.
*   `x`, `y`: Tọa độ góc trên-trái của mảnh so với khung bao (Bounding Box) của bảng.
*   `confirmed`: Trạng thái đã xác nhận hình dạng.
*   `locked`: `true` nếu mảnh được đính vít.
*   `frozen`: `true` nếu mảnh bị đóng băng.
*   `freezeLevel`: Số lớp băng cần phá (nếu có).
*   `layered`: `true` nếu mảnh có lớp lót bên dưới.
*   `layerColor`: Màu của lớp lót.
*   `cells`: Mảng các tọa độ `{r, c}` tương đối thể hiện hình dạng chi tiết.

### Chi tiết một Bảng (Board)
Dữ liệu bảng đã được tối ưu hóa theo khung bao (Bounding Box) nhỏ nhất chứa tất cả các phần tử:
*   `rows`, `cols`: Kích thước thực tế của vùng làm việc (không tính các ô trống ở rìa).
*   `pieces`: Mảng các mảnh ghép đã được dịch chuyển tọa độ theo Bounding Box.
*   `doors`: Mảng các cửa `{r, c, w, h, number}`.
*   `holes` / `mask`: Mảng các ô bị vô hiệu hóa (tạo ra hình dạng khuyết của bảng).

---

*Chúc bạn thiết kế được những màn chơi thú vị!*
