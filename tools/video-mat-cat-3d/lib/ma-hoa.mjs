// Cách mã hóa hình của MP4 giao đi: cứ 2 giây có một khung khóa. Để x264 tự chọn thì có đoạn gần 10 giây không có khung khóa;
// trình phát mà lỡ một nhịp ở đó thì hình đứng im trong khi tiếng vẫn chạy.
export const KEYS=fps=>['-g',''+2*fps,'-keyint_min',''+fps,'-bf','2','-flags','+cgop','-profile:v','high'];
