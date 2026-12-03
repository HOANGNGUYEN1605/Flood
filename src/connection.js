// Tiến trình 3.3 — PS-3.3, BRULE-04, C-05:
// Trạm thật (TR01) gửi mỗi 5 giây → quá 15 giây không có bản ghi → "Mất kết nối"
// Các trạm còn lại dùng cấu hình thoi_gian_mat_ket_noi (60 giây)
const config = require('./config');
const { Tram } = require('./db');

const REAL_STATION_TIMEOUT_MS = 15 * 1000;

function getTimeoutMs(maTram) {
  if (maTram === 'TR01') return REAL_STATION_TIMEOUT_MS;
  return config.get().canh_bao.thoi_gian_mat_ket_noi * 1000;
}

function matKetNoi(tram, now = Date.now()) {
  const limit = getTimeoutMs(tram._id);
  return !tram.thoi_diem_nhan_cuoi || now - new Date(tram.thoi_diem_nhan_cuoi).getTime() > limit;
}

async function quet() {
  const cfg = config.get();
  const now = Date.now();
  const hanMacDinh = new Date(now - cfg.canh_bao.thoi_gian_mat_ket_noi * 1000);
  const hanTramThat = new Date(now - REAL_STATION_TIMEOUT_MS);
  const otherIds = cfg.tram.map((t) => t.ma_tram).filter((id) => id !== 'TR01');

  await Promise.all([
    Tram.updateMany(
      {
        _id: 'TR01',
        trang_thai_ket_noi: 'Đang kết nối',
        $or: [{ thoi_diem_nhan_cuoi: null }, { thoi_diem_nhan_cuoi: { $lt: hanTramThat } }],
      },
      { $set: { trang_thai_ket_noi: 'Mất kết nối', co_dang_nhanh: false, so_lan_dat_lien_tiep: 0 } },
    ),
    otherIds.length
      ? Tram.updateMany(
          {
            _id: { $in: otherIds },
            trang_thai_ket_noi: 'Đang kết nối',
            $or: [{ thoi_diem_nhan_cuoi: null }, { thoi_diem_nhan_cuoi: { $lt: hanMacDinh } }],
          },
          { $set: { trang_thai_ket_noi: 'Mất kết nối', co_dang_nhanh: false, so_lan_dat_lien_tiep: 0 } },
        )
      : Promise.resolve(),
  ]);
}

function start(intervalMs = 5000) {
  return setInterval(() => quet().catch((e) => console.error('[connection]', e.message)), intervalMs);
}

module.exports = { matKetNoi, quet, start };
