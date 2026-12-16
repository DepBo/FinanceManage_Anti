import { formatVnd } from "@/lib/money";

export type CapaQuoteCategory =
  | "greeting"
  | "everyday"
  | "humor"
  | "interaction"
  | "balance"
  | "income"
  | "expense"
  | "piggy_bank"
  | "budget"
  | "achievement"
  | "easter_egg";

export type CapaTimeSlot = "morning" | "noon" | "afternoon" | "evening" | "late_night";

export type CapaQuoteExpression =
  | "idle"
  | "chill"
  | "laugh"
  | "love"
  | "surprised"
  | "cool"
  | "shy"
  | "rich"
  | "dizzy"
  | "wink";

export type CapaQuoteTrigger =
  | "spontaneous"
  | "time_greeting"
  | "end_of_week"
  | "click_1"
  | "click_2"
  | "click_fast"
  | "click_spam_6"
  | "click_nose"
  | "click_ear"
  | "click_palm"
  | "click_house"
  | "click_coin"
  | "cursor_circle"
  | "drag_start"
  | "drag_drop"
  | "afk_idle"
  | "afk_return"
  | "theme_dark"
  | "theme_light"
  | "sound_mute"
  | "balance_normal"
  | "balance_low"
  | "balance_up"
  | "income_added"
  | "payday"
  | "expense_added"
  | "expense_stats"
  | "piggy_empty"
  | "piggy_created"
  | "piggy_deposit"
  | "piggy_withdraw"
  | "piggy_progress"
  | "piggy_inactive"
  | "piggy_total"
  | "budget_plenty"
  | "budget_steady"
  | "budget_warning"
  | "budget_over"
  | "achievement";

export interface CapaQuoteEntry {
  id: string;
  category: CapaQuoteCategory;
  trigger: CapaQuoteTrigger;
  text: string;
  expression: CapaQuoteExpression;
  timeSlot?: CapaTimeSlot;
  expenseKeyword?: string;
  progressRange?: readonly [min: number, max: number];
  requiresVisibleBalance?: boolean;
  requiredVars?: readonly (keyof CapaQuoteVars)[];
  cooldownMs?: number;
}

export interface CapaQuoteVars {
  remaining?: string;
  totalExpense?: string;
  spentPercent?: number;
  dailyAllowance?: string;
  streak?: number;
  totalSaved?: string;
  goalName?: string;
  progressPercent?: number;
  remainingToTarget?: string;
  amount?: string;
  daysLeft?: number;
  todayExpense?: string;
  coffeeCount?: number;
  foodMonthly?: string;
  diffYesterday?: string;
  largestAmount?: string;
  largestCategory?: string;
  inactiveDays?: number;
  overAmount?: string;
  txCount?: number;
  zeroExpenseDays?: number;
}

export interface CapaQuoteContext {
  hour?: number;
  isEndOfWeek?: boolean;
  hideBalances?: boolean;
  spentPercent?: number;
  remainingBalance?: number;
  totalExpense?: number;
  dailyAllowance?: number;
  daysLeft?: number;
  overBudgetAmount?: number;
  streakDays?: number;
  loggedToday?: boolean;
  hasPiggyGoals?: boolean;
  totalSaved?: number;
  activeGoal?: {
    name: string;
    progressPercent: number;
    remainingToTarget: number;
    inactiveDays?: number;
  } | null;
  lastAmount?: number;
  expenseCategoryName?: string;
  todayExpense?: number;
  coffeeCountWeek?: number;
  foodMonthly?: number;
  savedVsYesterday?: number;
  largestToday?: { amount: number; categoryName: string } | null;
  totalTxCount?: number;
  zeroExpenseStreak?: number;
}

export const SPONTANEOUS_WEIGHTS: ReadonlyArray<{
  bucket: "everyday" | "greeting" | "humor" | "piggy_bank" | "finance" | "achievement" | "easter_egg";
  weight: number;
}> = [
  { bucket: "everyday", weight: 35 },
  { bucket: "greeting", weight: 20 },
  { bucket: "humor", weight: 15 },
  { bucket: "piggy_bank", weight: 12 },
  { bucket: "finance", weight: 10 },
  { bucket: "achievement", weight: 6 },
  { bucket: "easter_egg", weight: 2 },
];

