// @ts-check
/**
 * Russian UI messages. Keys mirror `messages.en.js`; `messages.js` combines both
 * tables and `core/i18n.js` formats them.
 */
export const RU_MESSAGES = {
  'app.title': 'Извлечение палитры из изображения - PEIQ',
  'app.description':
    'Извлекайте 2–256 цветов из любого изображения, сопоставляйте его со встроенными или импортированными палитрами, включайте дизеринг и экспортируйте проверенные индексированные PNG, полосы палитры и файлы .hex/.gpl/.pal/.ase/.json. Работает полностью в браузере.',

  'header.homeAria': 'Главная страница PEIQ',

  'locale.short.auto': 'АВТО',
  'locale.short.en': 'EN',
  'locale.short.ru': 'RU',
  'locale.language.en': 'английский',
  'locale.language.ru': 'русский',
  'locale.label.auto':
    'Язык: авто ({language}). Переключить на английский.',
  'locale.label.en': 'Язык: английский. Переключить на русский.',
  'locale.label.ru': 'Язык: русский. Переключить на автоопределение.',
  'locale.announce': 'Язык: {language}.',

  'theme.label.auto': 'Тема: авто (по системе). Переключить на светлую тему.',
  'theme.label.light': 'Тема: светлая. Переключить на тёмную тему.',
  'theme.label.dark': 'Тема: тёмная. Переключить на автоматическую тему.',
  'theme.mode.auto': 'авто',
  'theme.mode.light': 'светлая',
  'theme.mode.dark': 'тёмная',
  'theme.name.light': 'светлая',
  'theme.name.dark': 'тёмная',
  'theme.announce': 'Тема: {mode} ({theme}).',

  'hero.eyebrow': 'Палитры и индексированные PNG — локально',
  'hero.title': 'Превратите любое изображение в готовую палитру.',
  'hero.subtitle':
    'Загрузите изображение, извлеките палитру или выберите фиксированную, сравните результат и экспортируйте проверенный индексированный PNG, полосу палитры или файл палитры. Данные не покидают устройство.',
  'hero.dropTitle': 'Перетащите изображение сюда',
  'hero.paste': 'или вставьте через',
  'hero.choose': 'Выбрать изображение',
  'hero.formats': 'PNG, JPEG, WebP, GIF, BMP, AVIF · до 16,7 МП · обрабатывается локально',

  'export.heading': 'Экспорт',
  'export.indexed': 'Индексированный PNG',
  'export.indexedAria': 'Скачать индексированный PNG',
  'export.strip': 'Полоса палитры',
  'export.reduced': 'Уменьшенный PNG',
  'export.copyHex': 'Копировать HEX',
  'export.stripLabel': 'Полоса',
  'export.stripTooltip':
    'N×1 — один горизонтальный ряд цветов; 1×N — один вертикальный столбец. Оба варианта — 8-битные PNG-полосы; прозрачный индекс добавляет прозрачность.',
  'export.file': 'Файл',
  'export.save': 'Сохранить',
  'export.preparing': 'Подготовка экспорта…',
  'export.checkHint':
    'Файл декодируется или разбирается, а затем проверяется перед сохранением или копированием.',
  'export.validatedHint': 'Проверка пройдена. Сохраните файл или скопируйте его.',
  'export.autoTransparentIndex':
    'Прозрачный индекс не был задан, поэтому для прозрачности зарезервирован индекс {index} ({hex}); затронуто: {countLabel}. Выберите прозрачный индекс, чтобы указать нужный цвет.',
  'export.resizedOutput':
    'Размер выхода изменён с {fromWidth}×{fromHeight} на {toWidth}×{toHeight}.',
  'export.saveFile': 'Сохранить {name}',
  'export.copyFile': 'Копировать',
  'export.copyFileAria': 'Скопировать {name} в буфер обмена',

  'toolbar.changeImage': 'Сменить изображение',
  'toolbar.changeImageShort': 'Файл',
  'toolbar.changeImageAria': 'Сменить изображение',
  'toolbar.zoomOut': 'Уменьшить масштаб',
  'toolbar.fit': 'Вписать',
  'toolbar.fitAria': 'Вписать изображение в окно',
  'toolbar.zoom100Aria': 'Масштаб 100%',
  'toolbar.zoomIn': 'Увеличить масштаб',
  'toolbar.original': 'Оригинал',
  'toolbar.reduced': 'Результат',
  'toolbar.originalShort': 'Ориг.',
  'toolbar.reducedShort': 'Рез.',
  'toolbar.originalAria': 'Переключить оригинал',
  'toolbar.resized': 'Изменённый источник',
  'toolbar.resizedShort': 'Изменённый',
  'toolbar.maximize': 'Во весь экран',
  'toolbar.maximizeAria': 'Показать холст во весь экран',
  'toolbar.hide': 'Скрыть холст',
  'toolbar.hideAria': 'Скрыть холст, чтобы работать с палитрой',
  'toolbar.exitMaxAria': 'Выйти из полноэкранного режима',

  'canvas.aria': 'Предпросмотр изображения. Слева оригинал, справа результат палитры.',
  'canvas.processing': 'Обработка…',
  'divider.aria': 'Разделитель до и после',

  'palette.label': 'Палитра',
  'palette.tooltip':
    'Сортировка меняет порядок цветов в палитре, списке HEX и индексах экспорта, но не сам набор цветов. Пиксели меняются, только если для пикселя два цвета одинаково близки. Заблокированные цвета сохраняют позицию; в ручном порядке используйте стрелки редактора.',
  'palette.sort': 'Сортировка',
  'palette.sort.source': 'Исходный порядок',
  'palette.sort.manual': 'Ручной порядок',
  'palette.sort.hue': 'Тон · группами',
  'palette.sort.huePerceptual': 'Тон · по восприятию',
  'palette.sort.lightness': 'Светлота',
  'palette.sort.perceptual': 'По восприятию · плавно',
  'palette.sort.perceptualPath': 'По восприятию · цветовой путь',
  'palette.sort.perceptualFlow': 'По восприятию · поток',
  'palette.sort.directionAsc': 'Направление: тёмный → светлый',
  'palette.sort.directionDesc': 'Направление: светлый → тёмный',
  'palette.sort.directionFixed': 'У этого порядка фиксированное направление',
  'palette.countZero': '0 цветов',
  'palette.count': '{countLabel}',
  'palette.edit': 'Изменить',
  'palette.currentAria': 'Текущая палитра',
  'palette.preview': 'Предпросмотр палитры',
  'palette.previewTitle': 'Предпросмотр палитры',
  'palette.previewClose': 'Закрыть предпросмотр',
  'palette.previewBackground': 'Фон',
  'palette.previewCustom': 'Свой фон',
  'palette.previewGrayMid': 'Средний серый фон',
  'palette.previewGrayDark': 'Тёмный серый фон',
  'palette.previewLayout': 'Раскладка',
  'palette.previewModeRow': 'В ряд',
  'palette.previewModeColumn': 'В столбец',
  'palette.previewModeGrid': 'Сетка',
  'palette.previewPerRow': 'В ряду',
  'palette.previewAuto': 'Авто',
  'palette.previewLabels': 'Подписи',
  'palette.previewLabelColor': 'Цвет подписей',
  'palette.previewCopyRgb': 'Скопировать RGB {rgb}',
  'palette.previewSettings': 'Настройки',
  'palette.pickerArea': 'Насыщенность и яркость',
  'palette.pickerHue': 'Оттенок',
  'palette.pickerHex': 'Значение HEX',
  'palette.pick': 'Пипетка',
  'palette.copyHex': 'Копировать HEX',
  'palette.apply': 'Применить',
  'palette.add': 'Добавить',
  'palette.remove': 'Удалить',
  'palette.lock': 'Заблокировать',
  'palette.unlock': 'Разблокировать',
  'palette.moveLeft': 'Переместить цвет влево',
  'palette.moveRight': 'Переместить цвет вправо',
  'palette.undo': 'Отменить последнее изменение',
  'palette.redo': 'Повторить последнее изменение',
  'palette.editHint':
    'Выберите цвет; нажмите на пустое место в палитре, чтобы снять выбор. Пипетка берёт цвет с изображения; Esc выключает.',
  'palette.pickHint':
    'Пипетка остаётся включённой: коснитесь изображения или ведите палец для каждого свотча; отпускание применяет цвет. Нажмите «Пипетка» ещё раз или Esc, чтобы выключить.',
  'palette.hintLabel': 'Подсказка',
  'palette.swatchCopy': 'Скопировать {hex}',
  'palette.swatchEdit': 'Изменить {hex}',
  'palette.swatchAria': 'Индекс {index}, {hex}',
  'palette.markerAria':
    'Маркер цвета {hex}. Перетащите или используйте стрелки, чтобы изменить.',
  'palette.lockedSuffix': ' (заблокирован)',
  'palette.status': '{name} · {countLabel}',
  'palette.statusInitial': 'PICO-8 · 16 цветов',
  'palette.importedOption': 'Импортировано: {name} · {countLabel}',
  'palette.restoredOption': 'Восстановлено: {name} · {countLabel}',
  'palette.restoredSession': 'Восстановленная сессия',
  'palette.importButton': 'Загрузить файл палитры…',
  'palette.save': 'Сохранить палитру',
  'palette.saveTitle': 'Сохранить палитру',
  'palette.saveText':
    'Текущие цвета сохраняются в этом браузере и появляются в целевых палитрах в режиме сопоставления.',
  'palette.saveName': 'Название',
  'palette.saveNew': 'Сохранить',
  'palette.saveNewAs': 'Сохранить как новую',
  'palette.updateNamed': 'Обновить «{name}»',
  'palette.saveHintLocal':
    'Хранится в этом браузере. Ссылки не включают сохранённые палитры.',
  'palette.saveHintAlready': 'Уже сохранено как «{name}».',
  'palette.saveHintDirty':
    'Цвета отличаются от сохранённой палитры. Обновите её или сохраните новую.',
  'palette.defaultNameCopy': '{name} — копия',
  'palette.defaultNameImage': '{name} — палитра',
  'palette.defaultNameNew': 'Палитра {number}',
  'palette.cancel': 'Отмена',
  'palette.close': 'Закрыть',
  'palette.manageEmpty': 'Сохранённых палитр пока нет.',
  'palette.manageClear': 'Очистить все',
  'palette.manageSaveCurrent': 'Сохранить текущую палитру…',
  'palette.pickerTitle': 'Целевая палитра',
  'palette.pickerText': 'Выберите встроенную палитру или одну из сохранённых.',
  'palette.tabsAria': 'Списки палитр',
  'palette.removeSavedAria': 'Удалить сохранённую палитру {name}',
  'palette.removeSavedTitle': 'Удалить сохранённую палитру?',
  'palette.removeSavedText':
    'Удалить «{name}» из сохранённых палитр? Изображение и текущая палитра останутся.',
  'palette.clearAllTitle': 'Очистить все сохранённые палитры?',
  'palette.clearAllText':
    'Удалить все сохранённые палитры ({count}) из этого браузера? Изображение, текущая палитра и сессия останутся.',
  'palette.clearAllConfirm': 'Очистить все',

  'rail.aria': 'Настройки',
  'rail.palette': 'Палитра',
  'rail.dither': 'Дизеринг',
  'rail.quality': 'Качество',
  'rail.hide': 'Скрыть настройки',
  'rail.show': 'Показать настройки',
  'rail.announce.shown': 'Настройки показаны',
  'rail.announce.hidden': 'Настройки скрыты',
  'rail.previewHint': 'Экспорт всегда использует изображение в полном разрешении.',
  'rail.previewHintResized':
    'Экспорт изменит размер полноразмерного изображения до {width}×{height}.',

  'mode.label': 'Режим',
  'mode.tooltip':
    '«Извлечь» выбирает цвета из этого изображения. «Сопоставить» заменяет каждый пиксель ближайшим цветом фиксированной палитры.',
  'mode.aria': 'Режим палитры',
  'mode.extract': 'Извлечь',
  'mode.map': 'Сопоставить',
  'mode.mapHint':
    'Сопоставление заменяет каждый пиксель ближайшим цветом этой палитры; правая половина предпросмотра показывает результат. Прозрачность появляется только после выбора индекса.',

  'method.label': 'Метод',
  'method.tooltip':
    '«Популярность» оставляет самые частые цвета. Октодерево делит цвета на группы и объединяет близкие, поэтому работает быстрее, но результат может быть грубее. Медианное сечение и Wu делят цветовое пространство и проходят этап уточнения. K-means++ выбирает начальные центры и итеративно уточняет кластеры; обычно это самый медленный и самый гладкий метод.',
  'method.medianCut': 'Медианное сечение',
  'method.popularity': 'Популярность',
  'method.wu': 'Wu (сбалансированный)',
  'method.octree': 'Октодерево (быстро)',
  'method.kmeans': 'K-means++ (макс. качество)',

  'colors.label': 'Цвета',
  'colors.tooltip':
    'Размер палитры от 2 до 256. Если уникальных цветов в изображении меньше, палитра будет короче. Двигайте ползунок для быстрой оценки или введите точное число.',
  'colors.countAria': 'Количество цветов',

  'space.label': 'Рабочее пространство',
  'space.tooltip':
    'Oklab учитывает особенности восприятия, поэтому рекомендуется. sRGB совместим со старыми инструментами и измеряет расстояния в RGB 0–255. «Популярность» и «Октодерево» всегда работают в sRGB.',
  'space.oklab': 'Oklab (рекомендуется)',
  'space.srgb': 'sRGB',

  'resize.enable': 'Изменить размер',
  'resize.tooltip':
    'Изменить размер пикселей перед сопоставлением. Задайте ширину или высоту; вторая сторона сохранит пропорции исходника. Area усредняет пиксели; Nearest сохраняет точные пиксели для пиксель-арта. Без увеличения и обрезки.',
  'resize.width': 'Ширина',
  'resize.height': 'Высота',
  'resize.kernel': 'Метод',
  'resize.kernelArea': 'Area (сглаживание)',
  'resize.kernelNearest': 'Nearest (пиксель-арт)',
  'resize.palette': 'Палитра из',
  'resize.paletteOutput': 'Выходного размера',
  'resize.paletteOriginal': 'Исходного изображения',
  'resize.maxHint': 'До {width}×{height}.',
  'resize.paletteLocked': 'Источник палитры фиксирован, пока вы редактируете цвета.',
  'targetPalette.label': 'Целевая палитра',
  'targetPalette.tooltip':
    'Откройте выбор палитры, чтобы указать встроенную палитру или одну из сохранённых. «Загрузить файл палитры» добавляет свои .hex, .gpl, .pal, .ase, .json или индексированную PNG-полосу и сохраняет её здесь.',
  'targetPalette.builtinGroup': 'Встроенные',
  'targetPalette.savedGroup': 'Мои палитры',
  'targetPalette.chooseAria': 'Целевая палитра: {name} · {countLabel}. Выбрать палитру.',

  'transparent.label': 'Прозрачный индекс',
  'transparent.tooltip':
    'Какой цвет палитры делать полностью прозрачным в предпросмотре, индексированном PNG и полосе. По умолчанию «Нет»: в предпросмотре все цвета палитры остаются видимыми; если в изображении есть прозрачность, индексированный экспорт сам зарезервирует самый малоиспользуемый цвет и сообщит об этом в результате.',
  'transparent.none': 'Нет',

  'alpha.label': 'Порог альфы',
  'alpha.tooltip':
    'Пиксели с альфой ниже порога становятся прозрачными в предпросмотре и индексированном PNG, если задан прозрачный индекс. В индексированных PNG прозрачность только бинарная; уменьшенный PNG сохраняет исходную альфу.',

  'dither.method': 'Метод',
  'dither.tooltip':
    '«Нет» — каждый пиксель получает ближайший цвет палитры. Диффузия ошибки переносит ошибку цвета на соседние пиксели, поэтому переходы выглядят плавнее. Байер и синий шум выбирают между двумя ближайшими цветами по регулярному или случайному узору, создавая зернистость. В Oklab узор сохраняет перцептивную светлоту; линейная яркость может отличаться.',
  'dither.none': 'Нет',
  'dither.floydSteinberg': 'Floyd–Steinberg',
  'dither.atkinson': 'Atkinson',
  'dither.stucki': 'Stucki',
  'dither.jarvis': 'Jarvis',
  'dither.burkes': 'Burkes',
  'dither.sierra': 'Sierra',
  'dither.bayer2': 'Bayer 2×2',
  'dither.bayer4': 'Bayer 4×4',
  'dither.bayer8': 'Bayer 8×8',
  'dither.blueNoise': 'Синий шум',
  'dither.strength': 'Сила',
  'dither.strengthTooltip':
    'Задаёт силу дизеринга. 0% — обычное сопоставление с ближайшим цветом; 100% — дизеринг применяется полностью.',
  'dither.serpentine': 'Змеевидный проход',
  'dither.serpentineTooltip':
    'Сканирование идёт слева направо, затем справа налево, чтобы диффузия ошибки не оставляла вертикальных полос. Только для диффузии ошибки.',
  'dither.edgeStop': 'Защита контуров',
  'dither.edgeStopTooltip':
    'Не даёт диффузии ошибки размывать сильные границы, поэтому контуры остаются чёткими. Только для диффузии ошибки.',
  'dither.note':
    'Змеевидный проход и защита контуров применяются только к диффузии ошибки.',

  'quality.run': 'Измерить качество',
  'quality.statusInitial': 'Сравнивает предпросмотр с исходником по CIEDE2000.',
  'quality.statusMeasuring': 'Измерение CIEDE2000…',
  'quality.statusMeasured': 'Проверено {countLabel} в предпросмотре.',
  'quality.statusFailed': 'Измерение не удалось. Попробуйте ещё раз.',
  'quality.mean': 'Среднее ΔE00',
  'quality.p95': 'p95 ΔE00',
  'quality.max': 'Макс. ΔE00',
  'quality.showMap': 'Показать карту ошибок',
  'quality.mapTooltip':
    'Рисует тепловую карту CIEDE2000 на правой половине холста: тёмно-синий — 0, красный — 20 и больше. Нумерованные маркеры указывают на худшие пиксели из списка ниже. Полностью прозрачные пиксели в любом из изображений пропускаются.',
  'quality.worst': 'Худшие пиксели',

  'status.ms': '{value} мс',
  'status.source': 'размер',
  'status.output': 'выход',
  'status.preview': 'превью',
  'status.unique': 'уникальных цветов',
  'status.extract': 'на извлечение',
  'status.map': 'на сопоставление',
  'status.file': 'файл',
  'status.warning': 'Внимание',
  'status.fullyTransparent':
    'полностью прозрачное изображение · нет палитры для экспорта',
  'status.processing': 'Обработка…',
  'status.extractingPalette': 'Извлечение палитры…',
  'status.processingPreview': 'Обработка предпросмотра…',
  'status.decoding': 'Декодирование изображения…',
  'status.error': 'Ошибка',
  'status.workerError': 'Ошибка фоновой обработки',
  'status.exportFailedValidation': 'Экспорт не прошёл проверку',
  'status.validatedReady': 'Проверка пройдена: {detail} — ссылка для сохранения готова',
  'status.validationFailed': 'Проверка палитры не пройдена',
  'status.buildingStrip': 'Создание и проверка полосы палитры…',
  'status.encodingReduced': 'Кодирование уменьшенного RGBA PNG…',
  'status.encodingIndexed': 'Кодирование и проверка индексированного PNG…',
  'status.savedSessionCouldNotClear': 'Не удалось удалить сохранённую сессию',
  'status.sessionRestoreFailed': 'Не удалось восстановить сохранённую сессию',
  'status.couldNotReadImage': 'Не удалось прочитать изображение',
  'status.progressStrip': 'Создание полосы палитры…',
  'status.progressIndex': 'Кодирование индексированного PNG…',
  'status.progressEncode': 'Кодирование уменьшенного PNG…',
  'status.progressPaletteFile': 'Подготовка файла палитры…',
  'status.unknownValidationError': 'неизвестная ошибка проверки',

  'unit.colors.one': 'цвет',
  'unit.colors.few': 'цвета',
  'unit.colors.many': 'цветов',
  'unit.colors.other': 'цвета',
  'count.colors.one': '{count} цвет',
  'count.colors.few': '{count} цвета',
  'count.colors.many': '{count} цветов',
  'count.colors.other': '{count} цвета',
  'count.pixels.one': '{count} пиксель',
  'count.pixels.few': '{count} пикселя',
  'count.pixels.many': '{count} пикселей',
  'count.pixels.other': '{count} пикселя',
  'count.hexValues.one': '{count} HEX-значение',
  'count.hexValues.few': '{count} HEX-значения',
  'count.hexValues.many': '{count} HEX-значений',
  'count.hexValues.other': '{count} HEX-значения',

  'session.saved': 'Сохранено локально.',
  'session.cleared': 'Сохранённая сессия удалена.',
  'session.forget': 'Удалить сохранённую сессию',
  'settings.reset': 'Сбросить настройки',
  'settings.resetTitle': 'Сбросить настройки к базовым?',
  'settings.resetText':
    'Переключает в режим извлечения с базовыми настройками, очищает дизеринг, изменение размера, альфу и сортировку и заново извлекает палитру. Изображение и сохранённые палитры остаются. Правки палитры, блокировки, маркеры пипетки и история отмен очищаются.',
  'settings.resetCancel': 'Отмена',
  'settings.resetConfirm': 'Сбросить настройки',
  'toast.settingsReset': 'Настройки сброшены к базовым.',
  'session.forgetTitle': 'Удалить сохранённую сессию?',
  'session.forgetText':
    'Из этого браузера будут удалены сохранённые изображение, настройки, текущая палитра и история отмены. Сохранённые палитры останутся. Уже сохранённые файлы не затрагиваются.',
  'session.cancel': 'Отмена',
  'session.forgetConfirm': 'Удалить',

  'replace.title': 'Заменить текущее изображение?',
  'replace.text':
    'Новое изображение сбросит текущую палитру, правки и историю отмены. Уже сохранённые файлы не затрагиваются.',
  'replace.cancel': 'Оставить текущее',
  'replace.confirm': 'Заменить изображение',

  'footer.local': 'Работает локально. Файлы не отправляются, аккаунт не нужен, отслеживания нет.',
  'footer.github': 'Репозиторий GitHub',
  'footer.linksAria': 'Ссылки проекта',

  'help.title': 'Справка',
  'help.openAria': 'Открыть справку',
  'help.closeAria': 'Закрыть справку',
  'help.intro':
    'Загрузите изображение, извлеките палитру или выберите фиксированную, затем экспортируйте проверенный индексированный PNG, полосу палитры, файл палитры или уменьшенный PNG. Всё работает в этом браузере.',
  'help.howTitle': 'Как это работает',
  'help.howResize':
    'Изображение декодируется и, если включён «Изменить размер», уменьшается до целевого размера.',
  'help.how1': 'Строится цветовая гистограмма с 5 битами на канал и весом по альфе.',
  'help.how2':
    'Цвета извлекаются или берутся из фиксированной палитры, затем каждый пиксель получает ближайший цвет.',
  'help.how3':
    'При необходимости включается дизеринг; без него остаётся обычное сопоставление с ближайшим цветом.',
  'help.how4': 'Файл кодируется, декодируется и проверяется перед сохранением.',
  'help.extractTitle': 'Извлечение палитры',
  'help.extractLead':
    'В режиме «Извлечь» метод определяет компромисс между скоростью, цветовым балансом и плавностью.',
  'help.extractP1':
    '«Цвета» задаёт размер палитры от 2 до 256; цветов может вернуться меньше, если в изображении их меньше. Альфа задаёт вес пикселя, полностью прозрачные пиксели игнорируются.',
  'help.extractP2':
    'Рекомендуется Oklab; sRGB совместим со старыми инструментами. Median cut и Wu добавляют два прохода уточнения.',
  'help.extractPopularity': 'Популярность',
  'help.extractPopularityText':
    'оставляет самые частые цвета; лучше всего для плоской графики и пиксель-арта.',
  'help.extractMedian': 'Медианное сечение',
  'help.extractMedianText':
    'делит цветовое пространство по взвешенной ошибке и уточняет блоки.',
  'help.extractWu': 'Wu (сбалансированный)',
  'help.extractWuText':
    'делит по цветовым моментам; сбалансированный выбор для фотографий.',
  'help.extractOctree': 'Октодерево (быстро)',
  'help.extractOctreeText': 'быстро объединяет цветовые узлы; качество ниже.',
  'help.extractKmeans': 'K-means++ (максимальное качество)',
  'help.extractKmeansText':
    'итеративно уточняет кластеры ради самой плавной палитры; обычно самый медленный.',
  'help.resizeTitle': 'Изменение размера выхода',
  'help.resizeLead': '«Изменить размер» задаёт размер экспорта до сопоставления.',
  'help.resizeSizeLabel': 'Размер',
  'help.resizeSize':
    'Включите его в режиме «Извлечь» и измените ширину или высоту; вторая сторона считается из пропорций исходника. Результат не увеличивается больше исходника и не обрезается. Обе половины холста, пипетка и качество используют уменьшенное изображение. Смена размера сохраняет текущий масштаб и положение.',
  'help.resizeKernel':
    'Area усредняет перекрывающиеся пиксели исходника с весом по альфе и включён по умолчанию. Nearest сохраняет точные пиксели для пиксель-арта.',
  'help.resizePalette':
    '«Выходного размера» включён по умолчанию. «Исходного изображения» сохраняет палитру исходника и блокируется, пока редактируются цвета палитры.',
  'help.resizeExport':
    'Цель больше 4 194 304 пикселей уменьшается только для предпросмотра и холста. Экспорт заново декодирует полное изображение, применяет точный размер, проверяет его и предупреждает с исходным и целевым размером.',
  'help.resizeWhere':
    'Ссылка и сессия хранят опорную сторону, значение, ядро и источник палитры.',
  'help.mapTitle': 'Сопоставление с палитрой',
  'help.mapLead': 'Сопоставление заменяет цвета, а не добавляет их.',
  'help.source': 'Источник',
  'help.result': 'Результат',
  'help.mapP1':
    'Каждый пиксель получает ближайший цвет палитры в рабочем пространстве; при точном равенстве выбирается меньший индекс.',
  'help.mapCompare':
    'Перетащите разделитель или нажмите O. При включённом изменении размера источник — уменьшенное изображение.',
  'help.mapP2':
    'Дизеринг распределяет ошибку по соседним пикселям, поэтому небольшие участки могут имитировать цвета, которых в палитре нет.',
  'help.mapP3':
    'Оставьте прозрачный индекс «Нет», чтобы все цвета были видны; выбранный индекс убирает все пиксели с этим цветом.',
  'help.savedTitle': 'Сохранённые палитры',
  'help.savedP1':
    '«Загрузить файл палитры» сохраняет цвета в этом браузере в разделе «Мои палитры». Кнопка сохранения в полосе палитры записывает текущие цвета, включая правки из режима извлечения.',
  'help.savedP2':
    'Отредактированную сохранённую палитру можно обновить или сохранить как новую копию. Блокировки, маркеры пипетки и история отмен не входят в сохранённую палитру.',
  'help.savedP3':
    'Сохранённые палитры остаются в этом браузере: ссылка их не переносит, а «Удалить сохранённую сессию» их не удаляет. В «Целевой палитре» есть вкладки «Встроенные» и «Мои палитры»; в «Моих палитрах» можно удалить одну или очистить все.',
  'help.orderTitle': 'Порядок палитры и предпросмотр',
  'help.orderLead': 'Порядок экспорта меняется, набор цветов — нет.',
  'help.sortTitle': 'Сортировка',
  'help.orderP1': 'Сортировка меняет индексы экспорта и список HEX, но не набор цветов.',
  'help.orderP2':
    'Индексированный PNG сохраняет видимые цвета, но переписывает PLTE и индексную карту; прозрачный индекс следует за своим цветом, а при точном равенстве выбирается меньший индекс.',
  'help.orderP3':
    'Нажмите на пустое место в палитре или Esc, чтобы снять выбор; без выбора пипетка заполняет HEX для «Добавить».',
  'help.hueLead': 'Порядок по тону',
  'help.hueP1':
    'Близкие тона собираются в полосы, и каждая полоса сортируется по светлоте. «Тон · группами» сохраняет строгий градиент. «Тон · по восприятию» может развернуть полосу, чтобы соседние полосы стыковались ближайшими концами.',
  'help.hueP2':
    'Кнопка направления переключает оба режима «Тон» и «Светлоту» между тёмным → светлым и светлым → тёмным.',
  'help.perceptualLead': 'Порядки по восприятию',
  'help.perceptualP1':
    'Сравнение идёт по Delta E (CIEDE2000); меняются только порядок и индексы экспорта. Направление фиксированное, поэтому кнопка направления недоступна.',
  'help.previewTitle': 'Предпросмотр',
  'help.orderP4':
    'Кнопка предпросмотра открывает палитру на весь экран на нейтральном фоне; два серых оттенка и любой свой цвет запоминаются.',
  'help.orderP5':
    '«В ряд» оставляет одну полосу, «В столбец» ставит по цвету в строку, а «Сетка» переносит палитру с выбранным или автоматическим числом колонок. Под каждым цветом можно показать подписи HEX и RGB. Предпросмотр не меняет экспорт.',
  'help.perceptualSmooth': 'Плавно',
  'help.perceptualSmoothText': 'сохраняет переход от тёмного к светлому и убирает локальные скачки.',
  'help.perceptualPath': 'Цветовой путь',
  'help.perceptualPathText': 'идёт по ближайшим цветам от самого тёмного к самому светлому.',
  'help.perceptualFlow': 'Поток',
  'help.perceptualFlowText':
    'делает соседние цвета максимально близкими, не закрепляя концы.',
  'help.markersLead': 'Выбранные пипеткой цвета',
  'help.markersP1':
    'Маркеры остаются на изображении, пока включён режим редактирования. Перетащите маркер или выделите его и используйте стрелки; Esc отменяет перетаскивание.',
  'help.markersP2':
    'У извлечённых и импортированных цветов маркера нет, пока вы не возьмёте цвет пипеткой. Маркеры сохраняются в сессии и не попадают в экспорт.',
  'help.markersP3':
    'Цвет, который уже есть в палитре, не добавляется дважды: существующая ячейка выбирается и подсвечивается.',
  'help.qualityTitle': 'Качество',
  'help.qualityLead': 'Чем ниже ΔE00, тем ближе предпросмотр к исходному изображению.',
  'help.qualityP1':
    'Среднее, p95 и максимум оценивают ошибку CIEDE2000 между предпросмотром и исходником, из которого он получен; при включённом изменении размера это уменьшенный исходник.',
  'help.qualityP2':
    '«Показать карту ошибок» рисует тепловую карту на правой половине холста — от тёмно-синего при 0 до красного при 20+, — а нумерованные маркеры указывают на худшие пиксели из списка ниже.',
  'help.qualityP3':
    'Прозрачные пиксели пропускаются; контраст не проверяется. Дизеринг намеренно повышает ΔE00 отдельных пикселей: узор меняет точность пикселя на средний тон.',
  'help.urlTitle': 'Настройки в ссылке',
  'help.urlLead': 'В ссылке (после #) хранятся только настройки.',
  'help.urlP1': 'Режим, метод, число цветов, рабочее пространство и встроенная палитра.',
  'help.urlP2': 'Метод дизеринга, сила, змеевидный проход и защита контуров.',
  'help.urlP3': 'Порог альфы, сортировка и прозрачный индекс.',
  'help.urlP4': 'Изменение размера: опорная сторона, значение, ядро и источник палитры.',
  'help.urlP5':
    'Изображение, правки палитры, блокировки и результаты качества туда не попадают.',
  'help.sessionTitle': 'Сохранённая сессия',
  'help.sessionLead': 'Последняя сессия хранится в этом браузере.',
  'help.sessionP1':
    'В IndexedDB сохраняются изображение, настройки (включая изменение размера), палитра, блокировки, порядок, выбор, маркеры, режим редактирования и история отмены.',
  'help.sessionP2':
    'Ссылка с другими настройками имеет приоритет и извлекает палитру заново.',
  'help.sessionP3':
    '«Удалить сохранённую сессию» в нижнем колонтитуле удаляет сохранённую копию; сохранённые палитры остаются.',
  'help.sessionP4':
    '«Сбросить настройки» в нижнем колонтитуле возвращает все настройки к базовым, заново извлекает палитру и сохраняет изображение и сохранённые палитры; правки палитры, маркеры и история отмен очищаются после подтверждения.',
  'help.shortcutsTitle': 'Сочетания клавиш',
  'help.key': 'Клавиша или жест',
  'help.keyPinch': 'Щипок',
  'help.keyDrag': 'Перетаскивание',
  'help.or': 'или',
  'help.action': 'Действие',
  'help.fit': 'Вписать изображение',
  'help.zoom100': 'Масштаб 100%',
  'help.pinch': 'Масштабирование жестом на сенсорном экране',
  'help.drag': 'Перемещение изображения',
  'help.original': 'Показать или скрыть оригинал',
  'help.errorMap': 'Переключить карту ошибок',
  'help.theme': 'Сменить тему',
  'help.undo': 'Отменить последнее изменение палитры или настроек',
  'help.redo': 'Повторить последнее изменение палитры или настроек',
  'help.toggleDrawer': 'Открыть или закрыть эту справку',
  'help.esc': 'Закрыть подсказку или справку; выйти из режима пипетки',
  'help.shortcutScope':
    'Одиночные клавиши не работают, пока в фокусе текстовое поле или список, но справка всё равно открывается с любого другого контрола; Ctrl/Cmd+Z и Ctrl/Cmd+Y отменяют и повторяют изменения вне текстовых полей. F, O, E, T и 1 работают по позиции клавиши, поэтому срабатывают и на русской раскладке.',
  'help.referencesTitle': 'Источники',
  'help.referencesP':
    'Статьи и спецификации об извлечении палитры, дизеринге, цветовых расчётах и экспорте. Ссылки открываются только по нажатию.',
  'help.creditsTitle': 'Авторы и лицензии',

  'references.group.extraction': 'Извлечение палитры',
  'references.group.ordering': 'Сортировка палитры',
  'references.group.dithering': 'Дизеринг и растрирование',
  'references.group.color': 'Цветовые расчёты и экспорт',
  'references.printNote': ' · печатное издание',

  'credits.code.label': 'Код приложения',
  'credits.code.text':
    'Оригинальная реализация, GPL-3.0-only. Сторонний исходный код не включён.',
  'credits.code.link': 'Читать GPL-3.0',
  'credits.font.label': 'Шрифт Inter',
  'credits.font.text':
    'Вариативный шрифт размещён вместе с сайтом под SIL Open Font License 1.1. Без CDN и сетевых запросов шрифта.',
  'credits.font.link': 'Читать OFL.txt',
  'credits.algorithms.label': 'Алгоритмы',
  'credits.algorithms.text':
    'Реализации оригинальны и следуют опубликованным методам, указанным выше. Статьи только цитируются, не распространяются.',
  'credits.palettes.label': 'Встроенные палитры',
  'credits.palettes.text':
    'Фактические цвета документированных аппаратных палитр и палитр сообществ. Названия и товарные знаки принадлежат их владельцам; проект с ними не связан.',
  'credits.blue-noise.label': 'Маска синего шума',
  'credits.blue-noise.text':
    'Создаётся локально скриптом tools/gen-blue-noise.mjs методом void-and-cluster. Сторонние маски дизеринга не распространяются.',
  'credits.design.label': 'Визуальный дизайн',
  'credits.design.text':
    'Оригинальные CSS, SVG и вёрстка, вдохновлённые публичной дизайн-системой Blender. Код, логотип, файлы тем и графика Blender не включены.',

  'toast.workerFailed': 'Фоновая обработка завершилась с ошибкой. Перезагрузите страницу.',
  'toast.fullyTransparent':
    'Изображение полностью прозрачное, палитру построить нельзя. Попробуйте другое изображение или фиксированную палитру.',
  'toast.exportFailedValidation': 'Экспорт не прошёл проверку: {detail}',
  'toast.validatedDownload': 'Проверка пройдена. Нажмите «Сохранить», чтобы скачать.',
  'toast.processingFailed': 'Обработка не удалась',
  'toast.undo': 'Последнее изменение отменено',
  'toast.redo': 'Последнее изменение повторено',
  'toast.pickOutside': 'Нажмите на видимую часть изображения',
  'toast.pickTransparent': 'Этот пиксель прозрачный',
  'toast.picked': 'Выбран {hex}. Нажмите «Добавить», чтобы включить его в палитру.',
  'toast.enterHex': 'Сначала введите HEX-цвет',
  'toast.colorUpdated': 'Цвет палитры обновлён',
  'toast.colorAdded': 'Добавлен {hex}',
  'toast.duplicateRevealed': '{hex} уже есть в палитре, позиция {position}. Цвет выбран.',
  'toast.colorRemoved': 'Удалён {hex}',
  'toast.locked': 'Заблокирован {hex}',
  'toast.unlocked': 'Разблокирован {hex}',
  'toast.movedLeft': '{hex} перемещён влево',
  'toast.movedRight': '{hex} перемещён вправо',
  'toast.movedTo': '{hex} перемещён на позицию {position}',
  'toast.copiedHex': 'Скопирован {hex}',
  'toast.copiedRgb': 'Скопировано RGB {rgb}',
  'toast.copiedHexValues': 'Скопировано {countLabel}',
  'toast.copiedFile': 'Файл {name} скопирован в буфер обмена',
  'toast.copyFileUnavailable': 'Не удалось скопировать {name}. Используйте «Сохранить».',
  'toast.clipboardUnavailable': 'Буфер обмена недоступен',
  'toast.paletteFileReady': 'Файл палитры готов. Нажмите «Сохранить».',
  'toast.paletteBuildFailed': 'Не удалось создать файл палитры: {detail}',
  'toast.paletteValidationFailed': 'Проверка палитры не пройдена: {detail}',
  'toast.paletteLoaded': 'Загружено: {name} · {countLabel}',
  'toast.paletteLoadedSaved': 'Загружено и сохранено: {name} · {countLabel}',
  'toast.paletteLoadedUnsaved':
    'Загружено {name} для этой сессии, но сохранить не удалось: {detail}',
  'toast.paletteSaved': 'Сохранено: {name} · {countLabel}',
  'toast.paletteUpdated': 'Обновлено: {name} · {countLabel}',
  'toast.paletteAlreadySaved': 'Уже сохранено как {name}',
  'toast.paletteRemoved': 'Удалено: {name}',
  'toast.savedPalettesCleared': 'Сохранённые палитры очищены.',
  'toast.paletteLibraryReadFailed':
    'Не удалось прочитать сохранённые палитры, они проигнорированы: {detail}',
  'toast.sessionUnavailable': 'Сохранённая сессия недоступна: {detail}',
  'toast.sessionRestoreFailed':
    'Не удалось восстановить сохранённое изображение. Загрузите его снова.',
  'toast.sessionResetFailed': 'Не удалось сбросить сохранённую сессию: {detail}',
  'toast.sessionSaveFailed': 'Не удалось сохранить сессию локально: {detail}',
  'toast.sessionCleared': 'Сохранённая сессия удалена.',
  'toast.sessionClearFailed': 'Не удалось удалить сохранённую сессию: {detail}',

  'error.notImage':
    'Этот файл не является изображением. Используйте PNG, JPEG, WebP, GIF, BMP или AVIF.',
  'error.fileTooLarge': 'Файл больше 64 МиБ. Используйте изображение меньшего размера.',
  'error.invalidDimensions': 'У изображения недопустимые размеры.',
  'error.imageTooLarge':
    'Изображение {width}×{height} ({mp} МП). Предел — 16,7 МП. Сначала уменьшите его.',
  'error.createImageBitmapMissing':
    'Браузер не может декодировать изображения (нет createImageBitmap).',
  'error.canvasUnavailable': 'Canvas 2D недоступен.',
  'error.imageDecode':
    'Не удалось декодировать изображение. Попробуйте PNG, JPEG, WebP, GIF, BMP или AVIF.',
  'error.hexInvalid': 'Недопустимый HEX-цвет: {hex}',
  'error.paletteFull': 'Палитра ограничена 256 цветами.',
  'error.paletteEntryMissing': 'Этого цвета нет в палитре.',
  'error.lockedRemove': 'Заблокированный цвет нельзя удалить.',
  'error.paletteKeepOne': 'В палитре должен остаться хотя бы один цвет.',
  'error.lockedMove': 'Заблокированный цвет нельзя переместить.',
  'error.lockedBlock': 'Заблокированный цвет мешает перемещению.',
  'error.duplicateColor': 'Этот цвет уже есть в палитре.',
  'error.paletteEmpty': 'Палитра не должна быть пустой.',
  'error.palettePngBytes': 'В PNG-файле палитры отсутствуют данные.',
  'error.paletteTextMissing': 'В файле палитры отсутствует текст.',
  'error.palettePngShape':
    'PNG-палитра должна иметь высоту или ширину ровно 1 пиксель.',
  'error.palettePngCount': 'PNG-палитра должна содержать от 1 до 256 цветов.',
  'error.paletteCount': 'Палитра должна содержать от 1 до 256 цветов.',
  'error.paletteChannel': 'Палитра содержит недопустимый цветовой канал.',
  'error.savedNameEmpty': 'Введите название палитры.',
  'error.savedNameLong': 'Название палитры ограничено 60 символами.',
  'error.savedNameBuiltin': 'Это название уже занято встроенной палитрой.',
  'error.savedNameDuplicate': 'Сохранённая палитра с таким названием уже есть.',
  'error.savedLimit':
    'Список сохранённых палитр заполнен (64). Удалите одну, прежде чем сохранять новую.',
  'error.savedInvalid': 'Не удалось прочитать данные сохранённых палитр.',
  'error.savedStorageUnavailable':
    'Хранилище сохранённых палитр недоступно в этом браузере.',
  'error.savedStorageFull': 'Хранилище сохранённых палитр заполнено.',
  'error.savedMissing': 'Этой сохранённой палитры больше нет.',
  'error.savedColorsExist': 'Эти цвета уже сохранены как другая палитра.',
  'error.savedColorInvalid': 'Палитра содержит недопустимый сохранённый цвет.',
  'error.gplHeader': 'Это не палитра GIMP (нет заголовка «GIMP Palette»).',
  'error.gplColor': 'Недопустимый цвет GPL: {line}',
  'error.jsonInvalid': 'Недопустимый JSON палитры.',
  'error.jsonFormat': 'Неподдерживаемый формат JSON палитры: {format}',
  'error.jsonVersion': 'Неподдерживаемая версия JSON палитры: {version}',
  'error.jsonEntries': 'В JSON палитры отсутствует список цветов.',
  'error.jsonEntry': 'Недопустимая запись палитры.',
  'error.jsonRgb': 'Недопустимая RGB(A)-запись палитры.',
  'error.jsonColor': 'Запись палитры должна содержать hex или rgb.',
  'error.jascHeader': 'Это не палитра JASC (нет JASC-PAL).',
  'error.jascVersion': 'Неподдерживаемая версия JASC: {version}',
  'error.jascCount': 'Недопустимое число цветов JASC.',
  'error.jascMissing': 'Отсутствует цвет JASC {index}.',
  'error.jascColor': 'Недопустимый цвет JASC: {line}',
  'error.pngSignatureShort': 'Это не PNG: файл слишком короткий.',
  'error.pngSignature': 'Это не PNG: неверная подпись.',
  'error.pngDimensions': 'PNG имеет недопустимые размеры.',
  'error.pngInterlaced': 'Чересстрочный PNG не поддерживается.',
  'error.png16Bit': '16-битный PNG не поддерживается.',
  'error.pngIhdr': 'В PNG отсутствует корректный IHDR.',
  'error.pngIdat': 'В PNG нет данных IDAT.',
  'error.pngTruncated': 'Блок PNG обрезан.',
  'error.pngCrc': 'Несовпадение CRC в блоке PNG {type}.',
  'error.pngPlte': 'В индексированном PNG отсутствует PLTE.',
  'error.pngIndex': 'Индекс палитры PNG вне диапазона.',
  'error.unknown': 'Неизвестная ошибка.',

  'validation.exact': 'точно',
  'validation.paletteCompliant': 'соответствует палитре',
  'validation.indexed': '{bits}-битный индексированный',
  'validation.pixelNotMatchPalette': 'Пиксель {index} не соответствует палитре.',
  'validation.pixelOutsidePalette': 'Пиксель {index} вне палитры.',
  'validation.pixelAlphaMismatch':
    'Альфа пикселя {index} не совпадает с индексной картой.',
  'validation.pixelIndexMismatch':
    'Пиксель {index} не совпадает с индексной картой.',
  'validation.pixelReducedMismatch':
    'Пиксель {index} не совпадает с уменьшенным изображением.',
  'validation.decodedSize':
    'Декодировано {width}×{height}, ожидалось {expectedWidth}×{expectedHeight}.',
  'validation.emptyDecoded': 'Декодированное изображение пустое.',
  'validation.indexedDimensions': 'Размеры индексированного PNG не совпадают.',
  'validation.paletteColorsRoundTrip': '{countLabel} · .{format} · RGB точно',
  'validation.paletteAlphaNote': '; альфа не сохраняется в GPL',
  'validation.paletteCountMismatch': 'Прочитано {read}, ожидалось {expected}.',
  'validation.paletteColorMismatch': 'Цвет {index} не прошёл обратное преобразование.',
};
