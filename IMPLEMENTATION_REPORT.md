# Báo cáo triển khai

**Dự án:** BetterEveryDay  
**Nhánh:** `feat/vocabulary-banks-upgrades`  
**Pull request:** [#1 – Split vocabulary banks and upgrade learning flows](https://github.com/SimonFenrir/BetterEveryDay/pull/1)  
**Trạng thái:** Đã triển khai trên nhánh riêng, chờ chủ dự án xem xét; chưa gộp vào `main`.

## Phạm vi hoàn thành

- Thay `vocab_new_.json` bằng `vocab_C1-C2.json` (540 mục từ) và thêm `vocab_B1-B2.json` (423 mục từ). Cả hai file đều có đủ `word`, `ipa`, `pos`, `meaning`, `example`; không có từ hoặc câu ví dụ trùng lặp.
- Thay bộ chọn kho 2026/2027 bằng C1-C2 và B1-B2. Tự chuyển tiến độ đã lưu từ khóa 2026/2027 sang kho mới; khi có dữ liệu trùng, giữ trạng thái đã thuộc và hợp nhất số liệu lịch sử theo hướng không cộng trùng.
- Flashcard: thêm vuốt ngang để chuyển thẻ, giữ thao tác lật và nút điều hướng; thêm vòng ôn cuối phiên chỉ gồm từ cần ôn và lưu lựa chọn để lần sau.
- Quiz: thêm Word → Meaning, Meaning → Word, Context Completion và Mixed / Combined; các chế độ riêng chỉ sinh đúng loại câu hỏi được chọn.
- Listening: thêm gợi ý theo hai bước (từ loại, sau đó IPA), không tự tạo dữ liệu nếu thiếu.
- Thêm phản hồi đúng/sai dùng chung, âm thanh ngắn và hiệu ứng nhẹ; cập nhật giao diện sang dark gradient, có giảm chuyển động theo `prefers-reduced-motion`.
- Giữ nguyên logic chính của Typing và Matching. **Không triển khai hạng mục Leaderboard** theo yêu cầu.

## Kiểm tra đã thực hiện

- `node --check app.js` — đạt.
- `git diff --check` — đạt.
- Kiểm tra hai file JSON: 540 và 423 mục; đủ trường bắt buộc; từ và ví dụ không trùng.
- Kiểm tra trình duyệt qua máy chủ HTTP cục bộ: cả hai kho nạp đúng số mục.
- Thử các chế độ Quiz riêng và Combined trên lượt 10 câu: mỗi chế độ riêng chỉ hiện dạng đã chọn; Combined hiện đủ ba dạng.
- Thử Flashcard: vuốt trái/phải, chạm để lật, danh sách ôn cuối phiên và trạng thái sau khi tải lại.
- Thử Listening: nút gợi ý lần lượt hiện từ loại và IPA.
- Thử phản hồi Typing và Matching cho đáp án đúng/sai.
- Kiểm tra viewport mobile rộng 360px: không tràn ngang; console trình duyệt không có lỗi trong lượt kiểm tra cuối.
- Kiểm tra migration dữ liệu cũ: trạng thái 2026 được chuyển sang C1-C2, trạng thái 2027 sang B1-B2; trạng thái trùng được giữ và cài đặt kho mới được lưu.

## Giới hạn và việc cần lưu ý

- Repository hiện không có cấu hình test/lint/build riêng; các kiểm tra trên là cú pháp, dữ liệu và kiểm thử thao tác thủ công trong trình duyệt, không phải toàn bộ automated regression suite.
- GitHub Secret Scanning không chạy được vì GitHub App trả về `403 Resource not accessible by integration`. GitHub Code Scanning báo repository chưa có analysis; không thể xác nhận kết quả CodeQL.
- Cần chủ dự án xem lại PR và tự gộp khi đồng ý. Leaderboard vẫn nằm ngoài phạm vi thay đổi của PR này.
