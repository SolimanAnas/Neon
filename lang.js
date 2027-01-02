// Arabic. The game writes English; this file swaps it on the page and on the
// share pictures. In English nothing here runs after the page has loaded.
// Slots: {n} a number, {x} text that is translated too, {one} the same without
// commas, {raw} a name to keep.
(function (root) {
  "use strict";
  const key = "neonrail-lang";
  const words = {
    // Menu
    "Play": "العب", "Hangar": "المرآب", "Missions": "المهام", "Vault": "الخزنة",
    "Daily": "اليومي", "Weekly": "الأسبوعي", "Settings": "الإعدادات", "Sound": "الصوت", "Sound on": "الصوت مفعّل", "Sound off": "الصوت مغلق", "Sound partially on": "الصوت مفعّل جزئيًا",
    "Tilt steering": "التوجيه بالإمالة", "Tilt Steering": "التوجيه بالإمالة",
    "On": "تشغيل", "Off": "إيقاف", "Theme": "العالم",
    "Loading Neon Rail": "جارٍ تحميل Neon Rail",
    "Select level": "اختر المرحلة", "See all levels": "كل المراحل",
    "Previous level": "المرحلة السابقة", "Next level": "المرحلة التالية",
    "Previous ship": "السفينة السابقة", "Next ship": "السفينة التالية", "Ship preview": "معاينة السفينة",
    "Full screen": "ملء الشاشة", "Full screen landscape": "ملء الشاشة بالعرض", "Exit landscape": "الخروج من العرض الأفقي",
    "Use your device’s full-screen control to exit.": "اخرج من ملء الشاشة من جهازك.",
    "Storage unavailable": "التخزين غير متاح", "session only": "لهذه الجلسة فقط",
    "The game couldn't load. Check your connection and reload.": "تعذّر تحميل اللعبة. تأكد من الاتصال ثم أعد التحميل.",
    "Language": "اللغة",
    // Controller
    "Select": "اختيار",
    "Back": "رجوع",
    "Level": "المرحلة",
    "Tabs": "الأقسام",
    "Tap or press a key for sound": "المس الشاشة أو اضغط مفتاحًا لتشغيل الصوت",
    "Controller disconnected.": "انقطع اتصال ذراع التحكم.",
    "This browser can’t read that controller.": "هذا المتصفح لا يدعم ذراع التحكم هذا.",
    "Hold R2 to Boost": "اضغط مطولًا على R2 للتيربو",
    "Options to pause": "Options للإيقاف المؤقت",
    "Hold RT to Boost": "اضغط مطولًا على RT للتيربو",
    "Menu to pause": "Menu للإيقاف المؤقت",
    "Hold ✕ or R2 to Boost": "اضغط مطولًا على ✕ أو R2 للتيربو",
    "Hold A to Boost": "اضغط مطولًا على A للتيربو",
    "Hold A or RT to Boost": "اضغط مطولًا على A أو RT للتيربو",
    "With a controller, steer with the left stick or D-pad and hold R2 or RT to Boost. Options or Menu pauses.": "مع ذراع التحكم، وجّه بالعصا اليسرى أو أزرار الاتجاهات، واضغط مطولًا على R2 أو RT للتيربو. زر Options أو Menu للإيقاف المؤقت.",
    // Levels
    "Starter": "البداية", "Cruise": "انسياب", "Velocity": "سرعة", "Rush": "اندفاع",
    "Overdrive": "أقصى سرعة", "Redline": "الخط الأحمر",
    "The original Neon Rail pace.": "سرعة Neon Rail الأصلية.",
    "A quicker start with generous space between obstacles.": "بداية سريعة ومسافات واسعة بين الحواجز.",
    "A steady pace with time to line up each gap.": "سرعة ثابتة تمنحك وقتًا لكل فتحة.",
    "A faster rhythm with more gates to read ahead.": "إيقاع أسرع وبوابات أكثر أمامك.",
    "Faster approaches and more frequent phase walls.": "اقتراب أسرع وجدران متغيّرة أكثر.",
    "Tighter spacing and earlier spinners.": "مسافات أضيق وحواجز دوّارة مبكرة.",
    "Fastest start, shortest spacing, and early mixed gates.": "أسرع بداية وأقصر مسافات وبوابات متنوعة مبكرًا.",
    // Worlds
    "Midnight": "الليل", "Frost": "الصقيع", "Aurora": "الشفق", "Acid": "أسيد", "Sunset": "الغروب", "Tokyo": "طوكيو", "Mars": "المريخ", "Vice Coast": "فايس كوست", "Atlantis": "أتلانتس", "Saturn Orbit": "مدار زحل",
    // Ships
    "Arrow": "آرو", "Interceptor": "إنترسبتور", "Twin-fin": "توين فين", "Viper": "فايبر", "Falcon": "فالكون",
    "Spectre": "سبكتر", "Titan": "تايتان", "Eclipse": "إكليبس", "Phantom X": "فانتوم X",
    // In a run
    "BOOST": "تيربو", "Pause": "إيقاف مؤقت", "Boost at double speed": "تيربو بضعف السرعة",
    "CLOSE!": "قريبة!", "Shield used!": "الدرع أنقذك!", "Shield ready": "الدرع جاهز", "Shield recharged": "أُعيد شحن الدرع",
    "Boost Rush": "اندفاع التيربو", "Boost Rush: 10 points and one shield gem": "اندفاع التيربو: ١٠ نقاط وجوهرة للدرع",
    "Boost Rush: hold Boost whenever the track is safe. Six seconds of boosted flight fills the rocket meter and earns 10 bonus points and one shield gem. Release to steer; progress stays until a collision.":
      "اندفاع التيربو: اضغط مطولًا للتيربو عندما يكون المسار آمنًا. ست ثوانٍ من التيربو تملأ مؤشر الصاروخ وتمنحك ١٠ نقاط إضافية وجوهرة للدرع. ارفع إصبعك للتوجيه؛ يبقى التقدّم حتى الاصطدام.",
    "BOOST NOW": "تيربو الآن", "Boost lane": "مسار التيربو", "+1 shield gem": "+1 جوهرة للدرع",
    "Hold both sides": "اضغط مطولًا على الجانبين", "Hold Space": "اضغط مطولًا على المسافة",
    "Hold R2": "اضغط مطولًا على R2", "Hold RT": "اضغط مطولًا على RT",
    "Hold ✕": "اضغط مطولًا على ✕", "Hold A": "اضغط مطولًا على A",
    "Glowing blue arrows mark a wide, safe stretch for Boost. Let go at the amber arch. They are only a guide: Boost counts anywhere.":
      "الأسهم الزرقاء المضيئة تحدد مسافة واسعة وآمنة للتيربو. توقف عن الضغط عند القوس الكهرماني. هي للإرشاد فقط: التيربو يُحتسب في أي مكان.",
    "Boost clear": "عبور بالتيربو", "Steer into the next gap": "وجّه السفينة نحو الفتحة التالية",
    "Heart collected": "حصلت على قلب", "Rabbit Hole": "جحر الأرنب", "White Rabbit": "الأرنب الأبيض",
    "Follow the violet ring!": "اتبع الحلقة البنفسجية!", "Equip in Vault": "فعّله من الخزنة",
    "Back on track": "عدت إلى المسار", "New daily best!": "أفضل نتيجة لليوم!",
    // Power-ups and finds
    "Power-ups": "القدرات", "Hidden finds": "الأسرار", "Close Vault": "إغلاق الخزنة",
    "Gem Magnet": "مغناطيس الجواهر", "Time Warp": "إبطاء الزمن", "Phantom Mode": "وضع الشبح", "Shockwave": "موجة الصدمة",
    "Golden Bunny": "الأرنب الذهبي", "Comet Bunny": "أرنب المذنّب", "Undiscovered": "لم يُكتشف بعد",
    "Moon ice hull": "هيكل جليد القمر", "Golden exhaust": "عادم ذهبي", "Ice-blue exhaust": "عادم أزرق جليدي",
    "15 seconds of bonus crystals": "15 ثانية من البلورات الإضافية",
    "Pull nearby gems to your ship for 8 seconds.": "يجذب الجواهر القريبة إلى سفينتك لمدة 8 ثوانٍ.",
    "Slow the rail by 40% for 5 seconds. Steer at full speed.": "يبطئ المسار 40% لمدة 5 ثوانٍ، ويبقى توجيهك سريعًا.",
    "Pass through walls for 4 seconds without spending a shield. Phased gates give no credit.": "اعبر الجدران لمدة 4 ثوانٍ دون خسارة الدرع. هذه البوابات لا تُحتسب.",
    "Shatter the next three gates. Broken gates earn no points.": "حطّم البوابات الثلاث التالية. البوابات المحطّمة لا تمنح نقاطًا.",
    "Look for two pale ears in an opening after 12 seconds.": "بعد 12 ثانية، ابحث عن أذنين فاتحتين في إحدى الفتحات.",
    "Survive a minute for a 1% chance, guaranteed by your 20th qualifying run.": "اصمد دقيقة لتحصل على فرصة 1%، ومضمون في محاولتك العشرين المؤهلة.",
    "Start a run in each of the five themes in one session.": "ابدأ جولة في كل من العوالم الخمسة الأصلية في جلسة واحدة.",
    "Follow the White Rabbit through a violet ring.": "اتبع الأرنب الأبيض عبر الحلقة البنفسجية.",
    "Equip": "استخدام", "Equipped": "مستخدَم", "Unequip": "إلغاء",
    // Hangar
    "Exhaust shuffle": "عادم عشوائي", "Crash shuffle": "تحطم عشوائي",
    "On · owned only": "مفعّل · المتاح فقط", "Off · manual": "متوقف · يدوي",
    "Shuffle owned effects each run, or pick a favorite.": "بدّل مؤثراتك المتاحة عشوائيًا كل جولة، أو اختر مؤثرك المفضل.",
    "Pilot hangar": "مرآب الطيار", "Close Hangar": "إغلاق المرآب", "Pilot sections": "أقسام الطيار",
    "Ships": "السفن", "Paint": "الطلاء", "Effects": "المؤثرات", "Badges": "الشارات", "Badge": "شارة",
    "Exhaust": "العادم", "Crash": "التحطم", "Buy": "شراء", "gems": "جواهر", "Theme colours": "ألوان العالم",
    "All ships handle the same.": "كل السفن لها نفس التحكم.",
    "Paints fit every ship. Earn them with gems, ranks or a Daily streak.": "الطلاء يناسب كل السفن. احصل عليه بالجواهر أو الرتب أو سلسلة التحدي اليومي.",
    "Your badge appears on the picture you send to friends.": "تظهر شارتك على الصورة التي ترسلها لأصدقائك.",
    "Spend saved gems to unlock an effect for good. Preview effects on your ship.": "افتح المؤثر بالجواهر ليبقى معك دائمًا. عاين المؤثرات على سفينتك.",
    "Rewards are automatic. Missions follow your device’s local time.": "المكافآت تلقائية. المهام تتبع توقيت جهازك.",
    "Solar Flare": "وهج شمسي", "Frostbite": "لسعة الصقيع", "Dark Matter": "المادة المظلمة", "Lightning": "البرق",
    "Stardust": "غبار النجوم", "Inferno": "الجحيم الناري", "Void": "الفراغ", "Ion Pulse": "نبضة أيونية",
    "Carbon": "كربون", "Crimson": "قرمزي", "Ember Tiger": "نمر الجمر", "Chrome": "كروم", "Hologram": "هولوغرام",
    "Solid Gold": "ذهب خالص", "Galaxy": "المجرّة", "Prism": "المنشور", "Daybreak": "الفجر",
    "Break-up": "تفكك", "Pixel Burst": "انفجار بكسل", "Fireworks": "ألعاب نارية", "Black Hole": "ثقب أسود",
    "Neon Master": "سيد النيون", "Cosmic Legend": "أسطورة كونية", "Star Captain": "قائد النجوم", "Elite": "نخبة",
    "Commander": "قائد", "Ace": "بطل", "Navigator": "ملّاح", "Rookie": "مبتدئ",
    "Total XP": "إجمالي الخبرة", "Gems earned": "الجواهر المكتسبة", "Maximum rank reached": "وصلت إلى أعلى رتبة", "Unlock Redline": "افتح الخط الأحمر",
    "Redline Survivor": "ناجٍ من الخط الأحمر", "Untouchable": "لا يُمس", "Gate Crasher": "قاهر البوابات",
    "Rabbit Hunter": "صائد الأرانب", "Rival Slayer": "قاهر الخصوم", "Daily Devotee": "وفيّ التحدي", "Fleet Commander": "قائد الأسطول",
    "Last 45 seconds on Redline": "اصمد 45 ثانية في الخط الأحمر",
    "Fly 90 seconds unassisted in one life": "طِر 90 ثانية دون مساعدة وبحياة واحدة",
    "Clear 500 gates across all your runs": "اعبر 500 بوابة في مجموع جولاتك",
    "Find all three bunnies in the Vault": "اعثر على الأرانب الثلاثة في الخزنة",
    "Beat a friend’s challenge": "اهزم تحدي صديق", "Reach a 14-day Daily Rail streak": "حقق سلسلة 14 يومًا في التحدي اليومي",
    "Unlock all nine ships": "افتح السفن التسع كلها",
    "On your share card": "على بطاقة المشاركة", "Tap to show": "اضغط للعرض", "Not yet": "ليس بعد",
    // Missions
    "Resets at midnight": "تتجدد عند منتصف الليل", "Resets Monday": "تتجدد يوم الاثنين",
    "Clear gates without a hit": "اعبر البوابات دون اصطدام", "Collect gems": "اجمع الجواهر", "Boost flight": "طيران بالتيربو",
    "3s per credit": "كل 3 ث = 1", "Catch power-ups": "التقط القدرات", "Fly unassisted": "طِر دون مساعدة", "seconds": "بالثواني",
    "Clear gates during Boost": "اعبر البوابات بالتيربو", "Earned": "حصلت عليها", "Reward": "المكافأة",
    "Daily bonus earned": "حصلت على مكافأة اليوم", "Complete all three": "أكمل المهام الثلاث",
    // Results
    "You lasted": "صمدت", "I lasted": "صمدتُ", "Run interrupted": "توقفت الجولة", "New best!": "رقم قياسي جديد!",
    "Run again": "العب مجددًا", "Share clip": "شارك المقطع", "Challenge a friend": "تحدّى صديقك", "Send it back": "رُدّ التحدي",
    "Points": "النقاط", "Near misses": "عبور خطر", "Boost": "تيربو", "Menu": "القائمة", "Continue": "متابعة", "Continue, spend one heart": "متابعة مقابل قلب واحد", "Run rewards": "مكافآت الجولة",
    "Rank up!": "رتبة جديدة!",
    // Pause and tilt
    "Engine sounds": "أصوات المحرك", "Discoveries": "الاكتشافات",
    "Sounds": "الأصوات",
    "Preview": "معاينة", "Stop": "إيقاف",
    "Tap Preview to hear a drive. Find Vault items to unlock sounds.": "اضغط على المعاينة لسماع المحرك. اكتشف عناصر الخزنة لفتح الأصوات.",
    "Turn on sound effects to preview.": "فعّل المؤثرات الصوتية للمعاينة.", "Sound unavailable.": "الصوت غير متاح.",
    "Plasma Pulse": "نبض البلازما", "Classic Jet": "المحرك الكلاسيكي", "Ion Drive": "الدفع الأيوني",
    "Reactor": "المفاعل", "Solar Flare": "التوهج الشمسي", "Void Hammer": "مطرقة الفراغ",
    "Game audio": "صوت اللعبة", "You can change these in Settings.": "يمكنك تغيير هذه الخيارات في الإعدادات.",
    "Paused": "إيقاف مؤقت", "Game sound": "صوت اللعبة", "Sound effects": "المؤثرات الصوتية", "Audio": "الصوت", "Music": "الموسيقى", "Sensitivity": "الحساسية", "Tilt sensitivity": "حساسية الإمالة",
    "Recenter": "إعادة الضبط", "Resume": "متابعة", "Exit run": "إنهاء الجولة", "Stay": "البقاء", "Exit this run?": "إنهاء هذه الجولة؟",
    "You’ll return to the menu and lose this run’s hearts and shield.": "ستعود إلى القائمة وتخسر قلوب هذه الجولة ودرعها.",
    "First Light": "أول ضوء", "Coastline": "الساحل", "Slipstream": "تيار الهواء", "Afterburn": "الاحتراق", "Ion Storm": "عاصفة أيونية",
    "Escape Speed": "سرعة الإفلات", "Moon Jump": "قفزة القمر",
    // Settings
    "How to play": "طريقة اللعب",
    "Touch: one side to steer, both for 2× Boost. Release to steer.": "اللمس: جانب للتوجيه، والجانبان للتيربو بضعف السرعة. ارفع إصبعك للتوجيه.",
    "Boost Rush: 6s = 10 points + 1 shield gem. Impact resets progress.": "اندفاع التيربو: ٦ ثوانٍ = ١٠ نقاط + جوهرة للدرع. الاصطدام يصفر التقدم.",
    "Blue arrows mark safe gaps. Boost anywhere; release before turning.": "الأسهم الزرقاء تشير إلى مسارات آمنة. استخدم التيربو في أي مكان، وتوقف قبل الانعطاف.",
    "Keyboard: ← → steer, B/Space Boost.": "لوحة المفاتيح: السهمان للتوجيه، وB أو المسافة للتيربو.",
    "Controller: stick/D-pad steer, R2/RT Boost, Options/Menu pause.": "ذراع التحكم: العصا أو الاتجاهات للتوجيه، وR2/RT للتيربو، وOptions/Menu للإيقاف المؤقت.",
    "1 heart = revive. 5 gems = shield.": "قلب واحد = إحياء. ٥ جواهر = درع.",
    "Enable tilt on Home. Recenter from Pause.": "فعّل الإمالة من الرئيسية، وأعد ضبطها من الإيقاف المؤقت.",
    "Hold one side to steer. Hold both sides for 2× speed. Lift either finger to stop. Boost again immediately. On a keyboard, use ← → to steer and hold B or Space to boost.":
      "اضغط مطولًا على أحد الجانبين للتوجيه، وعلى الجانبين معًا لسرعة \u200e2×\u200e. ارفع أي إصبع للتوقف، ويمكنك تكرار التيربو فورًا. على لوحة المفاتيح، استخدم السهمين للتوجيه، واضغط مطولًا على B أو المسافة للتيربو.",
    "Collect a heart to continue after a crash. Five gems give you a shield.": "اجمع قلبًا لتتابع بعد الاصطدام. خمس جواهر تمنحك درعًا.",
    "Turn tilt on from the home screen. Recenter from Pause.": "شغّل الإمالة من الشاشة الرئيسية، وأعد ضبطها من الإيقاف المؤقت.",
    "Back up or restore progress": "نسخ التقدم أو استعادته", "Privacy policy": "سياسة الخصوصية",
    "Ready to install? Retry Google Play": "هل أنت جاهز للتثبيت؟ أعد المحاولة في Google Play",
    "Become an Android test pilot": "انضم إلى مختبري نسخة أندرويد", "Check for updates": "البحث عن تحديثات",
    // Progress transfer
    "Transfer progress": "نقل التقدم", "Copy backup": "نسخ البيانات", "Download backup file": "تنزيل ملف النسخة", "Share backup file": "مشاركة ملف النسخة",
    "Moving from the old Android app? Open Neon Rail in the same browser you played in, then export there and restore here. Nothing is uploaded.":
      "هل تنتقل من تطبيق أندرويد القديم؟ افتح Neon Rail في المتصفح نفسه الذي لعبت فيه، وصدّر التقدم منه ثم استعده هنا. لا يُرفع أي شيء إلى الإنترنت.",
    "Paste backup text": "ألصق نص النسخة", "Or choose a backup file": "أو اختر ملف النسخة",
    "Restore progress": "استعادة التقدم", "Replace saved progress": "استبدال التقدم المحفوظ",
    "Backup copied. Paste it into Restore progress in the other app.": "تم النسخ. ألصقه في خانة استعادة التقدم في التطبيق الآخر.",
    "Backup selected. Hold to copy the text, then paste it in the other app.": "تم تحديد النص. اضغط مطولًا لنسخه ثم ألصقه في التطبيق الآخر.",
    "Couldn't read saved progress.": "تعذّرت قراءة التقدم المحفوظ.", "Keep your backup somewhere safe.": "احفظ النسخة في مكان آمن.",
    "Backup prepared for download. Keep it somewhere safe.": "النسخة جاهزة للتنزيل. احفظها في مكان آمن.",
    "Couldn't save backup.": "تعذّر حفظ النسخة.", "Couldn't read backup.": "تعذّرت قراءة النسخة.",
    "Backup loaded. Choose Restore progress to continue.": "تم تحميل النسخة. اختر «استعادة التقدم» للمتابعة.",
    "This replaces this copy's saved progress and settings. Keep a backup first. Tap Replace saved progress to confirm.":
      "سيُستبدل التقدم والإعدادات المحفوظة هنا. احتفظ بنسخة أولًا، ثم اضغط «استبدال التقدم المحفوظ» للتأكيد.",
    "Couldn't restore progress.": "تعذّرت استعادة التقدم.", "Backup is too large.": "ملف النسخة كبير جدًا.",
    "Invalid backup. Use a Neon Rail backup.": "نسخة غير صالحة. استخدم نسخة من Neon Rail.",
    "Unsupported Neon Rail backup.": "إصدار هذه النسخة غير مدعوم.", "Backup has missing or invalid save data.": "بيانات النسخة ناقصة أو غير صالحة.",
    "Storage failed and could not be restored. Keep your backup and try again.": "فشل التخزين وتعذّرت الاستعادة. احتفظ بالنسخة وحاول مجددًا.",
    "Could not restore progress. Previous saves were kept.": "تعذّرت استعادة التقدم. بقي حفظك السابق كما هو.",
    // Daily
    "Daily Rail": "التحدي اليومي",
    "One course a day, the same for everyone. Try it as often as you like until midnight.": "مسار واحد كل يوم، وهو نفسه للجميع. جرّبه كما تشاء حتى منتصف الليل.",
    "Share result": "شارك النتيجة", "Not played yet today": "لم تلعب اليوم بعد", "Start a streak": "ابدأ سلسلة",
    "Today is done. Come back tomorrow.": "أنجزت تحدي اليوم. عُد غدًا.",
    "You missed yesterday. Play today to keep your streak.": "فاتك يوم أمس. العب اليوم لتحافظ على سلسلتك.",
    "Play today to add a day.": "العب اليوم لتضيف يومًا.",
    "Finish one Daily run a day. Missing a single day is fine.": "أنهِ جولة يومية كل يوم. لا بأس بتفويت يوم واحد.",
    // Challenges
    "Challenge": "تحدٍّ", "You’ve been challenged": "وصلك تحدٍّ", "Beat it": "اقبل التحدي", "A friend": "صديق", "Close challenge": "إغلاق التحدي",
    "You get the same gates, gems and power-ups. Hold the left or right side to steer. Hold both to boost.":
      "نفس البوابات والجواهر والقدرات. اضغط مطولًا على اليمين أو اليسار للتوجيه، وعلى الجانبين للتيربو.",
    "This challenge needs the latest version. Update the game, then open the link again.": "هذا التحدي يحتاج أحدث إصدار. حدّث اللعبة ثم افتح الرابط مجددًا.",
    "This challenge is from an older version. Ask your friend for a new link.": "هذا التحدي من إصدار قديم. اطلب من صديقك رابطًا جديدًا.",
    "This challenge link is incomplete. Ask your friend to send it again.": "رابط التحدي غير مكتمل. اطلب من صديقك إرساله مجددًا.",
    "Nickname (optional)": "الاسم المستعار (اختياري)", "Send challenge": "أرسل التحدي", "Copy link": "نسخ الرابط", "Picture": "صورة",
    "Copied. Paste it in a chat.": "تم النسخ. ألصقه في محادثة.", "Preparing the picture. Try again in a moment.": "نجهّز الصورة. حاول بعد لحظة.",
    "Opening share…": "جارٍ فتح المشاركة…", "Share sheet closed.": "أُغلقت نافذة المشاركة.", "Ready to share.": "جاهز للمشاركة.",
    "Video download requested.": "بدأ طلب تنزيل الفيديو.", "Picture download requested.": "بدأ طلب تنزيل الصورة.",
    "Couldn’t share the video. Try again, or share the challenge link.": "تعذّرت مشاركة الفيديو. حاول مجددًا أو شارك رابط التحدي.",
    "Couldn’t share the picture. Try again, or share the challenge link.": "تعذّرت مشاركة الصورة. حاول مجددًا أو شارك رابط التحدي.",
    "Can you beat it?": "تقدر تكسرها؟", "Play free in your browser": "العب مجانًا من المتصفح",
    // Clip
    "Crash replay": "إعادة التحطم", "Close Crash replay": "إغلاق إعادة التحطم", "Replay of your crash": "إعادة لحظة تحطمك", "Your crash replay video": "فيديو إعادة تحطمك",
    "Share video": "شارك الفيديو", "Try again": "حاول مجددًا", "Making your clip. Keep the game open.": "نجهّز المقطع. أبقِ اللعبة مفتوحة.",
    "The clip was interrupted.": "توقف تجهيز المقطع.",
    "This device couldn’t make the video. Try again, or share the picture from Challenge a friend.": "تعذّر على جهازك إنشاء الفيديو. حاول مجددًا، أو شارك الصورة من «تحدّى صديقك».",
    // Tilt messages
    "Touch steering is on.": "التوجيه باللمس مفعّل.", "Tilt to steer. One finger still overrides tilt.": "أمِل الهاتف للتوجيه. اللمس بإصبع واحد له الأولوية.",
    "Tilt isn’t available here. Use touch or arrow keys.": "الإمالة غير متاحة هنا. استخدم اللمس أو الأسهم.",
    "Motion access is off. Touch still works.": "إذن الحركة مغلق. اللمس ما زال يعمل.",
    "No motion readings. Touch still works.": "لا توجد قراءات للحركة. اللمس ما زال يعمل.",
    "Motion access is unavailable. Touch still works.": "تعذّر الوصول إلى الحركة. اللمس ما زال يعمل.",
    "Hold the phone in your normal playing position.": "أمسك الهاتف بوضعية اللعب المعتادة.",
    "Centered. Tilt left or right to steer.": "تم الضبط. أمِل يمينًا أو يسارًا للتوجيه.",
    // Updates
    "A new version is ready.": "إصدار جديد جاهز.", "Update": "تحديث", "Reload": "إعادة التحميل", "Later": "لاحقًا", "Updating…": "جارٍ التحديث…",
    "Update delayed. Check again when online.": "تأخر التحديث. حاول مجددًا عند الاتصال بالإنترنت.",
    "Update unavailable. Try again later.": "التحديث غير متاح. حاول لاحقًا.", "Checking for updates…": "جارٍ البحث عن تحديثات…",
    "Downloading update…": "جارٍ تنزيل التحديث…", "You’re up to date.": "لديك أحدث إصدار.",
    "Couldn’t check for updates. Check your connection.": "تعذّر البحث عن تحديثات. تأكد من الاتصال.",
    "Update Neon Rail in Google Play first.": "حدّث Neon Rail من Google Play أولًا.",
    "The update didn’t finish. Your current version still works.": "لم يكتمل التحديث. نسختك الحالية ما زالت تعمل.",
  };
  // 1, 2, 3-10 and 11+ take different forms in Arabic.
  const count = (one, two, few, many) => (n) => {
    const value = Number(n), rest = value % 100;
    if (value === 1) return one;
    if (value === 2) return two;
    return n + " " + (rest >= 3 && rest <= 10 ? few : rest >= 11 ? many : one);
  };
  const gems = count("جوهرة", "جوهرتان", "جواهر", "جوهرة");
  const days = count("يوم", "يومين", "أيام", "يومًا");
  const gates = count("بوابة", "بوابتين", "بوابات", "بوابة");
  const points = count("نقطة", "نقطتان", "نقاط", "نقطة");
  // Longer sentences first: the first line that fits is used.
  const lines = [
    ["{raw} lasted", "صمد {0}"],
    ["You beat {raw} by {n}s!", "تغلبت على {0} بفارق {1} ث!"],
    ["Dead heat with {raw}!", "تعادل مع {0}!"],
    ["{n}s behind {raw}", "أقل من {1} بـ {0} ث"],
    ["You passed {raw}!", "تجاوزت {0}!"],
    ["I lasted {n}s on {x} in Neon Rail ⚡", "صمدتُ {0} ث في مرحلة «{1}» في Neon Rail ⚡"],
    ["Same course, your turn: {raw}", "نفس المسار، وجاء دورك: {0}"],
    ["NEON RAIL DAILY #{n} ⚡ {n}s", "NEON RAIL التحدي اليومي #{0} ⚡ {1} ث"],
    ["Couldn’t copy automatically. Copy this: {raw}", "تعذّر النسخ التلقائي. انسخ هذا: {0}"],
    ["Log 60 seconds without time or wall assists in one {x} run. Best: {n}s.", "اصمد 60 ثانية دون إبطاء أو عبور جدران في جولة «{0}» واحدة. أفضل نتيجة: {1} ث."],
    ["Log 60 seconds without time or wall assists in one run to unlock {x}.", "اصمد 60 ثانية دون إبطاء أو عبور جدران في جولة واحدة لتفتح «{0}»."],
    ["Clear {n} gates in one {x} run. Best: {n} gates.", (n, x, best) => `اعبر ${gates(n)} في جولة «${x}» واحدة. أفضل نتيجة: ${gates(best)}.`],
    ["Clear {n} gates in one run to unlock {x}.", (n, x) => `اعبر ${gates(n)} في جولة واحدة لتفتح «${x}».`],
    ["Update now · {n} MB", "حدّث الآن · {0} م.ب"], ["Downloading update… {n}%", "جارٍ تنزيل التحديث… {0}%"],
    ["Next world: {x}", "العالم التالي: {0}"],
    ["Reach rank {n} to unlock {x}.", "صل إلى الرتبة {0} لتفتح {1}."],
    ["Reach rank {n}", "صل إلى الرتبة {0}"],
    ["🔓 Accept to unlock {x}", "🔓 اقبل لتفتح «{0}»"],
    ["Unlock time: {n} / {n}s", "وقت الفتح: {0} من {1} ث"],
    ["Daily Rail #{n}", "التحدي اليومي #{0}"],
    ["Daily Rail {n}, {x}", "التحدي اليومي {0}، {1}"],
    ["best {n} seconds", "الأفضل {0} ثانية"], ["not played", "لم يُلعب"],
    ["Share picture: {n} seconds", "صورة المشاركة: {0} ثانية"],
    ["Your best {n}s", "أفضل نتيجة لك {0} ث"],
    ["{n} try", "محاولة واحدة"], ["{n} tries", count("محاولة واحدة", "محاولتان", "محاولات", "محاولة")],
    ["{n}-day Daily streak", (n) => "سلسلة يومية: " + days(n)],
    ["{n}-day streak", (n) => "سلسلة " + days(n)],
    ["Day {n}", "اليوم {0}"],
    ["{n}/100 clean gates", "{0}/100 بوابة دون اصطدام"],
    ["{n}/45s unassisted in one life", "{0}/45 ث دون مساعدة بحياة واحدة"],
    ["{n}/50 gates shattered", "{0}/50 بوابة محطّمة"],
    ["{n}/3 bunnies in Vault", "{0}/3 أرانب في الخزنة"],
    ["{n} XP to {x}", "باقٍ \u2066{0} XP\u2069 للحصول على {1}"],
    ["{n} XP {n}", "\u2066{0} XP {1}\u2069"], ["{n} XP", "\u2066{0} XP\u2069"],
    ["{n} mission complete", "أكملت مهمة"],
    ["{n} missions complete", (n) => "أكملت " + count("مهمة", "مهمتين", "مهام", "مهمة")(n)],
    ["Level {n}: {x}, locked", "المرحلة {0}: {1}، مغلقة"],
    ["Level {n}: {x}", "المرحلة {0}: {1}"], ["Level {n}", "المرحلة {0}"], ["Rank {n}", "الرتبة {0}"],
    ["Shield active. {x}", "الدرع مفعّل. {0}"],
    ["{n} of 5 gems", "{0} من 5 جواهر"], ["{n} of 5 hearts", "{0} من 5 قلوب"],
    ["{n} heart available", "لديك قلب واحد"], ["{n} hearts available", (n) => "لديك " + count("قلب", "قلبان", "قلوب", "قلبًا")(n)],
    ["◆ {n} gems", (n) => "◆ " + gems(n)], ["{n} gems", gems],
    ["{n} point", "نقطة واحدة"], ["{n} points", points], ["{n} PTS", "{0} نقطة"],
    ["{n} near miss", "عبور خطر واحد"], ["{n} near misses", count("عبور خطر", "عبوران خطران", "مرات عبور خطر", "عبورًا خطرًا")],
    ["best ×{n}", "الأفضل ×{0}"], ["{n}s boosted", "تيربو {0} ث"], ["{n} bonus", "{0} إضافية"], ["{n} per crystal", "{0} لكل بلورة"],
    ["CLOSE ×{n}", "قريبة ×{0}"], ["BEST {n}", "الأفضل {0}"], ["BEAT {n}", "الهدف {0}"], ["DAILY #{n}", "اليومي #{0}"],
    ["Best {n}s", "الأفضل {0} ث"], ["Best {n}", "الأفضل {0}"],
    ["{n} left", "باقٍ {0}"], ["{n}s", "{0} ث"],
    ["Preview {x}", "معاينة {0}"], ["Close {x}", "إغلاق {0}"], ["Equip {x}", "استخدام {0}"], ["Unequip {x}", "إلغاء {0}"],
    ["{x} unlocked!", "فتحت {0}!"], ["{x} unlocked", "فتحت {0}"], ["{x} ahead", "{0} أمامك"], ["{x} activated", "تم تفعيل {0}"],
    ["{one} paint", "طلاء {0}"], ["{one} badge", "شارة {0}"], ["{one} world", "عالم {0}"],
    ["Badge: {x}", "شارة: {0}"], ["Badges: {x}", "شارات: {0}"],
    ["{x} + {x}", "{0} + {1}"], ["🔒 {x}", "🔒 {0}"], ["✓ {x}", "✓ {0}"], ["🔥 {x}", "🔥 {0}"], ["+{x}", "+{0}"],
  ].map(([english, arabic]) => {
    const slots = [];
    const source = english
      .replace(/[.*+?^$()|[\]\\]/g, "\\$&")
      .replace(/\{(n|x|one|raw)\}/g, (_, kind) => {
        slots.push(kind);
        // Text to translate never runs on into the next item of a list.
        if (kind === "one") return "((?:(?! · |, ).)+)";
        if (kind === "x") return "((?:(?! · ).)+)";
        return kind === "n" ? "(\\+?[\\d.,]+)" : "(.+?)";
      });
    return [new RegExp("^" + source + "$", "s"), slots, arabic];
  });

  const latin = /[A-Za-z]/;
  const keep = /^(NEON RAIL|NEON|RAIL|Neon Rail|XP|B|[\w.]+\.\w+\/\w+)$/;
  const missing = new Set();
  function translate(text) {
    if (Object.hasOwn(words, text)) return words[text];
    if (!latin.test(text) || keep.test(text)) return text;
    for (const [pattern, slots, arabic] of lines) {
      const found = pattern.exec(text);
      if (!found) continue;
      const parts = found.slice(1).map((part, i) => (slots[i] === "x" || slots[i] === "one" ? translate(part) : part));
      return typeof arabic === "function" ? arabic(...parts) : arabic.replace(/\{(\d)\}/g, (_, i) => parts[i]);
    }
    for (const mark of [" · ", ", "])
      if (text.includes(mark))
        return text.split(mark).map(translate).join(mark === ", " ? "، " : mark);
    missing.add(text);
    return text;
  }
  // Keeps "0 / 8" and "+5" in reading order inside Arabic text.
  const mark = "\u200e";
  const sums = /^\s*\d+ \/ \d+\s*$/;
  const wanted = (text) => latin.test(text) || sums.test(text);
  // Runs of spaces count as one, as they do on the page.
  function arabic(text) {
    if (sums.test(text)) return mark + text + mark;
    return !latin.test(text)
      ? String(text)
      : text.replace(/^(\s*(?:· )?)([\s\S]*?)((?: ·)?\s*)$/, (_, before, body, after) =>
          before + translate(body.replace(/\s+/g, " ")).replace(/\+(?=\d)/g, mark + "+") + after);
  }

  let lang = "en";
  const api = {
    get lang() { return lang; },
    // For pictures and messages, which are not part of the page.
    t: (text) => (lang === "ar" ? String(text).split("\n").map(arabic).join("\n") : text),
    arabic, missing, words,
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
    return;
  }
  root.NeonLang = api;

  const attributes = ["aria-label", "title", "placeholder"];
  const skip = "script,style,textarea,[translate=no]";
  let texts = new WeakMap(), labels = new WeakMap();
  function text(node) {
    const now = node.data;
    if (texts.get(node)?.[1] === now || !wanted(now) || node.parentElement?.closest(skip)) return;
    const next = arabic(now);
    texts.set(node, [now, next]);
    if (next !== now) node.data = next;
  }
  function label(element, name) {
    const now = element.getAttribute(name);
    const known = labels.get(element) || {};
    if (!now || known[name]?.[1] === now || element.closest("[translate=no]")) return;
    known[name] = [now, arabic(now)];
    labels.set(element, known);
    if (known[name][1] !== now) element.setAttribute(name, known[name][1]);
  }
  function walk(top, onText, onLabel) {
    if (top.nodeType === 3) return onText(top);
    if (top.nodeType !== 1) return;
    const all = document.createTreeWalker(top, 5);
    for (let node = top; node; node = all.nextNode())
      if (node.nodeType === 3) onText(node);
      else for (const name of attributes) if (node.hasAttribute(name)) onLabel(node, name);
  }
  // This runs before the next frame is drawn, so English never flashes up.
  const watcher = new MutationObserver((changes) => {
    for (const { type, target, attributeName, addedNodes } of changes)
      if (type === "characterData") text(target);
      else if (type === "attributes") label(target, attributeName);
      else for (const node of addedNodes) walk(node, text, label);
  });
  function show(next) {
    watcher.disconnect();
    lang = next === "ar" ? "ar" : "en";
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    if (lang === "ar") {
      // Pictures need the letters before anything on the page has used them.
      for (const weight of [500, 700]) document.fonts?.load(weight + ' 20px "Chakra Petch"', "ع").catch(() => {});
      walk(document.body, text, label);
      watcher.observe(document.body, {
        subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes,
      });
    } else {
      walk(
        document.body,
        (node) => { const pair = texts.get(node); if (pair?.[1] === node.data) node.data = pair[0]; },
        (element, name) => {
          const pair = labels.get(element)?.[name];
          if (pair?.[1] === element.getAttribute(name)) element.setAttribute(name, pair[0]);
        },
      );
      texts = new WeakMap();
      labels = new WeakMap();
    }
    // Help pages have an Arabic copy each.
    for (const link of document.querySelectorAll("a[data-ar]")) {
      link.dataset.en ??= link.getAttribute("href");
      link.setAttribute("href", link.dataset[lang]);
    }
    for (const button of document.querySelectorAll("[data-lang]"))
      button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
  }
  let saved = null;
  try { saved = localStorage.getItem(key); } catch {}
  show(saved || (/^ar\b/i.test(navigator.language || "") ? "ar" : "en"));
  for (const button of document.querySelectorAll("[data-lang]"))
    button.addEventListener("click", () => {
      show(button.dataset.lang);
      try { localStorage.setItem(key, lang); } catch {}
    });
})(typeof window !== "undefined" ? window : globalThis);
