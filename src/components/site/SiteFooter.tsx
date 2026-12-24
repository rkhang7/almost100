import Link from 'next/link';
import styles from './SiteNavigation.module.css';

export function SiteFooter() {
  return (
    <footer className={styles.footer} data-testid="site-footer">
      <div className={styles.footerBrand}>
        <b>Almost100</b>
        <span>· Thử thách độ chính xác</span>
      </div>
      <nav className={styles.footerLinks} aria-label="Liên kết chân trang">
        <Link href="/" prefetch={false}>Trang chủ</Link>
        <Link href="/vi/best/" prefetch={false}>Kỷ lục</Link>
        <Link href="/vi/about/" prefetch={false}>Giới thiệu</Link>
      </nav>
    </footer>
  );
}
