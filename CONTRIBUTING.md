# Розробка через гілки та PR

Кожна зміна проходить шлях: **гілка → локальні перевірки → pull request → зелений CI → перегляд → squash merge**. Прямі зміни в `main` не використовуємо. Злиття виконується окремо після перегляду PR; автоматичного злиття немає.

## Підготовка

Потрібні Node.js 24 (версія в `.nvmrc`), npm і Git. З `nvm`:

```sh
nvm use
npm ci
npx playwright install chromium
```

На Linux для першого встановлення браузера можуть знадобитися системні залежності: `npx playwright install --with-deps chromium`. Інструкція: [Playwright CI](https://playwright.dev/docs/ci-intro).

## Зміна

Починайте з чистого робочого дерева. Незавершені зміни збережіть у їхній гілці або використайте окремий worktree.

```sh
git switch main
git pull --ff-only
git switch -c feat/short-description
npm run dev
```

Для виправлень і службових змін використовуйте `fix/…` або `chore/…`. Не поєднуйте незалежні задачі в одному PR.

## Перевірки

```sh
npm run check
npm run test:e2e
git diff --check
```

`check` запускає всі unit-тести, перевірку TypeScript та production-збірку. `test:e2e` перевіряє цю збірку в Chromium на desktop і mobile: історію конфігів, швидкий запис польоту, збереження даних, ізоляцію демо та погодний інструмент. Браузерні тести самі запускають `vite preview` на порту 4173; перед окремим запуском потрібен `npm run build`. Тестовий сервер не використовує відкритий dev-сервер. Зовнішні погодні API замокані — CI не потребує геопозиції, API-ключів або живого прогнозу.

Для змін лише документації достатньо перевірити зміст і `git diff --check`, вказавши у PR, які локальні перевірки не запускалися. CI все одно виконає повний набір.

Додавайте регресійний тест для нового нетривіального сценарію. Використовуйте вигадані дані: реальні конфіги, резервні копії кабінету й приватні місця польотів не повинні потрапляти до репозиторію чи CI-артефактів.

## Pull request

```sh
git add <changed-files>
git commit -m "Describe the resulting behavior"
git push -u origin HEAD
gh pr create --base main --title "Describe the resulting behavior" --body-file /path/to/pr-body.md
gh pr checks --watch
```

Опис PR має пояснювати проблему, кінцеву поведінку та фактично виконані перевірки. Для помітних UI-змін додайте скриншот. Після виправлень пуште в ту саму гілку: старий запуск CI скасується, новий перевірить актуальний commit.

Перевірка **CI checks** має бути зеленою перед злиттям. При браузерній помилці відкрийте артефакт `playwright-results`: HTML-звіт, trace і скриншоти зберігаються 7 днів. Локально звіт доступний через `npx playwright show-report`.

Після перегляду використовуйте **Squash and merge**, потім видаліть робочу гілку. Dependabot відкриває PR оновлень npm і GitHub Actions щотижня; вони проходять той самий CI й ручний перегляд.

## CI та обмеження GitHub

CI запускається для кожного PR у `main`, після злиття в `main`, щопонеділка та вручну через Actions. Він використовує Node.js 24, `npm ci`, unit-тести, TypeScript, production-збірку, браузерні smoke-тести та zizmor для GitHub Actions. Actions зафіксовані commit SHA; права workflow обмежені читанням репозиторію.

На момент налаштування GitHub API повертає 403 для branch protection цього приватного репозиторію: потрібен тариф із підтримкою захисту приватних гілок. Тому правило PR-only зараз забезпечується процесом та `AGENTS.md`, а не блокуванням push на сервері. Видимість репозиторію не змінюємо.

Коли branch protection стане доступним, захистіть `main`: вимагайте PR, успішний **CI checks**, актуальну гілку та вирішення обговорень; забороніть force push і видалення `main`. Для роботи одним власником не вимагайте схвалення власного PR.

## Android preview

Android-код розвивається в тому самому репозиторії та проходить той самий PR-процес. Інструкції й поточні обмеження: [docs/android.md](docs/android.md).

Для змін Android-коду або Capacitor-залежностей запускайте `npm run android:sync`; за наявності JDK/SDK — `npm run android:debug` і `./gradlew --no-daemon lintDebug` у `android/`. CI виконує **Android debug APK** та публікує тестовий APK на 7 днів. Для злиття потрібні зелені **CI checks** і **Android debug APK**. Якщо JDK/SDK локально відсутні, явно вказуйте це у PR та перевіряйте результат Android-job на GitHub.