export const CAPA_QUOTE_BANK: readonly CapaQuoteEntry[] = [
  // =========================================================================
  // 1. CHÀO HỎI THEO THỜI GIAN (25 câu: 5 câu Antigravity + 20 câu Codex)
  // =========================================================================
  // Buổi sáng (5h - 10h)
  { id: "greet_morning_ag_01", category: "greeting", trigger: "time_greeting", timeSlot: "morning", expression: "chill", text: "Chào buổi sáng! Làm ly cà phê rồi xem ví hôm nay thế nào nha!" },
  { id: "greet_morning_cx_01", category: "greeting", trigger: "time_greeting", timeSlot: "morning", expression: "chill", text: "Chào buổi sáng! Capa dậy rồi, còn bạn thì sao?" },
  { id: "greet_morning_cx_02", category: "greeting", trigger: "time_greeting", timeSlot: "morning", expression: "rich", text: "Hôm nay mình cùng giàu lên một chút nha!" },
  { id: "greet_morning_cx_03", category: "greeting", trigger: "time_greeting", timeSlot: "morning", expression: "love", text: "Ăn sáng chưa đó? Đừng tiết kiệm cả bữa sáng nha." },
  { id: "greet_morning_cx_04", category: "humor", trigger: "time_greeting", timeSlot: "morning", expression: "laugh", text: "Capa vừa mơ thấy mình có 100 tỷ… rồi tỉnh." },
  { id: "greet_morning_cx_05", category: "humor", trigger: "time_greeting", timeSlot: "morning", expression: "wink", text: "Một ngày mới, một cơ hội mới để không đặt trà sữa." },
  { id: "greet_morning_cx_06", category: "humor", trigger: "time_greeting", timeSlot: "morning", expression: "cool", text: "Dậy thôi, tiền không tự chạy vào ví đâu… Capa thử rồi." },

  // Buổi trưa (11h - 13h)
  { id: "greet_noon_ag_01", category: "greeting", trigger: "time_greeting", timeSlot: "noon", expression: "chill", text: "Trưa rồi ăn gì ngon chưa bạn? Ăn xong nhớ ghi nhẹ kẻo quên nha!" },
  { id: "greet_noon_cx_01", category: "greeting", trigger: "time_greeting", timeSlot: "noon", expression: "chill", text: "Trưa rồi, nghỉ tay ăn cơm đi bạn ơi." },
  { id: "greet_noon_cx_02", category: "humor", trigger: "time_greeting", timeSlot: "noon", expression: "shy", text: "Capa đang phân vân giữa ngủ và ngủ thêm." },
  { id: "greet_noon_cx_03", category: "humor", trigger: "time_greeting", timeSlot: "noon", expression: "wink", text: "Nắng thế này mà có ly trà đào thì… à thôi." },
  { id: "greet_noon_cx_04", category: "greeting", trigger: "time_greeting", timeSlot: "noon", expression: "chill", text: "Bạn ăn gì trưa nay vậy? Capa tò mò thôi." },

  // Buổi chiều (14h - 17h)
  { id: "greet_afternoon_ag_01", category: "greeting", trigger: "time_greeting", timeSlot: "afternoon", expression: "chill", text: "Chiều nắng dịu ghê, ngồi hít thở chút rồi đi tiếp thôi!" },

  // Buổi tối (18h - 21h)
  { id: "greet_evening_ag_01", category: "greeting", trigger: "time_greeting", timeSlot: "evening", expression: "love", text: "Tối rồi, gác lại hết mệt mỏi rồi tổng kết nhẹ ngày hôm nay nha." },
  { id: "greet_evening_cx_01", category: "greeting", trigger: "time_greeting", timeSlot: "evening", expression: "love", text: "Hôm nay bạn đã vất vả rồi, nghỉ ngơi thôi." },
  { id: "greet_evening_cx_02", category: "greeting", trigger: "time_greeting", timeSlot: "evening", expression: "chill", text: "Trước khi ngủ, mình xem lại hôm nay tiêu gì nha?" },
  { id: "greet_evening_cx_03", category: "greeting", trigger: "time_greeting", timeSlot: "evening", expression: "idle", text: "Mai tính tiếp, giờ mình ngắm sao đi." },
  { id: "greet_evening_cx_04", category: "greeting", trigger: "time_greeting", timeSlot: "evening", expression: "love", text: "Capa giữ đảo cho, bạn cứ ngủ ngon nha." },
  { id: "greet_evening_cx_05", category: "greeting", trigger: "time_greeting", timeSlot: "evening", expression: "love", text: "Một ngày nữa trôi qua, cảm ơn bạn đã ghé thăm mình." },

  // Đêm khuya (22h - 4h)
  { id: "greet_night_ag_01", category: "greeting", trigger: "time_greeting", timeSlot: "late_night", expression: "shy", text: "Khuya rồi cú đêm ơi, cho ví tiền đi ngủ cùng Capa đi!" },
  { id: "greet_night_cx_01", category: "greeting", trigger: "time_greeting", timeSlot: "late_night", expression: "surprised", text: "Ủa… giờ này bạn còn thức hả?" },
  { id: "greet_night_cx_02", category: "humor", trigger: "time_greeting", timeSlot: "late_night", expression: "shy", text: "Capa xin phép ngủ trước… khò khò." },
  { id: "greet_night_cx_03", category: "greeting", trigger: "time_greeting", timeSlot: "late_night", expression: "wink", text: "Đừng mua hàng lúc nửa đêm nha, sáng mai dễ hối hận lắm." },
  { id: "greet_night_cx_04", category: "greeting", trigger: "time_greeting", timeSlot: "late_night", expression: "idle", text: "Ví tiền cũng cần được nghỉ ngơi đó." },
  { id: "greet_night_cx_05", category: "humor", trigger: "time_greeting", timeSlot: "late_night", expression: "laugh", text: "Bạn không ngủ thì ai kiếm tiền nuôi Capa?" },

  // Cuối tuần theo lịch riêng của user (weekStartDay)
  { id: "special_end_of_week_ag_01", category: "greeting", trigger: "end_of_week", expression: "love", text: "Một tuần trôi nhanh ghê, nhớ tự thưởng cho mình một giấc ngủ ngon nha." },

  // =========================================================================
  // 2. ĐỜI THƯỜNG, NÓI VU VƠ & HÀI HƯỚC NHẸ (23 câu: 3 câu Antigravity + 20 câu Codex)
  // =========================================================================
  { id: "life_ag_01", category: "everyday", trigger: "spontaneous", expression: "love", text: "Hôm nay bạn uống đủ nước chưa đó?" },
  { id: "life_ag_02", category: "everyday", trigger: "spontaneous", expression: "chill", text: "Hôm nay có chuyện gì vui không, kể Capa nghe với nào!" },
  { id: "life_ag_03", category: "everyday", trigger: "spontaneous", expression: "love", text: "Nghỉ mắt một chút đi bạn ơi, nhìn màn hình lâu mỏi mắt lắm đó." },
  { id: "life_cx_01", category: "everyday", trigger: "spontaneous", expression: "idle", text: "Bạn nghĩ cá có bao giờ thấy khát không?" },
  { id: "life_cx_02", category: "humor", trigger: "spontaneous", expression: "chill", text: "Capa ngâm nước lâu vậy mà vẫn chưa thành cá." },
  { id: "life_cx_03", category: "everyday", trigger: "spontaneous", expression: "chill", text: "Hôm nay trời đẹp ghê, nằm đây cả ngày cũng được." },
  { id: "life_cx_04", category: "everyday", trigger: "spontaneous", expression: "idle", text: "Cây dừa trên đầu mình hình như cao thêm một chút rồi." },
  { id: "life_cx_05", category: "everyday", trigger: "spontaneous", expression: "idle", text: "Bạn có thấy cái thuyền kia không? Nó đi đâu nhỉ?" },
  { id: "life_cx_06", category: "everyday", trigger: "spontaneous", expression: "shy", text: "Nếu mình nhắm mắt thì bạn có còn ở đây không?" },
  { id: "life_cx_07", category: "humor", trigger: "spontaneous", expression: "cool", text: "Capa đang bận… không làm gì cả." },
  { id: "life_cx_08", category: "everyday", trigger: "spontaneous", expression: "chill", text: "Ước gì ngày nào cũng là chủ nhật." },
  { id: "life_cx_09", category: "everyday", trigger: "spontaneous", expression: "idle", text: "Có khi nào mình là hòn đảo, còn hòn đảo là mình?" },
  { id: "life_cx_10", category: "humor", trigger: "spontaneous", expression: "surprised", text: "Capa vừa nghĩ ra một điều rất hay… mà quên rồi." },
  { id: "life_cx_11", category: "humor", trigger: "spontaneous", expression: "idle", text: "Bạn biết không, mình chưa từng nhìn thấy lưng mình." },
  { id: "life_cx_12", category: "everyday", trigger: "spontaneous", expression: "surprised", text: "Hình như có con cá vừa nhìn mình." },
  { id: "life_cx_13", category: "humor", trigger: "spontaneous", expression: "cool", text: "Người ta có nhà trên đất, mình có nhà trên đầu." },
  { id: "life_cx_14", category: "everyday", trigger: "spontaneous", expression: "shy", text: "Mình đang tập thiền. Đừng làm mình cười." },
  { id: "life_cx_15", category: "everyday", trigger: "spontaneous", expression: "love", text: "Bạn thích biển hay thích Capa hơn?" },
  { id: "life_cx_16", category: "humor", trigger: "spontaneous", expression: "laugh", text: "Capa không béo, Capa có diện tích đảo lớn." },
  { id: "life_cx_17", category: "everyday", trigger: "spontaneous", expression: "chill", text: "Cứ từ từ thôi, biển có chạy đi đâu đâu." },
  { id: "life_cx_18", category: "humor", trigger: "spontaneous", expression: "shy", text: "Nãy giờ mình ngồi im mà vẫn thấy mệt." },
  { id: "life_cx_19", category: "humor", trigger: "spontaneous", expression: "wink", text: "Nếu cuộc đời cho bạn quả chanh, nhớ ghi vào mục ăn uống." },
  { id: "life_cx_20", category: "humor", trigger: "spontaneous", expression: "laugh", text: "Capa đang chờ một điều kỳ diệu. Ví dụ như đồ ăn." },

  // =========================================================================
  // 3. TƯƠNG TÁC TRỰC TIẾP VỚI CAPA (18 câu: 3 câu Antigravity + 15 câu Codex)
  // =========================================================================
  { id: "act_click_1", category: "interaction", trigger: "click_1", expression: "chill", text: "Hửm? Bạn gọi mình hả?" },
  { id: "act_click_2", category: "interaction", trigger: "click_2", expression: "laugh", text: "Có chuyện gì kể Capa nghe nè!" },
  { id: "act_click_fast_01", category: "interaction", trigger: "click_fast", expression: "surprised", text: "Ê ê ê, đảo sắp chìm rồi!" },
  { id: "act_click_fast_02", category: "interaction", trigger: "click_fast", expression: "shy", text: "Capa có làm gì bạn đâu mà…" },
  { id: "act_click_spam_6", category: "interaction", trigger: "click_spam_6", expression: "dizzy", text: "Chạm mình hoài là mình đòi lì xì 5k bỏ heo đó nha!" },
  { id: "act_click_nose", category: "interaction", trigger: "click_nose", expression: "surprised", text: "Hắt xì!!!" },
  { id: "act_click_ear", category: "interaction", trigger: "click_ear", expression: "laugh", text: "Nhột quá điiii!" },
  { id: "act_click_palm", category: "interaction", trigger: "click_palm", expression: "surprised", text: "Cẩn thận, dừa rơi trúng đầu mình đó!" },
  { id: "act_click_house", category: "interaction", trigger: "click_house", expression: "love", text: "Nhà mình hơi nhỏ, nhưng đủ chỗ cho hai đứa." },
  { id: "act_click_coin", category: "interaction", trigger: "click_coin", expression: "rich", text: "Đồng này của mình mà!" },
  { id: "act_cursor_circle", category: "interaction", trigger: "cursor_circle", expression: "dizzy", text: "Bạn đang vẽ bùa gì vậy?" },
  { id: "act_drag_start", category: "interaction", trigger: "drag_start", expression: "dizzy", text: "Ê ê thả mình xuống, chóng mặt quá!" },
  { id: "act_drag_drop", category: "interaction", trigger: "drag_drop", expression: "chill", text: "Góc mới này thoáng mát phết!" },
  { id: "act_afk_idle", category: "interaction", trigger: "afk_idle", expression: "idle", text: "Alo… còn ai ở đây không?" },
  { id: "act_afk_return", category: "interaction", trigger: "afk_return", expression: "laugh", text: "A, bạn về rồi!" },
  { id: "act_theme_dark", category: "interaction", trigger: "theme_dark", expression: "chill", text: "Đến giờ ngắm sao rồi." },
  { id: "act_theme_light", category: "interaction", trigger: "theme_light", expression: "cool", text: "Chói quá, cho mình xin cái kính!" },
  { id: "act_sound_mute", category: "interaction", trigger: "sound_mute", expression: "shy", text: "Được rồi, Capa sẽ nói nhỏ thôi…" },

  // =========================================================================
  // 4. SỐ DƯ THỰC TẾ (13 câu Codex)
  // =========================================================================
  { id: "bal_norm_01", category: "balance", trigger: "balance_normal", expression: "rich", requiresVisibleBalance: true, requiredVars: ["remaining"], text: "Ví mình đang có {remaining} đó nha!" },
  { id: "bal_norm_02", category: "balance", trigger: "balance_normal", expression: "chill", requiresVisibleBalance: true, requiredVars: ["remaining"], text: "{remaining} đang nằm ngoan trong ví." },
  { id: "bal_norm_03", category: "balance", trigger: "balance_normal", expression: "cool", requiresVisibleBalance: true, requiredVars: ["remaining"], text: "Capa vừa đếm xong, đủ {remaining}, không thiếu đồng nào!" },
  { id: "bal_norm_04", category: "balance", trigger: "balance_normal", expression: "chill", requiresVisibleBalance: true, requiredVars: ["remaining"], text: "Hôm nay mình bắt đầu với {remaining}." },
  { id: "bal_norm_05", category: "balance", trigger: "balance_normal", expression: "laugh", requiresVisibleBalance: true, requiredVars: ["remaining"], text: "Bạn có {remaining}, còn Capa có một cây dừa." },
  { id: "bal_low_01", category: "balance", trigger: "balance_low", expression: "shy", text: "Ví mình hơi nhẹ rồi, cùng xem lại kế hoạch nhé." },
  { id: "bal_low_02", category: "balance", trigger: "balance_low", expression: "shy", requiresVisibleBalance: true, requiredVars: ["remaining"], text: "Còn {remaining} thôi, mình ưu tiên những thứ cần thiết nha." },
  { id: "bal_low_03", category: "balance", trigger: "balance_low", expression: "love", text: "Không sao, tụi mình cùng tính cách xoay xở." },
  { id: "bal_low_04", category: "balance", trigger: "balance_low", expression: "chill", text: "Tiền ít thì mình đi chậm lại một chút." },
  { id: "bal_up_01", category: "balance", trigger: "balance_up", expression: "laugh", text: "Ơ kìa, ví mình vừa mập lên!" },
  { id: "bal_up_02", category: "balance", trigger: "balance_up", expression: "rich", requiresVisibleBalance: true, requiredVars: ["amount"], text: "Hôm nay có thêm {amount}, vui ghê!" },
  { id: "bal_up_03", category: "balance", trigger: "balance_up", expression: "rich", text: "Capa nghe thấy tiếng tiền về!" },
  { id: "bal_up_04", category: "balance", trigger: "balance_up", expression: "love", text: "Ví tăng rồi, tâm trạng Capa cũng tăng theo." },

  // =========================================================================
  // 5. KHI GHI NHẬN THU NHẬP & NGÀY LƯƠNG VỀ (12 câu Codex)
  // =========================================================================
  { id: "inc_01", category: "income", trigger: "income_added", expression: "rich", requiresVisibleBalance: true, requiredVars: ["amount"], text: "Ting ting! +{amount}!" },
  { id: "inc_02", category: "income", trigger: "income_added", expression: "laugh", text: "Tiền về rồi, Capa xin phép nhảy một cái!" },
  { id: "inc_03", category: "income", trigger: "income_added", expression: "love", text: "Thành quả của bạn đó, giỏi quá!" },
  { id: "inc_04", category: "income", trigger: "income_added", expression: "rich", text: "Hôm nay đảo mình có thêm tài nguyên rồi." },
  { id: "inc_05", category: "income", trigger: "income_added", expression: "wink", text: "Cho heo đất ăn một chút không bạn?" },
  { id: "inc_06", category: "income", trigger: "income_added", expression: "rich", text: "Capa vừa thấy một cơn mưa tiền!" },
  { id: "inc_07", category: "income", trigger: "income_added", expression: "chill", text: "Mình chia một phần vào quỹ tiết kiệm nha?" },
  { id: "inc_08", category: "income", trigger: "income_added", expression: "laugh", text: "Bạn kiếm tiền, Capa phụ trách vui." },
  { id: "inc_payday_01", category: "income", trigger: "payday", expression: "laugh", text: "LƯƠNG VỀỀỀỀ!" },
  { id: "inc_payday_02", category: "income", trigger: "payday", expression: "rich", text: "Ngày mà chiếc ví mong chờ nhất tháng." },
  { id: "inc_payday_03", category: "income", trigger: "payday", expression: "cool", text: "Khoan mua gì đã, mình chia ngân sách trước nha." },
  { id: "inc_payday_04", category: "income", trigger: "payday", expression: "wink", text: "Lương vừa về, các hóa đơn cũng đang nhìn chúng ta." },

  // =========================================================================
  // 6. KHI GHI NHẬN CHI TIÊU & THỐNG KÊ (17 câu Codex)
  // =========================================================================
  { id: "exp_cat_food", category: "expense", trigger: "expense_added", expenseKeyword: "ăn uống", expression: "chill", text: "Bụng no thì mới có sức kiếm tiền!" },
  { id: "exp_cat_coffee", category: "expense", trigger: "expense_added", expenseKeyword: "cà phê", expression: "cool", text: "Một ly cà phê, một chút động lực." },
  { id: "exp_cat_milktea", category: "expense", trigger: "expense_added", expenseKeyword: "trà sữa", expression: "wink", text: "Trân châu có ngon không? Hỏi giùm Capa." },
  { id: "exp_cat_shopping", category: "expense", trigger: "expense_added", expenseKeyword: "mua sắm", expression: "chill", text: "Cho Capa xem bạn vừa mua gì với!" },
  { id: "exp_cat_transport", category: "expense", trigger: "expense_added", expenseKeyword: "đi lại", expression: "love", text: "Đi đường cẩn thận nha." },
  { id: "exp_cat_study", category: "expense", trigger: "expense_added", expenseKeyword: "học tập", expression: "love", text: "Đầu tư cho bản thân, Capa thích khoản này." },
  { id: "exp_cat_health", category: "expense", trigger: "expense_added", expenseKeyword: "sức khỏe", expression: "love", text: "Chăm sóc mình thật tốt nhé." },
  { id: "exp_cat_fun", category: "expense", trigger: "expense_added", expenseKeyword: "giải trí", expression: "laugh", text: "Kiếm tiền cũng để tận hưởng mà!" },
  { id: "exp_cat_rent", category: "expense", trigger: "expense_added", expenseKeyword: "tiền nhà", expression: "laugh", text: "Capa may ghê, nhà mọc sẵn trên đầu." },
  { id: "exp_cat_utility", category: "expense", trigger: "expense_added", expenseKeyword: "điện nước", expression: "laugh", text: "Mình ngâm nước cả ngày mà chưa nhận hóa đơn." },
  { id: "exp_cat_gift", category: "expense", trigger: "expense_added", expenseKeyword: "quà tặng", expression: "love", text: "Ai đó sắp được vui rồi nè." },
  { id: "exp_cat_travel", category: "expense", trigger: "expense_added", expenseKeyword: "du lịch", expression: "chill", text: "Nhớ mua quà cho cư dân trên đảo nha!" },
  { id: "exp_stat_01", category: "expense", trigger: "expense_stats", expression: "chill", requiresVisibleBalance: true, requiredVars: ["todayExpense"], text: "Hôm nay bạn đã chi {todayExpense} rồi đó." },
  { id: "exp_stat_02", category: "expense", trigger: "expense_stats", expression: "wink", requiredVars: ["coffeeCount"], text: "Ly cà phê thứ {coffeeCount} trong tuần rồi nè." },
  { id: "exp_stat_03", category: "expense", trigger: "expense_stats", expression: "chill", requiresVisibleBalance: true, requiredVars: ["foodMonthly"], text: "Tháng này mình đã dành {foodMonthly} cho ăn uống." },
  { id: "exp_stat_04", category: "expense", trigger: "expense_stats", expression: "rich", requiresVisibleBalance: true, requiredVars: ["diffYesterday"], text: "Hôm nay bạn chi ít hơn hôm qua {diffYesterday}." },
  { id: "exp_stat_05", category: "expense", trigger: "expense_stats", expression: "surprised", requiresVisibleBalance: true, requiredVars: ["largestAmount", "largestCategory"], text: "Khoản lớn nhất hôm nay là {largestAmount} cho {largestCategory}." },

  // =========================================================================
  // 7. HEO ĐẤT & MỤC TIÊU TIẾT KIỆM (34 câu: 7 câu Antigravity + 27 câu Codex)
  // =========================================================================
  { id: "piggy_empty_ag_01", category: "piggy_bank", trigger: "piggy_empty", expression: "chill", text: "Đảo mình có góc Heo đất đó, tạo thử 1 mục tiêu đi chơi hay món đồ thích xem!" },
  { id: "piggy_total_ag_01", category: "piggy_bank", trigger: "piggy_total", expression: "love", requiresVisibleBalance: true, requiredVars: ["totalSaved"], text: "Heo đất nhà mình đã mập lên tới {totalSaved} rồi đó, nhìn mà ấm lòng giùm luôn!" },
  { id: "piggy_total_ag_02", category: "piggy_bank", trigger: "piggy_total", expression: "rich", requiresVisibleBalance: true, requiredVars: ["totalSaved"], text: "Tích tiểu thành đại! Đã gom được {totalSaved} trong heo đất rồi nè." },

  // Tạo mới heo đất
  { id: "piggy_new_01", category: "piggy_bank", trigger: "piggy_created", expression: "laugh", text: "A! Đảo mình có cư dân mới!" },
  { id: "piggy_new_02", category: "piggy_bank", trigger: "piggy_created", expression: "love", text: "Chào mừng bé heo đến với đảo Capa!" },
  { id: "piggy_new_03", category: "piggy_bank", trigger: "piggy_created", expression: "chill", text: "Mình cùng nuôi bé heo này lớn nha." },
  { id: "piggy_new_04", category: "piggy_bank", trigger: "piggy_created", expression: "wink", text: "Heo có tên rồi, giờ chỉ thiếu đồ ăn thôi." },

  // Bỏ tiền vào heo đất
  { id: "piggy_dep_ag_01", category: "piggy_bank", trigger: "piggy_deposit", expression: "rich", text: "Ting ting! Heo đất vừa mập thêm một chút rồi nè!" },
  { id: "piggy_dep_01", category: "piggy_bank", trigger: "piggy_deposit", expression: "rich", requiresVisibleBalance: true, requiredVars: ["amount"], text: "Ụt ịt! Bé heo vừa ăn {amount}!" },
  { id: "piggy_dep_02", category: "piggy_bank", trigger: "piggy_deposit", expression: "chill", text: "Capa vừa cho heo ăn giúp bạn rồi nha." },
  { id: "piggy_dep_03", category: "piggy_bank", trigger: "piggy_deposit", expression: "laugh", text: "Bé heo hôm nay trông tròn hơn một chút." },
  { id: "piggy_dep_04", category: "piggy_bank", trigger: "piggy_deposit", expression: "rich", text: "Thêm một đồng, gần hơn một bước." },
  { id: "piggy_dep_05", category: "piggy_bank", trigger: "piggy_deposit", expression: "laugh", text: "Heo ăn tiền, Capa ăn dừa. Hợp lý ghê!" },
  { id: "piggy_dep_06", category: "piggy_bank", trigger: "piggy_deposit", expression: "love", text: "Bé heo nhắn mình cảm ơn bạn đó." },

  // Theo tiến độ mục tiêu (0% -> 100%)
  { id: "piggy_prog_0", category: "piggy_bank", trigger: "piggy_progress", progressRange: [0, 0], expression: "chill", requiredVars: ["goalName"], text: "{goalName} đang chờ chúng mình đó!" },
  { id: "piggy_prog_10", category: "piggy_bank", trigger: "piggy_progress", progressRange: [1, 24], expression: "rich", text: "Khởi đầu đẹp ghê, bé heo bắt đầu có những đồng đầu tiên rồi!" },
  { id: "piggy_prog_25", category: "piggy_bank", trigger: "piggy_progress", progressRange: [25, 49], expression: "chill", text: "Bé heo đã đi được một phần tư hành trình." },
  { id: "piggy_prog_ag_mid", category: "piggy_bank", trigger: "piggy_progress", progressRange: [1, 79], expression: "chill", requiredVars: ["goalName", "progressPercent"], text: "Mục tiêu '{goalName}' đã đi được {progressPercent}% rồi, cứ bỏ heo đều tay nha!" },
  { id: "piggy_prog_50", category: "piggy_bank", trigger: "piggy_progress", progressRange: [50, 74], expression: "laugh", requiredVars: ["goalName"], text: "Nửa đường tới '{goalName}' rồi! Cố lên nha!" },
  { id: "piggy_prog_75", category: "piggy_bank", trigger: "piggy_progress", progressRange: [75, 79], expression: "rich", requiresVisibleBalance: true, requiredVars: ["remainingToTarget"], text: "Còn {remainingToTarget} nữa là chạm mục tiêu!" },
  { id: "piggy_prog_ag_near", category: "piggy_bank", trigger: "piggy_progress", progressRange: [80, 99], expression: "rich", requiresVisibleBalance: true, requiredVars: ["remainingToTarget", "goalName"], text: "Còn thiếu đúng {remainingToTarget} nữa là chạm đích '{goalName}' rồi, cố lên bạn ơi!" },
  { id: "piggy_prog_90", category: "piggy_bank", trigger: "piggy_progress", progressRange: [90, 98], expression: "laugh", text: "Capa chuẩn bị vali được chưa?" },
  { id: "piggy_prog_99", category: "piggy_bank", trigger: "piggy_progress", progressRange: [99, 99], expression: "surprised", text: "Một xíu nữa thôiiii!" },
  { id: "piggy_prog_100_cx", category: "piggy_bank", trigger: "piggy_progress", progressRange: [100, 999], expression: "laugh", requiredVars: ["goalName"], text: "{goalName} ƠI, CHÚNG MÌNH TỚI ĐÂY!" },
  { id: "piggy_prog_100_ag", category: "piggy_bank", trigger: "piggy_progress", progressRange: [100, 999], expression: "love", requiredVars: ["goalName"], text: "Chúc mừng! Heo đất '{goalName}' đầy ắp rồi, chuẩn bị đi tận hưởng thôi!" },

  // Lâu chưa bỏ tiền vào heo
  { id: "piggy_idle_01", category: "piggy_bank", trigger: "piggy_inactive", expression: "shy", text: "Bé heo hỏi thăm bạn đó." },
  { id: "piggy_idle_02", category: "piggy_bank", trigger: "piggy_inactive", expression: "shy", requiredVars: ["inactiveDays"], text: "{inactiveDays} ngày rồi heo chưa được ăn, bạn còn nhớ bé không?" },
  { id: "piggy_idle_03", category: "piggy_bank", trigger: "piggy_inactive", expression: "chill", text: "Hôm nay mình cho heo ăn một chút được không?" },
  { id: "piggy_idle_04", category: "piggy_bank", trigger: "piggy_inactive", expression: "love", text: "Không cần nhiều đâu, từng chút một cũng được." },
  { id: "piggy_idle_05", category: "piggy_bank", trigger: "piggy_inactive", expression: "laugh", text: "Capa vừa nghe tiếng bụng heo kêu… hình như vậy." },

  // Rút tiền khỏi heo
  { id: "piggy_out_01", category: "piggy_bank", trigger: "piggy_withdraw", expression: "love", text: "Bé heo đã hoàn thành một phần nhiệm vụ rồi." },
  { id: "piggy_out_02", category: "piggy_bank", trigger: "piggy_withdraw", expression: "chill", text: "Cần dùng thì mình lấy ra thôi, không sao cả." },
  { id: "piggy_out_03", category: "piggy_bank", trigger: "piggy_withdraw", expression: "love", text: "Tiết kiệm cũng là để lúc cần có tiền dùng mà." },
  { id: "piggy_out_04", category: "piggy_bank", trigger: "piggy_withdraw", expression: "chill", text: "Khi nào sẵn sàng, mình lại nuôi heo tiếp nhé." },

  // =========================================================================
  // 8. NGÂN SÁCH & NHỊP CHI TIÊU (17 câu: 8 câu Antigravity + 9 câu Codex)
  // =========================================================================
  // Còn nhiều ngân sách (0-25%)
  { id: "bud_plenty_ag_01", category: "budget", trigger: "budget_plenty", expression: "rich", requiresVisibleBalance: true, requiredVars: ["remaining"], text: "Tuần này vẫn còn tới {remaining} lận, giữ nhịp đẹp này là cuối tuần rủng rỉnh luôn!" },
  { id: "bud_plenty_ag_02", category: "budget", trigger: "budget_plenty", expression: "cool", requiredVars: ["spentPercent"], text: "Mới tiêu có {spentPercent}% nguồn tuần thôi, phong độ giữ tiền đỉnh quá nha!" },
  { id: "bud_plenty_cx_01", category: "budget", trigger: "budget_plenty", expression: "chill", text: "Tuần này mình vẫn đang đi đúng kế hoạch." },
  { id: "bud_plenty_cx_02", category: "budget", trigger: "budget_plenty", expression: "chill", requiresVisibleBalance: true, requiredVars: ["remaining", "daysLeft"], text: "Bạn còn {remaining} ngân sách cho {daysLeft} ngày nữa." },
  { id: "bud_plenty_cx_03", category: "budget", trigger: "budget_plenty", expression: "love", text: "Capa thích cách bạn quản lý tiền đó!" },

  // Ổn định (26-75%)
  { id: "bud_steady_ag_01", category: "budget", trigger: "budget_steady", expression: "chill", requiresVisibleBalance: true, requiredVars: ["dailyAllowance"], text: "Chia đều ra vẫn còn khoảng {dailyAllowance}/ngày, đi nhịp này rất vừa vặn nha." },
  { id: "bud_steady_ag_02", category: "budget", trigger: "budget_steady", expression: "chill", requiresVisibleBalance: true, requiredVars: ["totalExpense"], text: "Tuần này đã chi {totalExpense}, mọi thứ vẫn đang nằm gọn trong tầm kiểm soát!" },

  // Sắp hết ngân sách (76-95%)
  { id: "bud_warn_ag_01", category: "budget", trigger: "budget_warning", expression: "wink", requiresVisibleBalance: true, requiredVars: ["remaining"], text: "Ví tuần còn {remaining} thôi á, hít sâu 3 giây trước khi bấm 'Chốt đơn' nha!" },
  { id: "bud_warn_ag_02", category: "budget", trigger: "budget_warning", expression: "shy", requiredVars: ["spentPercent"], text: "Đã chạm {spentPercent}% rồi, hôm nay ăn cơm nhà cho ấm bụng ấm ví nè!" },
  { id: "bud_warn_cx_01", category: "budget", trigger: "budget_warning", expression: "shy", requiredVars: ["spentPercent"], text: "Mình đã dùng {spentPercent}% ngân sách rồi nha." },
  { id: "bud_warn_cx_02", category: "budget", trigger: "budget_warning", expression: "shy", requiresVisibleBalance: true, requiredVars: ["daysLeft", "remaining"], text: "Còn {daysLeft} ngày và {remaining}, mình cùng cân đối nhé." },
  { id: "bud_warn_cx_03", category: "budget", trigger: "budget_warning", expression: "wink", text: "Chiếc ví vừa nhờ Capa nhắc bạn một câu." },

  // Gần cạn / Vượt ngân sách (> 95%)
  { id: "bud_over_ag_01", category: "budget", trigger: "budget_over", expression: "cool", requiresVisibleBalance: true, requiredVars: ["remaining"], text: "Còn {remaining} cho mấy ngày cuối tuần, bật chế độ sinh tồn cùng Capa nào!" },
  { id: "bud_over_ag_02", category: "budget", trigger: "budget_over", expression: "love", text: "Tuần này hơi căng một xíu không sao đâu, sang tuần mới tụi mình gỡ lại!" },
  { id: "bud_over_cx_01", category: "budget", trigger: "budget_over", expression: "shy", requiresVisibleBalance: true, requiredVars: ["overAmount"], text: "Mình vượt kế hoạch {overAmount} rồi, cùng xem lại nhé." },
  { id: "bud_over_cx_02", category: "budget", trigger: "budget_over", expression: "love", text: "Không cần tự trách mình đâu, điều chỉnh một chút là được." },
  { id: "bud_over_cx_03", category: "budget", trigger: "budget_over", expression: "love", text: "Một giai đoạn chưa như ý không có nghĩa là bạn thất bại." },

  // =========================================================================
  // 9. THÀNH TÍCH & THÓI QUEN (9 câu: 2 câu Antigravity + 7 câu Codex)
  // =========================================================================
  { id: "ach_ag_today_zero", category: "achievement", trigger: "achievement", expression: "wink", text: "Hôm nay chưa thấy ghi khoản nào nè — ngày chi 0đ huyền thoại hay bạn quên ghi đó?" },
  { id: "ach_ag_streak", category: "achievement", trigger: "achievement", expression: "love", requiredVars: ["streak"], text: "Giữ được chuỗi {streak} ngày ghi sổ liên tiếp rồi, Capa tặng bạn 10 điểm chăm chỉ!" },
  { id: "ach_cx_01", category: "achievement", trigger: "achievement", expression: "love", requiredVars: ["streak"], text: "Bạn đã ghi chép {streak} ngày liên tiếp! Capa tự hào ghê." },
  { id: "ach_cx_02", category: "achievement", trigger: "achievement", expression: "love", text: "30 ngày rồi, mình đã thành bạn thân chưa?" },
  { id: "ach_cx_03", category: "achievement", trigger: "achievement", expression: "laugh", requiredVars: ["txCount"], text: "Giao dịch thứ {txCount}! Capa đếm tới mỏi chân luôn." },
  { id: "ach_cx_04", category: "achievement", trigger: "achievement", expression: "rich", text: "Tháng đầu tiên có tiền dư rồi nè!" },
  { id: "ach_cx_05", category: "achievement", trigger: "achievement", expression: "rich", text: "Bạn vừa phá kỷ lục tiết kiệm của chính mình!" },
  { id: "ach_cx_06", category: "achievement", trigger: "achievement", expression: "cool", requiredVars: ["zeroExpenseDays"], text: "Hôm nay là ngày thứ {zeroExpenseDays} liên tiếp bạn chưa ghi nhận khoản chi nào." },
  { id: "ach_cx_07", category: "achievement", trigger: "achievement", expression: "love", text: "Một năm trên đảo rồi. Cảm ơn bạn vẫn ở đây." },

  // =========================================================================
  // 10. QUOTE HIẾM — EASTER EGG (10 câu Codex, xác suất ~2%)
  // =========================================================================
  { id: "egg_01", category: "easter_egg", trigger: "spontaneous", expression: "wink", text: "Thật ra mình biết nói từ lâu rồi. Đừng kể cho ai nha." },
  { id: "egg_02", category: "easter_egg", trigger: "spontaneous", expression: "idle", text: "Bạn có chắc mình là capybara không?" },
  { id: "egg_03", category: "easter_egg", trigger: "spontaneous", expression: "rich", text: "Nếu bạn đang đọc được câu này, bạn khá may mắn đó." },
  { id: "egg_04", category: "easter_egg", trigger: "spontaneous", expression: "chill", text: "Có một kho báu dưới đảo… nhưng mình không biết lặn." },
  { id: "egg_05", category: "easter_egg", trigger: "spontaneous", expression: "cool", text: "Capa từng có sáu múi. Từng thôi." },
  { id: "egg_06", category: "easter_egg", trigger: "spontaneous", expression: "shy", text: "Bạn là người duy nhất biết mình sống ở đây." },
  { id: "egg_07", category: "easter_egg", trigger: "spontaneous", expression: "laugh", text: "Mình định tặng bạn 1 tỷ, nhưng lập trình viên không cho." },
  { id: "egg_08", category: "easter_egg", trigger: "spontaneous", expression: "dizzy", text: "Lỗi 404: Không tìm thấy động lực đi làm." },
  { id: "egg_09", category: "easter_egg", trigger: "spontaneous", expression: "cool", text: "Capa đang giả vờ là một con capybara bình thường." },
  { id: "egg_10", category: "easter_egg", trigger: "spontaneous", expression: "surprised", text: "Suỵt… hình như có ai đó đang sửa code của mình." },
];

