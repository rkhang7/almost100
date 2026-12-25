import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter, SiteHeader } from '../../../components/site/index.ts';
import { listGames } from '../../../games/registry.ts';
import { getFeaturedGame, getGamePath } from '../../../lib/gameNavigation.ts';
import styles from './AboutPage.module.css';

export const metadata: Metadata = {
  title: 'Giới thiệu — Almost100',
  description:
    'Tìm hiểu về Almost100, quy tắc chấm điểm chỉ đạt 100% khi sai số bằng 0, cách lưu kỷ lục cục bộ và quyền riêng tư.',
};

const GAME_RULE_EXPLANATIONS: Readonly<Record<string, string>> = {
  'perfect-circle':
    'Chấm theo hình dạng (độ lệch bán kính RMS trên các khoảng góc 1°) kết hợp với khe hở giữa điểm đầu và điểm cuối nét vẽ.',
  'find-center':
    'Chấm theo khoảng cách Euclid từ vị trí bạn chọn tới tâm thật của hình tròn trên lưới chuẩn 1.000 × 1.000.',
  'perfect-second':
    'Chấm theo độ lệch thời gian tuyệt đối so với mốc 10.000 ms (10 giây), đo bằng đồng hồ độ phân giải cao của trình duyệt.',
  'split-in-half':
    'Cắt đa giác lồi bằng đường thẳng số hữu tỷ chính xác và chấm theo chênh lệch diện tích |A − B| so với tổng diện tích A + B.',
  'perfect-line':
    'Lấy mẫu 101 điểm dọc nét vẽ từ A đến B, chấm theo độ lệch vuông góc RMS cộng trung bình sai số hai đầu mút so với độ dài AB.',
  'perfect-angle':
    'Chấm theo độ lệch tuyệt đối tính bằng phần mười độ (0,1°) so với góc mục tiêu trong khoảng 15°–165°.',
  'invisible-ball':
    'Chấm theo độ lệch thời gian tuyệt đối kể từ lúc bóng vào màn che so với thời gian chuẩn T (800–2.500 ms).',
  'perfect-fill':
    'Chấm theo độ lệch thể tích trên thang 1.000 đơn vị (10 ms/đơn vị), đổi sang chiều cao chất lỏng theo diện tích tích lũy từng bình.',
  'color-match':
    'Chấm theo khoảng cách Euclid trong không gian RGB nguyên 0–255 so với 255√3. Đây là trò khớp mã màu giải trí, không đo thị giác y khoa.',
  'same-size':
    'Xem hình tròn mẫu trong 2 giây rồi chỉnh bán kính nguyên (80–400) từ trí nhớ; chấm theo độ chênh bán kính so với bán kính mẫu.',
};

