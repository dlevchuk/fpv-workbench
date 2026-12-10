# Android — локальні дані та файли

Android-застосунок використовує ті самі React-екрани, parser Betaflight та моделі даних, що й вебверсія. Capacitor пакує `dist-android/` усередину APK; `server.url` не використовується. Локальні екрани й калькулятор працюють без вебсайту; погоді потрібна мережа.

Поточна тестова версія: **0.3.0**, app ID `com.dlevchuk.fpvworkbench`. Capacitor 8, Android 8.0+ (API 26), compile/target SDK 36, Java 21.

## Постійне сховище

На Android кабінет та збережені місця польотів зберігаються в приватній SQLite-базі `fpv-workbench.db`. Невеликий власний Capacitor bridge використовує стандартний Android SQLiteOpenHelper. Кожний документ зберігається як JSON; формат кабінету version 2, CLI, дати та примітки залишаються сумісними з web. Ліміт документа — 10 MiB.

Запис виконується в SQLite-транзакції з перевіркою попереднього значення. Застарілий запис відхиляється; успіх UI показується лише після завершення транзакції. Помилки читання, переповнення чи пошкоджені дані не запускають автоматичного очищення. Під час запису редактор не приймає нові зміни, а Back не закриває форму.

Якщо native-документа ще немає, застосунок перевіряє дані попереднього WebView-preview та копіює їх у SQLite. Джерело не видаляється. Якщо SQLite вже містить дані, застаріла WebView-копія не замінює їх. Деморежиму в Android немає: `?demo=1` ігнорується, перемикачі приховані, вигадані демонстраційні записи виключені зі збірки. У вебверсії демо збережено.

SQLite переживає перезапуск застосунку. Очищення даних Android або видалення застосунку видаляє базу. Web і Android не синхронізуються; перенесення виконується через JSON-експорт/імпорт. Видимі моделі даних та їхня історія не змінені.

## Файли та «Поділитися»

- **Відновити з копії** відкриває Android Storage Access Framework; JSON перевіряється перед підтвердженням повної заміни кабінету. Скасування чи помилка не змінюють дані.
- **Імпортувати CLI з файлу** читає UTF-8 файл через системний picker. Ліміт CLI — 512 KiB, кабінету — 10 MiB. Некоректний UTF-8 та завеликі файли відхиляються. Зберігаються BOM, оригінальні CRLF/LF та Unicode; textarea може відображати LF, але незмінений імпорт експортується оригінальним текстом.
- **Експорт кабінету / CLI** відкриває системний діалог створення документа: користувач сам вибирає місце збереження. Файли поза sandbox залишаються після видалення застосунку.
- **Поділитися кабінетом / CLI** відкриває Android Sharesheet. Експорт готується у приватному cache, доступ на читання надається лише обраному файлу через FileProvider. Текст не надсилається на сервер автоматично.

Широких дозволів на файлову систему немає. FileProvider обмежений папкою cache `exports/`; старі share-файли прибираються під час наступного поширення після 24 годин. Для очікування системного save-picker великий вміст тимчасово зберігається у приватному cache, а не в Bundle стану Android. Cache-файли не є резервними копіями кабінету.

У вебверсії збережено браузерний file input і download. Native-операції мають власні обробники помилок; скасування діалогу є звичайним результатом, а не помилкою.

![Native cabinet storage and file actions: browser bridge test](images/android-native-data.png)

## Геолокація

Плагін `@capacitor/geolocation` запитується лише кнопкою **Визначити моє місце**. Для погоди достатньо приблизної позиції: оголошено та запитується тільки `ACCESS_COARSE_LOCATION`. Фонової геолокації й watchPosition немає. При відмові, вимкненій службі чи недоступному визначенні місця залишаються пошук населеного пункту та ручні координати. Поточна позиція передається Open-Meteo для прогнозу; до SQLite вона потрапляє лише після **Зберегти місце**.

## Навігація та системні панелі

Темний інтерфейс має нижню навігацію: Дрони, Інструменти, Налаштування. Native Back повертає CLI → картка → реєстр, інструмент → список інструментів → реєстр; на головному екрані згортає застосунок. Відкриті редактори підтверджують відмову від незбережених даних.

Capacitor `SystemBars.insetsHandling=css` передає відступи статус-бара, нижньої системної панелі та вирізу екрана. Вони застосовуються один раз на зовнішній оболонці для кнопкової навігації й жестів; старі WebView з native padding не отримують подвійних відступів. Нижня навігація залишається доступною при зміні висоти екрана.

![Android tools preview: browser smoke test with mocked native bridge](images/android-preview.png)

## Перевірки та тестова збірка

У PR CI виконує:

- unit-тести TypeScript і production-збірку;
- browser smoke-тести desktop/mobile: SQLite bridge, міграція, помилки запису, імпорт/експорт, точність CLI, відсутність Android-демо, permission denial, збережені місця та safe area;
- Android `:app:assembleDebug`, `:app:lintDebug`, JVM-тести UTF-8, лімітів файлів та безпечних назв.

Теги `v*`, ручний і щотижневий запуск додатково виконують тести на Android-емуляторі API 35: реєстрація native-плагінів, SQLite після повторного відкриття бази, атомарне відхилення застарілого запису та збереження інших документів при помилці.