export function resolveTimeSlot(hour: number): CapaTimeSlot {
  if (hour >= 5 && hour <= 10) return "morning";
  if (hour >= 11 && hour <= 13) return "noon";
  if (hour >= 14 && hour <= 17) return "afternoon";
  if (hour >= 18 && hour <= 21) return "evening";
  return "late_night";
}

export function buildVarsFromContext(ctx: CapaQuoteContext): CapaQuoteVars {
  const vars: CapaQuoteVars = {};
  if (typeof ctx.remainingBalance === "number" && Number.isFinite(ctx.remainingBalance)) {
    vars.remaining = formatVnd(Math.max(0, Math.round(ctx.remainingBalance)));
  }
  if (typeof ctx.totalExpense === "number" && Number.isFinite(ctx.totalExpense)) {
    vars.totalExpense = formatVnd(Math.max(0, Math.round(ctx.totalExpense)));
  }
  if (typeof ctx.spentPercent === "number" && Number.isFinite(ctx.spentPercent)) {
    vars.spentPercent = Math.max(0, Math.round(ctx.spentPercent));
  }
  if (typeof ctx.dailyAllowance === "number" && Number.isFinite(ctx.dailyAllowance)) {
    vars.dailyAllowance = formatVnd(Math.max(0, Math.round(ctx.dailyAllowance)));
  }
  if (typeof ctx.daysLeft === "number" && ctx.daysLeft > 0) {
    vars.daysLeft = Math.round(ctx.daysLeft);
  }
  if (typeof ctx.overBudgetAmount === "number" && ctx.overBudgetAmount > 0) {
    vars.overAmount = formatVnd(Math.round(ctx.overBudgetAmount));
  }
  if (typeof ctx.streakDays === "number" && ctx.streakDays >= 2) {
    vars.streak = Math.round(ctx.streakDays);
  }
  if (typeof ctx.totalSaved === "number" && ctx.totalSaved > 0) {
    vars.totalSaved = formatVnd(Math.round(ctx.totalSaved));
  }
  if (ctx.activeGoal) {
    vars.goalName = ctx.activeGoal.name;
    vars.progressPercent = Math.max(0, Math.round(ctx.activeGoal.progressPercent));
    if (ctx.activeGoal.remainingToTarget > 0) {
      vars.remainingToTarget = formatVnd(Math.round(ctx.activeGoal.remainingToTarget));
    }
    if (typeof ctx.activeGoal.inactiveDays === "number" && ctx.activeGoal.inactiveDays >= 3) {
      vars.inactiveDays = Math.round(ctx.activeGoal.inactiveDays);
    }
  }
  if (typeof ctx.lastAmount === "number" && ctx.lastAmount > 0) {
    vars.amount = formatVnd(Math.round(ctx.lastAmount));
  }
  if (typeof ctx.todayExpense === "number" && ctx.todayExpense > 0) {
    vars.todayExpense = formatVnd(Math.round(ctx.todayExpense));
  }
  if (typeof ctx.coffeeCountWeek === "number" && ctx.coffeeCountWeek >= 2) {
    vars.coffeeCount = Math.round(ctx.coffeeCountWeek);
  }
  if (typeof ctx.foodMonthly === "number" && ctx.foodMonthly > 0) {
    vars.foodMonthly = formatVnd(Math.round(ctx.foodMonthly));
  }
  if (typeof ctx.savedVsYesterday === "number" && ctx.savedVsYesterday > 0) {
    vars.diffYesterday = formatVnd(Math.round(ctx.savedVsYesterday));
  }
  if (ctx.largestToday && ctx.largestToday.amount > 0) {
    vars.largestAmount = formatVnd(Math.round(ctx.largestToday.amount));
    vars.largestCategory = ctx.largestToday.categoryName;
  }
  if (typeof ctx.totalTxCount === "number" && ctx.totalTxCount >= 50) {
    vars.txCount = Math.round(ctx.totalTxCount);
  }
  if (typeof ctx.zeroExpenseStreak === "number" && ctx.zeroExpenseStreak >= 2) {
    vars.zeroExpenseDays = Math.round(ctx.zeroExpenseStreak);
  }
  return vars;
}