export default function AboutPage() {
  const games = listGames();
  const featured = getFeaturedGame();

  return (
    <>
      <SiteHeader />
      <main className={styles.aboutMain}>
        <section className={styles.heroCard} aria-labelledby="about-title">
          <span className={styles.eyebrow}>Giới thiệu & Cách tính điểm</span>
          <h1 id="about-title" className={styles.title}>
            Almost100 là gì?
          </h1>
          <p className={styles.lead}>
            Almost100 là bộ trò chơi ngắn thử thách cảm nhận hình học và thời
            gian của bạn. Mọi trò chơi đều mang tính giải trí và rèn luyện phản
            xạ vui vẻ — không phải bài kiểm tra trí tuệ, khoa học hay y khoa, và
            không yêu cầu tạo tài khoản.
          </p>
        </section>

        <section className={styles.sectionCard} aria-labelledby="scoring-heading">
          <h2 id="scoring-heading" className={styles.sectionTitle}>
            Cách tính điểm
          </h2>
          <p>
            Mỗi lượt chơi hợp lệ đo một sai số không âm (E) so với mốc chuẩn hóa
            của trò chơi (S). Điểm số được tính theo tỷ lệ phần trăm từ 0,00% đến
            100,00%, kèm theo đơn vị sai số thực tế để bạn biết mình lệch bao
            nhiêu và lệch theo hướng nào.
          </p>
          <div className={styles.formulaBox}>
            Điểm thô = 100 × max(0, 1 − E / S) · Mọi sai số dương (E &gt; 0) tối
            đa chỉ đạt 99,99%
          </div>
          <p>
            Kỷ lục cá nhân được so sánh trực tiếp theo sai số chuẩn hóa gốc, nên
            hai lượt cùng hiển thị 99,99% vẫn phân biệt được lượt nào chính xác
            hơn.
          </p>
        </section>

        <section className={styles.sectionCard} aria-labelledby="perfect-heading">
          <h2 id="perfect-heading" className={styles.sectionTitle}>
            Khi nào đạt 100%?
          </h2>
          <ul>
            <li>
              Chỉ khi sai số đo được đúng bằng <strong>0</strong> mới nhận điểm{' '}
              <strong>100,00%</strong>.
            </li>
            <li>
              Các sai số dương rất nhỏ không bao giờ được làm tròn lên 100%, và
              màn hình sẽ hiển thị rõ mức dưới ngưỡng hiển thị (ví dụ:{' '}
              <strong>&lt; 0,01</strong>) thay vì ghi nhầm thành 0.
            </li>
            <li>
              Lượt chơi bị hủy hoặc không hợp lệ không được tính điểm và không
              làm thay đổi kỷ lục cá nhân.
            </li>
          </ul>
        </section>

        <section aria-labelledby="games-rules-heading">
          <h2 id="games-rules-heading" className={styles.sectionTitle}>
            Mười thử thách hiện có
          </h2>
          <div className={styles.gameGrid}>
            {games.map((game) => (
              <article key={game.id} className={styles.gameRuleCard}>
                <h3
                  className={styles.gameBadge}
                  style={{ background: game.accentColor }}
                >
                  {game.title}
                </h3>
                <p>
                  {GAME_RULE_EXPLANATIONS[game.id] ?? game.description}
                </p>
                <Link
                  href={getGamePath(game.slug)}
                  prefetch={false}
                  className={styles.gamePlayLink}
                >
                  Chơi {game.title}
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.sectionCard} aria-labelledby="records-rule-heading">
          <h2 id="records-rule-heading" className={styles.sectionTitle}>
            Cách lưu kỷ lục
          </h2>
          <ul>
            <li>
              Kỷ lục được lưu cục bộ trên trình duyệt theo từng trò chơi, phiên
              bản luật, cách nhập (<strong>Chuột</strong>, <strong>Cảm ứng</strong>,{' '}
              <strong>Bút cảm ứng</strong>, <strong>Bàn phím</strong>) và độ khó.
            </li>
            <li>
              Các nhóm thiết bị khác nhau luôn tách riêng, không gộp thành một
              bảng xếp hạng chung.
            </li>
            <li>
              Mỗi nhóm giữ tối đa 20 lượt hợp lệ gần nhất cùng kỷ lục cao nhất
              độc lập. Thành tích nhập từ phiên bản cũ được tách riêng và đánh
              dấu chưa có dữ liệu sai lệch chi tiết.
            </li>
          </ul>
        </section>

        <section className={styles.sectionCard} aria-labelledby="device-limits-heading">
          <h2 id="device-limits-heading" className={styles.sectionTitle}>
            Giới hạn độ chính xác của thiết bị
          </h2>
          <p>
            Độ phân giải màn hình, tần số lấy mẫu cảm ứng hoặc chuột, độ trễ xử
            lý của trình duyệt và độ ổn định đồng hồ có thể khác nhau giữa từng
            thiết bị. Vì vậy điểm số phù hợp nhất để bạn tự theo dõi trên cùng
            một thiết bị và phương thức nhập, không dùng để so sánh xếp hạng chính
            thức giữa các thiết bị khác nhau.
          </p>
        </section>

        <section className={styles.sectionCard} aria-labelledby="privacy-heading">
          <h2 id="privacy-heading" className={styles.sectionTitle}>
            Quyền riêng tư
          </h2>
          <ul>
            <li>
              Không cần đăng nhập, không thu thập thông tin cá nhân và không gửi
              tọa độ nét vẽ hay kết quả lên máy chủ.
            </li>
            <li>
              Toàn bộ kỷ lục chỉ nằm trong bộ nhớ cục bộ của trình duyệt (hoặc
              tạm thời trong phiên nếu trình duyệt chặn lưu trữ).
            </li>
            <li>
              Bạn có thể xem chi tiết và xóa từng nhóm hoặc toàn bộ lịch sử bất
              cứ lúc nào tại trang <Link href="/vi/best/" prefetch={false}>Kỷ lục cá nhân</Link>.
            </li>
          </ul>
          <div className={styles.actionsRow}>
            <Link
              href={getGamePath(featured.slug)}
              prefetch={false}
              className={styles.primaryLink}
            >
              Thử {featured.title}
            </Link>
            <Link href="/vi/best/" prefetch={false} className={styles.secondaryLink}>
              Xem kỷ lục
            </Link>
            <Link href="/" prefetch={false} className={styles.secondaryLink}>
              Về trang chủ
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
