import { useEffect, useRef } from 'react';

/** Mặc định: tải lại dữ liệu quản trị mỗi 30 giây. */
export const ADMIN_REFRESH_MS = 30_000;

/**
 * Gọi `load` ngay khi mount, sau đó định kỳ mỗi `intervalMs` và mỗi khi người dùng quay lại tab.
 * Bỏ qua lượt định kỳ khi tab đang ẩn để không gọi API vô ích.
 */
export function useAutoRefresh(load: () => void, deps: unknown[] = [], intervalMs = ADMIN_REFRESH_MS) {
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    const run = () => loadRef.current();
    run();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') run();
    }, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, ...deps]);
}