export function isQuoteEligible(
  entry: CapaQuoteEntry,
  vars: CapaQuoteVars,
  ctx: CapaQuoteContext
): boolean {
  if (ctx.hideBalances && (entry.requiresVisibleBalance || entry.requiredVars || entry.progressRange)) return false;
  if (entry.requiredVars) {
    for (const key of entry.requiredVars) {
      const value = vars[key];
      if (typeof value === "string" ? !value.trim() : !Number.isFinite(value)) return false;
    }
  }
  if (entry.progressRange) {
    const p = ctx.activeGoal?.progressPercent;
    if (typeof p !== "number" || !Number.isFinite(p) || p < entry.progressRange[0] || p > entry.progressRange[1]) {
      return false;
    }
  }
  return true;
}

export function formatCapaQuote(text: string, vars: CapaQuoteVars): string {
  return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => {
    const val = vars[key as keyof CapaQuoteVars];
    return val !== undefined ? String(val) : "";
  });
}

export interface SelectedCapaQuote {
  id: string;
  category: CapaQuoteCategory;
  expression: CapaQuoteExpression;
  text: string;
}

type Pool = readonly CapaQuoteEntry[];
type Bucket = (typeof SPONTANEOUS_WEIGHTS)[number]["bucket"];

const byTrigger = new Map<CapaQuoteTrigger, CapaQuoteEntry[]>();
for (const quote of CAPA_QUOTE_BANK) {
  const pool = byTrigger.get(quote.trigger);
  if (pool) pool.push(quote);
  else byTrigger.set(quote.trigger, [quote]);
}

