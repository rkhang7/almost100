import type { Dictionary } from '../types.ts';

export const viDictionary: Dictionary = Object.freeze({
  locale: 'vi',
  htmlLang: 'vi',
  intlLocale: 'vi-VN',
  siteName: 'Almost100',
  skipToContent: 'Bỏ qua đến nội dung chính',
  nav: {
    home: 'Trang chủ',
    games: 'Trò chơi',
    records: 'Kỷ lục',
    about: 'Giới thiệu',
    openMenu: 'Mở menu',
    closeMenu: 'Đóng menu',
    menuLabel: 'Menu điều hướng',
    mainNavLabel: 'Điều hướng chính',
    footerNavLabel: 'Điều hướng chân trang',
    languageSwitcherLabel: 'Chuyển đổi ngôn ngữ',
    switchToVi: 'Tiếng Việt',
    switchToEn: 'English',
  },
  footer: {
    tagline: 'Chỉ sai số đo bằng 0 mới đạt 100,00%.',
    note: 'Lưu cục bộ trên thiết bị · Không yêu cầu tài khoản · Không thu thập dữ liệu cá nhân.',
  },
  home: {
    seoTitle: 'Almost100 — Bạn có thể đạt 100%?',
    seoDescription:
      'Mười thử thách độ chính xác tưởng chừng đơn giản: Vẽ vòng tròn, Tìm tâm, Đếm 10 giây, Chia đôi hình, Vẽ đường thẳng, Ước lượng góc, Quả bóng vô hình, Đổ đầy chính xác, Pha màu và Ghi nhớ kích thước.',
    heroBadge: 'Chỉ sai số bằng 0 mới đạt 100,00%',
    heroTitleBefore: 'Bạn có thể đạt ',
    heroTitleEmphasis: '100%',
    heroTitleAfter: '?',
    heroSubtitle:
      'Những thử thách tưởng chừng đơn giản. Nhưng hoàn hảo thì không dễ.',
    ctaPlay: 'Thử ngay',
    ctaRecords: 'Kỷ lục',
    gamesHeading: 'Danh sách thử thách',
    playCardCta: 'Chơi ngay',
    noRecordYet: 'Chưa có kỷ lục',
    bestPrefix: 'Kỷ lục',
  },
  gameShell: {
    ready: 'Sẵn sàng',
    playing: 'Đang chơi',
    preparing: '•••',
    personalBest: 'Kỷ lục cá nhân',
    cancelRound: 'Hủy lượt',
    backToHome: 'Về trang chủ',
    exitGameAria: 'Thoát trò chơi và về trang chủ',
    retry: 'Thử lại',
    playAgain: 'Chơi lại',
    copyResult: 'Sao chép kết quả',
    copied: 'Đã sao chép!',
    copyFailed: 'Không thể sao chép',
    share: 'Chia sẻ',
    shareImage: 'Tải thẻ ảnh',
    nextGame: 'Trò tiếp theo',
    relatedGamesHeading: 'Thử thách liên quan',
    cancelledTitle: 'Lượt chơi đã hủy',
    cancelReasons: {
      USER_CANCELLED: 'Bạn đã hủy lượt chơi này.',
      TAB_HIDDEN: 'Bạn đã chuyển tab giữa chừng nên lượt chơi bị hủy.',
      WINDOW_BLUR: 'Cửa sổ mất tiêu điểm giữa lượt chơi.',
      POINTER_CANCELLED: 'Thao tác chạm hoặc kéo bị gián đoạn.',
      INPUT_CHANGED: 'Thiết bị nhập đã thay đổi giữa lượt chơi.',
      RESIZE: 'Kích thước khung vẽ thay đổi giữa lượt chơi.',
      TIMEOUT: 'Đã hết thời gian chờ cho lượt chơi này.',
      INVALID_INPUT: 'Dữ liệu thao tác chưa đủ điều kiện chấm điểm.',
    },
    newRecord: 'Kỷ lục mới!',
    firstRecord: 'Lượt đầu tiên được ghi nhận!',
    tiedRecord: 'Đồng hạng kỷ lục!',
    recentAttempts: 'Lượt gần nhất',
    vsPrevious: 'So với lượt trước',
  },
  share: {
    achieved: (score: string) => `Tôi đạt ${score}!`,
    challengePrompt: 'Bạn có thể chính xác hơn tôi không?',
    cardFooter: 'Chỉ sai số bằng 0 mới đạt 100,00%',
  },
  records: {
    seoTitle: 'Kỷ lục cá nhân — Almost100',
    seoDescription:
      'Xem kỷ lục cá nhân, lịch sử gần nhất và quản lý dữ liệu trò chơi được lưu cục bộ trên thiết bị của bạn.',
    eyebrow: 'Lưu cục bộ trên thiết bị',
    title: 'Kỷ lục cá nhân',
    lead: 'Thành tích được tách riêng theo từng trò chơi, cách nhập và phiên bản luật để đảm bảo công bằng.',
    emptyTitle: 'Chưa có kỷ lục nào',
    emptyDescription:
      'Hãy chơi thử một trong 10 thử thách của Almost100. Kỷ lục và 20 lượt gần nhất mỗi nhóm sẽ xuất hiện tại đây.',
    emptyCta: 'Bắt đầu chơi',
    clearAll: 'Xóa toàn bộ lịch sử',
    clearGroup: 'Xóa nhóm này',
    confirmClearTitle: 'Xác nhận xóa dữ liệu',
    confirmClearBody:
      'Hành động này không thể hoàn tác. Dữ liệu chỉ bị xóa trên trình duyệt hiện tại.',
    confirm: 'Xóa dữ liệu',
    cancel: 'Giữ lại',
    bestScore: 'Kỷ lục',
    attemptsCount: (count: number) => `${count} lượt gần nhất`,
    legacyTitle: 'Thành tích nhập từ phiên bản cũ',
    legacyNote:
      'Các bản ghi này được di trú từ phiên bản v1 và chưa có đầy đủ thông tin sai lệch chi tiết.',
    unverifiedLegacy: 'Bản cũ (chưa xác minh)',
    inputLabels: {
      mouse: 'Chuột',
      touch: 'Cảm ứng',
      pen: 'Bút cảm ứng',
      keyboard: 'Bàn phím',
      unknown: 'Không xác định',
    },
    homepageBestLabels: {
      mouse: 'Kỷ lục chuột',
      touch: 'Kỷ lục cảm ứng',
      pen: 'Kỷ lục bút cảm ứng',
      keyboard: 'Kỷ lục bàn phím',
      unknown: 'Kỷ lục khác',
    },
    difficultyStandard: 'Tiêu chuẩn',
    ruleVersionPrefix: 'Luật v',
  },
  storage: {
    persistentTitle: 'Lưu cục bộ trên thiết bị',
    persistentMessage:
      'Kỷ lục và lịch sử chơi được lưu trực tiếp trong trình duyệt của bạn.',
    conflictTitle: 'Dữ liệu đã thay đổi ở tab khác',
    conflictMessage:
      'Để tránh ghi đè dữ liệu mới hơn, các thay đổi trong tab này hiện chỉ được giữ tạm.',
    quotaTitle: 'Bộ nhớ trình duyệt đã đầy',
    quotaMessage:
      'Không thể ghi thêm vào bộ nhớ vĩnh viễn. Kết quả mới chỉ được lưu tạm trong phiên này.',
    securityTitle: 'Lưu trữ cục bộ đang bị hạn chế',
    securityMessage:
      'Trình duyệt đang chặn ghi vào bộ nhớ cục bộ. Kỷ lục hiện chỉ được lưu tạm trong phiên này.',
    corruptedTitle: 'Dữ liệu lưu trữ bị hỏng',
    corruptedMessage:
      'Hệ thống đã chuyển sang chế độ bảo vệ tạm thời để không làm mất dữ liệu gốc.',
    unsupportedTitle: 'Phiên bản dữ liệu không tương thích',
    unsupportedMessage:
      'Dữ liệu hiện có thuộc phiên bản mới hơn nên được giữ nguyên ở chế độ chỉ đọc.',
    writeFailedTitle: 'Không thể lưu vào thiết bị',
    writeFailedMessage:
      'Ghi dữ liệu không thành công. Kết quả hiện chỉ được giữ tạm trong phiên này.',
    unavailableTitle: 'Đang dùng bộ nhớ tạm',
    unavailableMessage:
      'Bộ nhớ vĩnh viễn không khả dụng. Dữ liệu chỉ được giữ tạm cho đến khi bạn tải lại hoặc đóng trang.',
    reloadButton: 'Tải lại dữ liệu',
  },
  about: {
    seoTitle: 'Giới thiệu — Almost100',
    seoDescription:
      'Tìm hiểu về Almost100, quy tắc chấm điểm chỉ đạt 100% khi sai số bằng 0, cách lưu kỷ lục cục bộ và quyền riêng tư.',
    eyebrow: 'Giới thiệu & Cách tính điểm',
    title: 'Almost100 là gì?',
    lead: 'Almost100 là bộ trò chơi ngắn thử thách cảm nhận hình học và thời gian của bạn. Mọi trò chơi đều mang tính giải trí và rèn luyện phản xạ vui vẻ — không phải bài kiểm tra trí tuệ, khoa học hay y khoa, và không yêu cầu tạo tài khoản.',
    scoringTitle: 'Cách tính điểm',
    scoringBody1:
      'Mỗi lượt chơi hợp lệ đo một sai số không âm (E) so với mốc chuẩn hóa của trò chơi (S). Điểm số được tính theo tỷ lệ phần trăm từ 0,00% đến 100,00%, kèm theo đơn vị sai số thực tế để bạn biết mình lệch bao nhiêu và lệch theo hướng nào.',
    scoringFormula:
      'Điểm thô = 100 × max(0, 1 − E / S) · Mọi sai số dương (E > 0) tối đa chỉ đạt 99,99%',
    scoringBody2:
      'Kỷ lục cá nhân được so sánh trực tiếp theo sai số chuẩn hóa gốc, nên hai lượt cùng hiển thị 99,99% vẫn phân biệt được lượt nào chính xác hơn.',
    perfectTitle: 'Khi nào đạt 100%?',
    perfectItems: [
      'Chỉ khi sai số đo được đúng bằng 0 mới nhận điểm 100,00%.',
      'Các sai số dương rất nhỏ không bao giờ được làm tròn lên 100%, và màn hình sẽ hiển thị rõ mức dưới ngưỡng hiển thị (ví dụ: < 0,01) thay vì ghi nhầm thành 0.',
      'Lượt chơi bị hủy hoặc không hợp lệ không được tính điểm và không làm thay đổi kỷ lục cá nhân.',
    ],
    gamesTitle: 'Mười thử thách hiện có',
    playGamePrefix: 'Chơi',
    recordsTitle: 'Cách lưu kỷ lục',
    recordsItems: [
      'Kỷ lục được lưu cục bộ trên trình duyệt theo từng trò chơi, phiên bản luật, cách nhập (Chuột, Cảm ứng, Bút cảm ứng, Bàn phím) và độ khó.',
      'Các nhóm thiết bị khác nhau luôn tách riêng, không gộp thành một bảng xếp hạng chung.',
      'Mỗi nhóm giữ tối đa 20 lượt hợp lệ gần nhất cùng kỷ lục cao nhất độc lập. Thành tích nhập từ phiên bản cũ được tách riêng và đánh dấu chưa có dữ liệu sai lệch chi tiết.',
    ],
    limitsTitle: 'Giới hạn độ chính xác của thiết bị',
    limitsBody:
      'Độ phân giải màn hình, tần số lấy mẫu cảm ứng hoặc chuột, độ trễ xử lý của trình duyệt và độ ổn định đồng hồ có thể khác nhau giữa từng thiết bị. Vì vậy điểm số phù hợp nhất để bạn tự theo dõi trên cùng một thiết bị và phương thức nhập, không dùng để so sánh xếp hạng chính thức giữa các thiết bị khác nhau.',
    privacyTitle: 'Quyền riêng tư',
    privacyItems: [
      'Không cần đăng nhập, không thu thập thông tin cá nhân và không gửi tọa độ nét vẽ hay kết quả lên máy chủ.',
      'Toàn bộ kỷ lục chỉ nằm trong bộ nhớ cục bộ của trình duyệt (hoặc tạm thời trong phiên nếu trình duyệt chặn lưu trữ).',
      'Bạn có thể xem chi tiết và xóa từng nhóm hoặc toàn bộ lịch sử bất cứ lúc nào tại trang Kỷ lục cá nhân.',
    ],
    viewRecords: 'Xem kỷ lục',
    backHome: 'Về trang chủ',
    tryPrefix: 'Thử',
  },
  games: {
    'perfect-circle': {
      title: 'Vẽ vòng tròn',
      shortDescription: 'Một nét quanh chấm giữa để đo độ tròn và khe hở hai đầu.',
      seoTitle: 'Vẽ vòng tròn tính điểm — Almost100',
      seoDescription:
        'Vẽ một vòng tròn bằng một nét quanh tâm cho sẵn. Đo độ lệch bán kính RMS theo từng độ góc và khe hở hai đầu nét. Chỉ sai số 0 mới đạt 100,00%.',
      instructionsTitle: 'Cách chơi Vẽ vòng tròn',
      instructions: [
        'Đặt chuột, ngón tay hoặc bút cảm ứng cách chấm tâm một khoảng hợp lệ và vẽ đúng một vòng khép kín quanh tâm.',
        'Giữ nguyên một nét liền từ lúc chạm đến khi nhả. Ứng dụng không tự nối hai đầu nét.',
        'Sau khi nhả tay, vòng tròn chuẩn và đoạn lệch lớn nhất sẽ hiện ra để bạn điều chỉnh ở lượt tiếp theo.',
      ],
      scoringTitle: 'Cách chấm điểm',
      scoringSummary:
        'Lấy mẫu đại diện trên mỗi khoảng góc 1° để tính độ lệch bán kính trung bình bình phương (D) và cộng với khoảng hở hai đầu (C).',
      scoringFormula: 'E = 0,8 × D + 0,2 × C · S = R · Điểm = 100 × max(0, 1 − E / S)',
      scoringExamples: [
        { label: 'D = 10, C = 20, R = 250', detail: 'E = 12 → 95,20%' },
        { label: 'Mọi điểm cách đúng R và khép kín', detail: 'E = 0 → 100,00%' },
      ],
      deviceLimitsTitle: 'Giới hạn thiết bị',
      deviceLimits: [
        'Trò chơi yêu cầu thao tác vẽ bằng chuột, cảm ứng hoặc bút cảm ứng trên vùng canvas.',
        'Tần số lấy mẫu giữa các thiết bị khác nhau có thể ảnh hưởng số điểm thu thập được trên một nét vẽ nhanh.',
      ],
      relatedGameIds: ['find-center', 'perfect-line'],
      ruleExplanation:
        'Chấm theo hình dạng (độ lệch bán kính RMS trên các khoảng góc 1°) kết hợp với khe hở giữa điểm đầu và điểm cuối nét vẽ.',
    },
    'find-center': {
      title: 'Tìm tâm',
      shortDescription: 'Đặt dấu ngắm vào chính giữa hình tròn mà không có điểm đánh dấu.',
      seoTitle: 'Trò chơi tìm tâm hình tròn — Almost100',
      seoDescription:
        'Ước lượng tâm của hình tròn trên lưới tọa độ chuẩn 1.000 × 1.000. Xem hướng lệch ngang/dọc và thử thách bạn bè cùng mã đề.',
      instructionsTitle: 'Cách chơi Tìm tâm',
      instructions: [
        'Quan sát hình tròn không có dấu tâm được sinh theo mã đề.',
        'Kéo dấu ngắm (hoặc dùng phím mũi tên để chỉnh từng đơn vị) rồi thả hoặc nhấn Enter để chốt.',
        'Hệ thống hiện cả điểm bạn chọn, tâm thật và hướng lệch theo trục ngang/dọc.',
      ],
      scoringTitle: 'Cách chấm điểm',
      scoringSummary:
        'Tâm nằm trên lưới số nguyên 0–1.000. Sai số là khoảng cách Euclid giữa điểm chọn và tâm thật.',
      scoringFormula: 'E = √(dx² + dy²) · S = R · Điểm = 100 × max(0, 1 − E / S)',
      scoringExamples: [
        { label: 'Lệch ngang 3, dọc 4 (R = 250)', detail: 'E = 5 → 98,00%' },
        { label: 'dx = 0, dy = 0', detail: 'E = 0 → 100,00%' },
      ],
      deviceLimitsTitle: 'Giới hạn thiết bị',
      deviceLimits: [
        'Kỷ lục dùng chuột/cảm ứng được tách riêng với kỷ lục dùng bàn phím.',
        'Độ phân giải màn hình nhỏ làm thu gọn hình tròn nhưng vẫn giữ nguyên hệ tọa độ logic 1.000 × 1.000.',
      ],
      relatedGameIds: ['perfect-circle', 'split-in-half'],
      ruleExplanation:
        'Chấm theo khoảng cách Euclid từ vị trí bạn chọn tới tâm thật của hình tròn trên lưới chuẩn 1.000 × 1.000.',
    },
    'perfect-second': {
      title: 'Đếm 10 giây',
      shortDescription: 'Bấm để bắt đầu và dừng đúng mốc 10,000 giây khi đồng hồ bị ẩn.',
      seoTitle: 'Thử thách đếm 10 giây chính xác — Almost100',
      seoDescription:
        'Bắt đầu và dừng đúng 10,000 giây không nhìn đồng hồ. Xem biểu đồ bấm sớm hoặc muộn qua từng lượt chơi.',
      instructionsTitle: 'Cách chơi Đếm 10 giây',
      instructions: [
        'Nhấn nút Bắt đầu (hoặc phím Space/Enter) để khởi động bộ đếm ẩn.',
        'Tự đếm trong đầu đúng 10 giây rồi nhấn lại cùng phương thức đó để dừng.',
        'Màn kết quả cho biết bạn bấm sớm hay muộn bao nhiêu mili-giây.',
      ],
      scoringTitle: 'Cách chấm điểm',
      scoringSummary:
        'Đo hiệu hai mốc performance.now() trên cùng trang theo đơn vị mili-giây (ms).',
      scoringFormula: 'E = |thời gian đo − 10.000| · S = 10.000 ms',
      scoringExamples: [
        { label: 'Dừng ở 9.963 ms hoặc 10.037 ms', detail: 'E = 37 ms → 99,63%' },
        { label: 'Dừng đúng 10.000 ms', detail: 'E = 0 → 100,00%' },
      ],
      deviceLimitsTitle: 'Giới hạn thiết bị',
      deviceLimits: [
        'Độ phân giải đồng hồ trình duyệt và độ trễ phần cứng có thể khác nhau giữa các thiết bị.',
        'Chuyển tab hoặc mất tiêu điểm giữa lượt sẽ tự hủy lượt chơi để đảm bảo công bằng.',
      ],
      relatedGameIds: ['invisible-ball', 'perfect-fill'],
      ruleExplanation:
        'Chấm theo độ lệch thời gian tuyệt đối so với mốc 10.000 ms (10 giây), đo bằng đồng hồ độ phân giải cao của trình duyệt.',
    },
    'split-in-half': {
      title: 'Chia đôi hình',
      shortDescription: 'Kẻ một đường thẳng cắt đa giác thành hai phần có diện tích bằng nhau.',
      seoTitle: 'Chia đôi hình chính xác — Almost100',
      seoDescription:
        'Kẻ một đường thẳng cắt hình chữ nhật hoặc đa giác lồi thành hai nửa bằng nhau. Tính diện tích bằng phân số chính xác.',
      instructionsTitle: 'Cách chơi Chia đôi hình',
      instructions: [
        'Quan sát đa giác lồi hiển thị trên vùng chơi.',
        'Kéo một đường thẳng đi qua hình để chia thành hai phần có diện tích dương.',
        'Xem tỷ lệ phần trăm từng nửa ngay sau khi thả tay.',
      ],
      scoringTitle: 'Cách chấm điểm',
      scoringSummary:
        'Tính diện tích hai nửa bằng công thức dây giày với giao điểm số hữu tỷ chính xác.',
      scoringFormula: 'E = |A − B| · S = A + B',
      scoringExamples: [
        { label: '49,8% / 50,2%', detail: 'E = 0,4 → 99,60%' },
        { label: '50,0% / 50,0%', detail: 'E = 0 → 100,00%' },
      ],
      deviceLimitsTitle: 'Giới hạn thiết bị',
      deviceLimits: [
        'Màn hình nhỏ có thể làm thao tác đặt hai điểm cắt khó tinh chỉnh hơn so với màn hình lớn.',
      ],
      relatedGameIds: ['find-center', 'perfect-angle'],
      ruleExplanation:
        'Cắt đa giác lồi bằng đường thẳng số hữu tỷ chính xác và chấm theo chênh lệch diện tích |A − B| so với tổng diện tích A + B.',
    },
    'perfect-line': {
      title: 'Vẽ đường thẳng',
      shortDescription: 'Nối điểm A đến điểm B bằng một nét thẳng tay nhất có thể.',
      seoTitle: 'Vẽ đường thẳng chính xác — Almost100',
      seoDescription:
        'Vẽ một nét từ A đến B không dùng thước. Đo độ lệch vuông góc RMS dọc theo 101 điểm mẫu và sai số hai đầu mút.',
      instructionsTitle: 'Cách chơi Vẽ đường thẳng',
      instructions: [
        'Đặt bút/chuột/ngón tay trong vùng bắt đầu A.',
        'Kéo một nét thẳng tiến về vùng kết thúc B và nhả tay.',
        'So sánh nét vẽ thực tế với đường thẳng lý tưởng AB.',
      ],
      scoringTitle: 'Cách chấm điểm',
      scoringSummary:
        'Lấy lại 101 mẫu đều dọc theo nét vẽ, tính độ lệch vuông góc RMS (D) cộng trung bình khoảng cách hai đầu mút tới A và B.',
      scoringFormula: 'E = D + (dA + dB) / 2 · S = |AB|',
      scoringExamples: [
        { label: 'E = 5, độ dài AB = 500', detail: 'Điểm = 99,00%' },
        { label: 'Mọi điểm thẳng hàng & khớp A, B', detail: 'E = 0 → 100,00%' },
      ],
      deviceLimitsTitle: 'Giới hạn thiết bị',
      deviceLimits: [
        'Trò chơi yêu cầu thao tác vẽ liên tục trên màn hình cảm ứng hoặc chuột.',
      ],
      relatedGameIds: ['perfect-circle', 'perfect-angle'],
      ruleExplanation:
        'Lấy mẫu 101 điểm dọc nét vẽ từ A đến B, chấm theo độ lệch vuông góc RMS cộng trung bình sai số hai đầu mút so với độ dài AB.',
    },
    'perfect-angle': {
      title: 'Ước lượng góc',
      shortDescription: 'Xoay tia thứ hai để tạo đúng góc mục tiêu từ 15° đến 165°.',
      seoTitle: 'Ước lượng góc chính xác — Almost100',
      seoDescription:
        'Kéo tia thứ hai để tạo đúng góc yêu cầu với độ phân giải 0,1°. So sánh cung góc sai lệch trực quan.',
      instructionsTitle: 'Cách chơi Ước lượng góc',
      instructions: [
        'Đọc số đo góc mục tiêu hiển thị trên màn hình (15°–165°).',
        'Kéo tia thứ hai hoặc chỉnh bằng bàn phím với bước 0,1°.',
        'Xác nhận để xem cung góc sai lệch giữa góc bạn chọn và góc chuẩn.',
      ],
      scoringTitle: 'Cách chấm điểm',
      scoringSummary:
        'Sai số là độ chênh tuyệt đối tính theo phần mười độ so với thang chuẩn 180° (1.800 phần mười độ).',
      scoringFormula: 'E = |góc chọn − góc mục tiêu| × 10 · S = 1.800',
      scoringExamples: [
        { label: '87,3° so với 90,0°', detail: 'E = 27 → 98,50%' },
        { label: 'Khớp đúng góc mục tiêu', detail: 'E = 0 → 100,00%' },
      ],
      deviceLimitsTitle: 'Giới hạn thiết bị',
      deviceLimits: [
        'Xoay bằng bàn phím cho phép tinh chỉnh bước 0,1° ổn định hơn trên màn hình nhỏ.',
      ],
      relatedGameIds: ['split-in-half', 'perfect-line'],
      ruleExplanation:
        'Chấm theo độ lệch tuyệt đối tính bằng phần mười độ (0,1°) so với góc mục tiêu trong khoảng 15°–165°.',
    },
    'invisible-ball': {
      title: 'Quả bóng vô hình',
      shortDescription: 'Nhấn dừng đúng lúc quả bóng đi khuất chạm tới vạch đích.',
      seoTitle: 'Quả bóng vô hình — Almost100',
      seoDescription:
        'Dự đoán thời điểm quả bóng chuyển động đều sau màn che chạm vạch đích. Kiểm tra cảm nhận tốc độ và thời gian.',
      instructionsTitle: 'Cách chơi Quả bóng vô hình',
      instructions: [
        'Nhấn Bắt đầu để quả bóng lăn đều về phía màn che.',
        'Giữ nhịp tốc độ trong đầu khi bóng biến mất sau màn che.',
        'Nhấn dừng đúng khoảnh khắc tâm bóng chạm vạch đích.',
      ],
      scoringTitle: 'Cách chấm điểm',
      scoringSummary:
        'So sánh thời gian kể từ lúc bóng khuất tới lúc bạn bấm với thời gian chuẩn T (800–2.500 ms).',
      scoringFormula: 'E = |actualHiddenMs − T| · S = T',
      scoringExamples: [
        { label: 'T = 2.000 ms, sớm 100 ms', detail: 'E = 100 ms → 95,00%' },
        { label: 'Chạm đúng thời điểm T', detail: 'E = 0 → 100,00%' },
      ],
      deviceLimitsTitle: 'Giới hạn thiết bị',
      deviceLimits: [
        'Chuyển tab hoặc quá thời gian chờ sẽ hủy lượt chơi để tránh kết quả không hợp lệ.',
      ],
      relatedGameIds: ['perfect-second', 'perfect-fill'],
      ruleExplanation:
        'Chấm theo độ lệch thời gian tuyệt đối kể từ lúc bóng vào màn che so với thời gian chuẩn T (800–2.500 ms).',
    },
    'perfect-fill': {
      title: 'Đổ đầy chính xác',
      shortDescription: 'Nhấn giữ để đổ và thả đúng vạch thể tích mục tiêu trong 4 dạng bình.',
      seoTitle: 'Đổ đầy chính xác — Almost100',
      seoDescription:
        'Nhấn giữ để đổ chất lỏng vào 4 dạng bình khác nhau và dừng đúng thể tích mục tiêu từ 200 đến 800/1.000.',
      instructionsTitle: 'Cách chơi Đổ đầy chính xác',
      instructions: [
        'Quan sát hình dạng bình và mức thể tích mục tiêu (200–800 trên thang 1.000).',
        'Nhấn giữ chuột, ngón tay hoặc phím Space để đổ; thả tay để dừng.',
        'Lưu ý bình cổ hẹp và bình đồng hồ cát không tăng chiều cao đều như bình trụ.',
      ],
      scoringTitle: 'Cách chấm điểm',
      scoringSummary:
        'Mỗi 10 ms thêm 1 đơn vị thể tích trên thang 1.000. Đầy bình sẽ tự chốt lượt.',
      scoringFormula: 'E = |thể tích đổ − mục tiêu| · S = 1.000',
      scoringExamples: [
        { label: '643 thay vì 650', detail: 'E = 7 → 99,30%' },
        { label: 'Dừng đúng mục tiêu', detail: 'E = 0 → 100,00%' },
      ],
      deviceLimitsTitle: 'Giới hạn thiết bị',
      deviceLimits: [
        'Độ trễ sự kiện nhấn/thả của bàn phím và màn hình cảm ứng có thể khác nhau vài mili-giây.',
      ],
      relatedGameIds: ['perfect-second', 'invisible-ball'],
      ruleExplanation:
        'Chấm theo độ lệch thể tích trên thang 1.000 đơn vị (10 ms/đơn vị), đổi sang chiều cao chất lỏng theo diện tích tích lũy từng bình.',
    },
    'color-match': {
      title: 'Pha màu',
      shortDescription: 'Chỉnh ba thanh RGB 0–255 để khớp tuyệt đối với ô màu mẫu sRGB.',
      seoTitle: 'Pha màu RGB — Almost100',
      seoDescription:
        'Chỉnh 3 kênh màu đỏ, xanh lá, xanh dương (0–255) để tái tạo ô màu mẫu sRGB. Kiểm tra cảm nhận màu sắc giải trí.',
      instructionsTitle: 'Cách chơi Pha màu',
      instructions: [
        'Quan sát ô màu mẫu sRGB phẳng (không hiện mã màu khi đang chơi).',
        'Kéo ba thanh trượt RGB (0–255) cho tới khi hai ô màu trông giống nhau nhất.',
        'Nhấn Xác nhận màu để xem mã HEX/RGB và chênh lệch từng kênh.',
      ],
      scoringTitle: 'Cách chấm điểm',
      scoringSummary:
        'Sai số là khoảng cách Euclid giữa hai bộ số nguyên RGB so với khoảng cách lớn nhất 255√3.',
      scoringFormula: 'E = √(dR² + dG² + dB²) · S = 255√3',
      scoringExamples: [
        { label: 'Đen (0,0,0) so với Trắng (255,255,255)', detail: '0,00%' },
        { label: 'Khớp cả 3 kênh RGB', detail: 'E = 0 → 100,00%' },
      ],
      deviceLimitsTitle: 'Giới hạn thiết bị',
      deviceLimits: [
        'Đây là trò khớp mã màu RGB giải trí, không phải bài kiểm tra thị giác y khoa.',
        'Độ sáng và cấu hình màu màn hình ảnh hưởng trực tiếp tới cảm nhận màu.',
      ],
      relatedGameIds: ['same-size', 'find-center'],
      ruleExplanation:
        'Chấm theo khoảng cách Euclid trong không gian RGB nguyên 0–255 so với 255√3. Đây là trò khớp mã màu giải trí, không đo thị giác y khoa.',
    },
    'same-size': {
      title: 'Ghi nhớ kích thước',
      shortDescription: 'Xem hình tròn mẫu trong 2 giây rồi chỉnh lại đúng bán kính từ trí nhớ.',
      seoTitle: 'Ghi nhớ kích thước hình tròn — Almost100',
      seoDescription:
        'Ghi nhớ kích thước một hình tròn trong 2 giây, sau đó tái tạo đúng bán kính nguyên từ 80 đến 400.',
      instructionsTitle: 'Cách chơi Ghi nhớ kích thước',
      instructions: [
        'Nhấn Bắt đầu để xem hình tròn mẫu trong đúng 2 giây.',
        'Khi hình mẫu biến mất, kéo thanh trượt hoặc dùng phím mũi tên để chỉnh bán kính (80–400).',
        'Xác nhận để xem hai hình tròn chồng lên nhau và độ lệch bán kính.',
      ],
      scoringTitle: 'Cách chấm điểm',
      scoringSummary:
        'Sai số là độ chênh tuyệt đối giữa bán kính bạn chọn và bán kính mục tiêu.',
      scoringFormula: 'E = |R chọn − R mẫu| · S = R mẫu',
      scoringExamples: [
        { label: 'Chọn 210 so với 200', detail: 'E = 10 → 95,00%' },
        { label: 'Chọn đúng 200', detail: 'E = 0 → 100,00%' },
      ],
      deviceLimitsTitle: 'Giới hạn thiết bị',
      deviceLimits: [
        'Thay đổi kích thước cửa sổ hoặc ẩn tab giữa lượt sẽ hủy lượt chơi để đảm bảo công bằng.',
      ],
      relatedGameIds: ['color-match', 'perfect-circle'],
      ruleExplanation:
        'Xem hình tròn mẫu trong 2 giây rồi chỉnh bán kính nguyên (80–400) từ trí nhớ; chấm theo độ chênh bán kính so với bán kính mẫu.',
    },
  },
});
