export type Theme = {
  name: string;
  bg: string;        // nền
  primary: string;   // màu chủ đạo (neon, vòng, tiêu đề nhấn)
  secondary: string; // màu phối thứ 2 (giá deal, mở khoá, thanh tiết kiệm)
  highlight: string; // màu điểm nhấn (karaoke, tem, +K)
  font?: string;     // font tiêu đề: montserrat | chakra | bai | bevn | oswald | lexend | bungee
};

export const THEMES: Record<string, Theme> = {
  doNeon:   {name: 'Đỏ Neon',        bg: '#050505', primary: '#ff2a3d', secondary: '#3dff8a', highlight: '#ffb627', font: 'montserrat'},
  cyberTim: {name: 'Cyber Tím–Xanh', bg: '#06040d', primary: '#9b5cff', secondary: '#22e3ff', highlight: '#ff4fd8', font: 'chakra'},
  hoPhach:  {name: 'Hổ Phách',       bg: '#0a0603', primary: '#ff7a1a', secondary: '#ffe14d', highlight: '#ff3d6e', font: 'bungee'},
  bangLanh: {name: 'Băng Lạnh',      bg: '#020810', primary: '#2ea8ff', secondary: '#b6ff3b', highlight: '#ffffff', font: 'bai'},
  synthwave:{name: 'Synthwave',      bg: '#0b0310', primary: '#ff2d95', secondary: '#ffd23f', highlight: '#2de2ff', font: 'lexend'},
  matrix:   {name: 'Ma Trận',        bg: '#020803', primary: '#00ff66', secondary: '#d4ff00', highlight: '#ffffff', font: 'chakra'},
  vangDen:  {name: 'Vàng Đen',       bg: '#070605', primary: '#d4a64a', secondary: '#fff3d1', highlight: '#ff5a3c', font: 'oswald'},
  hoangHon: {name: 'Hoàng Hôn',      bg: '#0d0508', primary: '#ff5e5b', secondary: '#ffb86b', highlight: '#c77dff', font: 'bevn'},
  aurora:   {name: 'Cực Quang',      bg: '#02080a', primary: '#00e5c7', secondary: '#8f7cff', highlight: '#ffe066', font: 'lexend'},
  tokyo:    {name: 'Tokyo Night',    bg: '#07030a', primary: '#ff3fa4', secondary: '#3ff0ff', highlight: '#fff200', font: 'bungee'},
  dongRetro: {name: 'Đồng Retro',   bg: '#0e0906', primary: '#c8743a', secondary: '#f3e1c7', highlight: '#4fd1c5', font: 'oswald'},
  trangBac:  {name: 'Trắng Bạc',    bg: '#0b0d10', primary: '#dfe6ee', secondary: '#22e3ff', highlight: '#ffb300', font: 'bai'},
  xanhNavy:  {name: 'Xanh Navy',    bg: '#050a16', primary: '#3d8bff', secondary: '#c9d3e6', highlight: '#ffd166', font: 'bevn'},
  hongPastel:{name: 'Hồng Pastel',  bg: '#120a10', primary: '#ff8fc1', secondary: '#ffe0ec', highlight: '#9ad7ff', font: 'lexend'},
  hoangGia:  {name: 'Hoàng Gia',    bg: '#0a0612', primary: '#8b5cf6', secondary: '#f5c542', highlight: '#ff6ec7', font: 'bungee'},
  toiGian:   {name: 'Tối Giản',     bg: '#0a0a0a', primary: '#f2f2f2', secondary: '#9aa0a6', highlight: '#ff3b30', font: 'montserrat'},
  doiDau:    {name: 'Đối Đầu',      bg: '#05070c', primary: '#ff8a00', secondary: '#00c2ff', highlight: '#ffffff', font: 'chakra'},
  canhBao:   {name: 'Vàng Chanh',   bg: '#0a0a05', primary: '#e6ff00', secondary: '#ffffff', highlight: '#ff2d55', font: 'bungee'},
};

export const rgba = (hex: string, a: number) => {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