const empty: Pool = [];
function forTrigger(trigger: CapaQuoteTrigger): Pool {
  return byTrigger.get(trigger) ?? empty;
}

// Build the small, context-specific pools once in the companion chunk.
const everyday = forTrigger("spontaneous").filter(q => q.category === "everyday");
const eggs = forTrigger("spontaneous").filter(q => q.category === "easter_egg");
const jokes = forTrigger("spontaneous").filter(q => q.category === "humor");
const timed = new Map<CapaTimeSlot, { greeting: Pool; humor: Pool }>();
for (const slot of ["morning", "noon", "afternoon", "evening", "late_night"] as const) {
  const entries = forTrigger("time_greeting").filter(q => q.timeSlot === slot);
  timed.set(slot, {
    greeting: entries.filter(q => q.category === "greeting"),
    humor: jokes.concat(entries.filter(q => q.category === "humor")),
  });
}
const savings = forTrigger("piggy_total").concat(forTrigger("piggy_progress"));
const inactiveSavings = savings.concat(forTrigger("piggy_inactive"));
// Do not claim anniversaries or records without evidence in the cache.
const achievements = forTrigger("achievement").filter(q => q.requiredVars);
const unlogged = achievements.concat(forTrigger("achievement").filter(q => q.id === "ach_ag_today_zero"));
const stats = forTrigger("expense_stats");
const normal = forTrigger("balance_normal").concat(stats);
const low = forTrigger("balance_low").concat(stats);
const plenty = normal.concat(forTrigger("budget_plenty"));
const steady = normal.concat(forTrigger("budget_steady"));
const warning = low.concat(forTrigger("budget_warning"));
const over = low.concat(forTrigger("budget_over"));

