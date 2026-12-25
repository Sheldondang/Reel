// Số dùng chung của trang (giai_dap_ten.html), render.mjs và api (giai_dap_ten.py; một test giữ cho khớp).
export const KEYS = ['hook', 'a1', 'a2', 'a3', 'trap', 'b1', 'b2', 'recap', 'poll'];
export const BASE = [4.2, 5, 5, 5, 5, 5, 5, 5, 4];
export const LEAD = 0.12, TAIL = 0.3;
// Mốc hình sớm nhất (giây trong cảnh): cụm có dấu "||" trong lời đọc là lúc hình đổi (màn tắt, thanh điểm phóng ra…)
export const MOMENT = { hook: 1.2, a1: 1.8, a2: 1.8, a3: 1.6, trap: 1.6, b1: 1.4, b2: 1.4, recap: 1.2 };
export const SYLLABLES_PER_SECOND = 4.5; // ước tính khi chưa có giọng
