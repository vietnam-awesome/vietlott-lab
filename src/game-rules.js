export const guides = {
  power655: [
    'Chọn 6 số khác nhau từ 01 đến 55. Khi quay, Vietlott rút 6 số chính rồi rút 1 số đặc biệt từ 49 số còn lại.',
    'Trùng 6 số chính là Jackpot 1. Trùng 5 số chính và số đặc biệt là Jackpot 2. Dấu + trên ePlus tách phần dự đoán số đặc biệt, bạn chỉ chọn 6 số trên vé.',
  ],
  mega645: [
    'Chọn 6 số khác nhau từ 01 đến 45. Đối chiếu với 6 số quay được, không xét thứ tự.',
    'Trùng 3, 4 hoặc 5 số tương ứng giải Ba, Nhì hoặc Nhất. Trùng cả 6 số là Jackpot. Trò này không có số đặc biệt.',
  ],
  lotto535: [
    'Chọn 5 số khác nhau từ 01 đến 35 và 1 số đặc biệt từ 01 đến 12. Số đặc biệt có thể trùng một số chính.',
    'Ví dụ 03 07 14 20 31 + 07 là bộ hợp lệ. Dò riêng hai nhóm. Trùng cả 5 số chính và số đặc biệt là giải Độc đắc.',
  ],
  keno: [
    'Cách chơi cơ bản cho phép chọn từ 1 đến 10 số khác nhau trong khoảng 01–80. Số lượng bạn chọn gọi là bậc. Mỗi kỳ quay ra 20 số khác nhau.',
    'Đếm số đã chọn có mặt trong cả 20 số rồi tra bảng giải theo bậc. Ví dụ chọn 3 số và trùng 2 thì xem dòng trùng 2 của bậc 3. ePlus gợi ý bậc 10.',
  ],
  bingo18: [
    'Mỗi kỳ có 3 số từ 1 đến 6, có thể lặp. Với cách chơi cơ bản, chọn một số và dự đoán số lần nó xuất hiện. Có thể chọn thêm kiểu chơi theo tổng hoặc Nhỏ, Hòa, Lớn.',
    'Tổng 3–9 là Nhỏ, 10–11 là Hòa, 12–18 là Lớn. Ví dụ 6 + 2 + 6 = 14, thuộc nhóm Lớn và số 6 xuất hiện hai lần. ePlus hiển thị các mặt theo thứ tự tăng dần.',
  ],
  max3d: [
    'Chọn một bộ ba từ 000 đến 999. Mỗi chữ số phải đúng vị trí, ví dụ 007 khác 070. Có thể chọn nhiều bộ riêng biệt.',
    'Dò từng bộ với 2 bộ giải Đặc biệt, 4 bộ giải Nhất, 6 bộ giải Nhì và 8 bộ giải Ba. ePlus chỉ so hai dự đoán với hai bộ giải Đặc biệt.',
  ],
  max3dpro: [
    'Chọn một cặp gồm hai bộ ba từ 000 đến 999. Giữ nguyên cả số 0 ở đầu và thứ tự hai bộ trên vé.',
    'Nếu kết quả Đặc biệt là 007 rồi 123, cặp 007 – 123 đúng thứ tự, còn 123 – 007 là giải phụ Đặc biệt. ePlus chỉ chấm vị trí của hai bộ giải Đặc biệt.',
  ],
};

export function bingo(values) {
  const total = values.reduce((sum, n) => sum + Number(n), 0);
  return {total, group: total < 10 ? 'Nhỏ' : total > 11 ? 'Lớn' : 'Hòa'};
}