function getBucket(bucket: Bucket, ctx: CapaQuoteContext, time: { greeting: Pool; humor: Pool }): Pool {
  switch (bucket) {
    case "everyday": return everyday;
    case "greeting": return time.greeting;
    case "humor": return time.humor;
    case "easter_egg": return eggs;
    case "achievement": return ctx.loggedToday === false ? unlogged : achievements;
    case "piggy_bank":
      if (ctx.hasPiggyGoals === undefined) return empty;
      if (!ctx.hasPiggyGoals) return forTrigger("piggy_empty");
      return (ctx.activeGoal?.inactiveDays ?? 0) >= 3 ? inactiveSavings : savings;
    case "finance": {
      const pct = ctx.spentPercent;
      if (pct === undefined) return normal;
      return pct <= 25 ? plenty : pct <= 75 ? steady : pct <= 95 ? warning : over;
    }
  }
}

export class CapaQuoteEngine {
  private readonly recentIds: string[] = [];
  private readonly candidates: CapaQuoteEntry[] = [];
  private readonly available: Pool[] = [];
  private readonly thresholds: number[] = [];

  constructor(private readonly maxRecent = 15) {}

  private select(q: CapaQuoteEntry, vars: CapaQuoteVars): SelectedCapaQuote {
    this.recentIds.push(q.id);
    if (this.recentIds.length > this.maxRecent) this.recentIds.shift();
    return {
      id: q.id,
      category: q.category,
      expression: q.expression,
      text: q.requiredVars ? formatCapaQuote(q.text, vars) : q.text,
    };
  }

