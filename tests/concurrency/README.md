# SmartUniLib - Concurrent Room Booking Tests

## 1. Mục tiêu

Kiểm tra cơ chế chống trùng lịch khi 20 hoặc 50 tài khoản
cùng gửi yêu cầu đặt một phòng trong cùng khung giờ.

API kiểm thử:
POST /api/rooms/[id]/book

Công cụ: Grafana k6.

## 2. Môi trường

- Next.js / TypeScript
- Prisma ORM
- MariaDB / MySQL (InnoDB)
- Clerk Development
- Node.js
- Grafana k6
- PowerShell (Windows)

Chỉ chạy trên môi trường development với tài khoản
và dữ liệu thử nghiệm.

## 3. Các script

- booking-test.js: Kiểm thử đồng thời bằng k6.
- prepare-users.mjs: Chuẩn bị tài khoản Clerk thử nghiệm.
- repair-sessions.mjs: Kiểm tra và tạo lại session không hợp lệ.
- refresh-tokens.mjs: Cấp và xác minh Bearer token.

Các file users.json, test-users.json và file .env
không được commit lên repository.

## 4. Chuẩn bị môi trường

Khởi động ứng dụng từ thư mục gốc:

    npm install
    npm run dev

Đảm bảo MariaDB hoạt động và cấu hình Clerk Development
đã được thiết lập trong .env.

Chuyển vào thư mục kiểm thử:

    cd tests/concurrency

Chuẩn bị tài khoản (chỉ khi chưa có):

    node --env-file=../../.env prepare-users.mjs 50

Kiểm tra và làm mới session:

    node --env-file=../../.env repair-sessions.mjs 50

## 5. Cấu hình kiểm thử

Trong PowerShell:

    $env:ROOM_ID = "<ID phòng thử nghiệm>"
    $env:START_TIME = "<ISO 8601, ví dụ 2026-12-06T10:00:00+07:00>"
    $env:END_TIME = "<ISO 8601, ví dụ 2026-12-06T11:00:00+07:00>"

Khung giờ phải hợp lệ, còn trong tương lai và chưa có
booking CONFIRMED chồng lấn.

Làm mới token ngay trước khi kiểm thử:

    node --env-file=../../.env refresh-tokens.mjs 50

## 6. Kiểm thử 20 request

    $runId = "run-01"
    New-Item -ItemType Directory "results/$runId"

    k6 run `
      -e USERS=20 `
      -e RUN_ID=$runId `
      -e ROOM_ID=$env:ROOM_ID `
      -e START_TIME=$env:START_TIME `
      -e END_TIME=$env:END_TIME `
      --console-output="results/$runId/requests.log" `
      --summary-export="results/$runId/summary.json" `
      booking-test.js

## 7. Kiểm thử 50 request

Chọn khung giờ trống mới và làm mới 50 token.

    $runId = "run-02"
    New-Item -ItemType Directory "results/$runId"

    k6 run `
      -e USERS=50 `
      -e RUN_ID=$runId `
      -e ROOM_ID=$env:ROOM_ID `
      -e START_TIME=$env:START_TIME `
      -e END_TIME=$env:END_TIME `
      --console-output="results/$runId/requests.log" `
      --summary-export="results/$runId/summary.json" `
      booking-test.js

Mỗi lần thực thi k6 phải sử dụng runId và thư mục mới.

## 8. Đối chiếu cơ sở dữ liệu

Thực hiện truy vấn sau trước và sau mỗi lượt chạy:

    SELECT COUNT(*) AS confirmed_bookings
    FROM room_bookings
    WHERE roomId = '<ROOM_ID>'
      AND status = 'CONFIRMED'
      AND startTime < '<END_TIME>'
      AND endTime > '<START_TIME>';

Chuyển đổi múi giờ phù hợp với cách dữ liệu được lưu
trong MariaDB.

Kết quả kỳ vọng:

- Trước kiểm thử: 0
- Sau kiểm thử: 1

## 9. Tiêu chí PASS

20 request:

- 1 HTTP 201
- 19 HTTP 409 do xung đột
- 0 lỗi ngoài dự kiến

50 request:

- 1 HTTP 201
- 49 HTTP 409 do xung đột
- 0 lỗi ngoài dự kiến

Trong cả hai trường hợp:

- Đủ số request và request ID duy nhất.
- CSDL có 0 booking chồng lấn trước kiểm thử.
- CSDL có đúng 1 booking CONFIRMED sau kiểm thử.

HTTP 409 hợp lệ là kết quả nghiệp vụ dự kiến.
Chỉ số http_req_failed mặc định của k6 có thể tính
HTTP 409 là phản hồi không thành công.

## 10. Minh chứng và lịch sử chạy

Mỗi run lưu:

- requests.log
- summary.json
- db-before.png
- db-after.png

Ghi lịch sử các lượt chạy vào test-history.csv,
bao gồm cả lượt FAIL và các lần kiểm thử lại.

Không ghi đè kết quả cũ.

## 11. Giới hạn

Kết quả chỉ phản ánh kịch bản kiểm thử trên môi trường
development tại thời điểm chạy.

Chưa chứng minh khả năng chịu tải của môi trường production.

CI hiện kiểm tra cú pháp script và khả năng cài đặt k6,
không tự chạy bài kiểm thử 20-50 request có xác thực Clerk.