У цих повних запусках CI також створює **fpv-workbench-preview-signed** зі сталим окремим preview-підписом та перевіряє його через `apksigner`. Ключ PKCS12 і пароль передаються з GitHub Secrets тільки кроку підпису; тимчасова копія ключа видаляється. PR не отримують ключ підпису та не запускають емулятор. Для змін native-функцій перед merge запустіть повний CI вручну на гілці PR. Push у `main` з новою версією запускає повні перевірки та автоматичний Release; для вже випущеної версії залишаються тільки web-перевірки. Ключ має локальну приватну резервну копію поза репозиторієм. Це debuggable тестова збірка, не production release.

На одноразовому емуляторі CI встановлює справжній опублікований APK 0.3.0, завантажений із Releases і перевірений за зафіксованим SHA-256. Далі записує вигаданий кабінет із CLI/Unicode/CRLF, приміткою, польотом та місцем й оновлює його поточним підписаним APK через `adb install -r`. Перевіряються видимий профіль та точні значення SQLite, включно з pre-migration backup. Між встановленнями дані не очищаються. Скрипт відмовляється працювати поза CI або на фізичному пристрої.

Завантажте артефакт **fpv-workbench-preview-signed** з успішного повного Actions run; APK доступний 7 днів. Для встановлення потрібен дозвіл на встановлення APK з відповідного джерела. Наступні preview з тим самим ключем підтримують оновлення поверх попередніх. Старі debug APK мають інший підпис: перед будь-яким перевстановленням збережіть JSON-експорт; видалення застосунку стирає приватні дані.

Browser bridge-тести та емулятор не замінюють перевірку конкретного телефона, його DocumentsProvider, меню Share й геолокаційних служб. Ці ручні перевірки ще потрібні перед релізом.

## Локальна розробка

Потрібні Node.js 24, Android SDK 36 та JDK 21; `ANDROID_HOME` або незакомічений `android/local.properties` має вказувати на SDK.

```sh
npm ci
npm run check
npm run test:e2e
npm run android:sync
npm run android:open
```

Після змін web виконуйте sync повторно. Для командного складання:

```sh
npm run android:debug
cd android
./gradlew --no-daemon lintDebug testDebugUnitTest
# З підключеним тестовим пристроєм або емулятором:
./gradlew --no-daemon :app:connectedDebugAndroidTest
```

Згенеровані web-асети, локальні SDK-шляхи, keystore та APK не комітяться. Gradle wrapper і checksum зберігаються у Git.

`@capacitor/cli` залежить від `tar` 7; вузький override `tar` 8.1+ прибирає npm audit advisories. При оновленні CLI перевірте, чи override ще потрібен.

## GitHub Releases

Підписані APK доступні у [Releases](https://github.com/dlevchuk/fpv-workbench/releases). Виберіть реліз і файл `fpv-workbench-<version>-android.apk` у **Assets**; поруч є `SHA256SUMS`. На відміну від CI-артефактів, assets релізу не мають семиденного строку зберігання. Репозиторій публічний; APK можна завантажити без входу.

Для наступного випуску:

1. У PR оновіть версію `package.json` / `package-lock.json`, `versionName` і збільште `versionCode` в `android/app/build.gradle`; додайте `docs/releases/v<version>.md`.
2. Після review та злиття PR workflow сам визначить нову версію в `main`, виконає web/Android перевірки, підпис і upgrade з опублікованого 0.3.0 на емуляторі.
3. Після успіху створяться тег `v<version>` і preview Release з `fpv-workbench-<version>-android.apk` та `SHA256SUMS`. Вручну створювати тег чи завантажувати APK не потрібно.

Повторний push із уже випущеною версією не перезаписує Release й не запускає зайву native-збірку. Помилка GitHub API зупиняє планування публікації; це не трактується як відсутність релізу. Наявний draft потребує ручного перегляду. Тег, якщо вже існує, має вказувати на той самий перевірений commit у `main`.

Ручний запуск і щотижнева перевірка створюють лише підписаний CI-артефакт без публікації. Ручні теги `v*` залишаються підтриманими та мають точно відповідати версії npm і Android. APK релізу береться з того самого успішного запуску, без повторного складання. `contents: write` має тільки job публікації. Нових токенів або секретів не потрібно; використовується стандартний `GITHUB_TOKEN` і наявний preview-підпис. Release залишається prerelease, поки застосунок є Android preview.

## Achievements and simulator

See [Achievements and simulator](achievements-and-simulator.md) for the local Android collection, manual simulator journal, and preset photos.

## Launcher shortcuts and board history

See [Android shortcuts and board history](android-shortcuts-and-history.md) for launcher navigation and the local activity history in a drone card.

## Inventory v3 and ZIP

The Graphite inventory update introduces schema v3, persistent private photos, Ukrainian/English/system language selection, full-screen editors and ZIP backup/restore. Web documents use IndexedDB transactions; Android remains SQLite. Migration keeps an exact internal rollback copy before replacing the original document. See [cabinet v3](cabinet-v3.md) for limits, compatibility and recovery behavior. Full CI now tests upgrade from the published v0.3.0 APK, pinned by SHA-256.