  private pickFromPool(
    pool: Pool, vars: CapaQuoteVars, ctx: CapaQuoteContext, rng: () => number
  ): SelectedCapaQuote | null {
    let count = 0;
    let oldest = -1;
    let fallback: CapaQuoteEntry | undefined;
    for (const q of pool) {
      if (!isQuoteEligible(q, vars, ctx)) continue;
      const index = this.recentIds.lastIndexOf(q.id);
      if (index < 0) this.candidates[count++] = q;
      else if (oldest < 0 || index < oldest) {
        oldest = index;
        fallback = q;
      }
    }
    // Small event pools (e.g. the single spam line) can exhaust all fresh entries.
    const chosen = count ? this.candidates[Math.floor(rng() * count) % count] : fallback;
    return chosen ? this.select(chosen, vars) : null;
  }

  pickEventQuote(
    trigger: CapaQuoteTrigger,
    ctx: CapaQuoteContext = {},
    rng: () => number = Math.random
  ): SelectedCapaQuote | null {
    const pool = forTrigger(trigger);
    if (trigger === "expense_added") {
      const name = ctx.expenseCategoryName?.toLowerCase() ?? "";
      for (const q of pool) {
        if (q.expenseKeyword && name.includes(q.expenseKeyword)) return this.select(q, {});
      }
      // Every expense line names a specific category. Never guess one.
      return null;
    }
    const vars = pool.some(q => q.requiredVars) ? buildVarsFromContext(ctx) : {};
    return this.pickFromPool(pool, vars, ctx, rng);
  }

  pickSpontaneousQuote(
    ctx: CapaQuoteContext = {},
    rng: () => number = Math.random
  ): SelectedCapaQuote {
    if ((ctx.isEndOfWeek ?? (ctx.daysLeft !== undefined && ctx.daysLeft <= 1)) &&
        !this.recentIds.includes("special_end_of_week_ag_01") && rng() < 0.35) {
      return this.select(forTrigger("end_of_week")[0], {});
    }

    const vars = buildVarsFromContext(ctx);
    const time = timed.get(resolveTimeSlot(ctx.hour ?? new Date().getHours()))!;
    let count = 0;
    let weight = 0;
    for (const item of SPONTANEOUS_WEIGHTS) {
      const pool = getBucket(item.bucket, ctx, time);
      for (const q of pool) {
        if (isQuoteEligible(q, vars, ctx) && !this.recentIds.includes(q.id)) {
          weight += item.weight;
          this.available[count] = pool;
          this.thresholds[count++] = weight;
          break;
        }
      }
    }
    const roll = rng() * weight;
    for (let i = 0; i < count; i++) {
      if (roll <= this.thresholds[i]) {
        return this.pickFromPool(this.available[i], vars, ctx, rng)!;
      }
    }
    return this.pickFromPool(everyday, vars, ctx, rng)!;
  }
}
