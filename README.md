# TaskFlow — Supabase

Учебное веб-приложение для управления задачами. Использует HTML, CSS, JavaScript и Supabase.

## Возможности

- Регистрация и вход по Email и паролю.
- OAuth-вход через Google и GitHub.
- Выход из аккаунта.
- Создание, просмотр, отметка выполнения и удаление задач.
- Каждый пользователь видит и изменяет только свои задачи (Row Level Security).

## 1. Создание проекта Supabase

1. Создайте проект на [supabase.com](https://supabase.com).
2. Откройте **Project Settings → API**.
3. Скопируйте **Project URL** и **anon/public key**.
4. В `script.js` замените значения `SUPABASE_URL` и `SUPABASE_ANON_KEY`.

Не используйте `service_role` key в браузерном коде.

## 2. Создание таблицы

Откройте **SQL Editor → New query**, вставьте содержимое `schema.sql` и нажмите Run.

## 3. Настройка авторизации

В Supabase откройте **Authentication → URL Configuration**:
- укажите адрес сайта в Site URL;
- добавьте адрес сайта в Redirect URLs (например, `http://localhost:5500/**` и URL опубликованного GitHub Pages сайта).

Для Email/Password проверьте, что Email provider включён в **Authentication → Providers**.

Для Google и GitHub:
1. Включите соответствующего провайдера в **Authentication → Providers**.
2. Создайте OAuth-приложение у Google/GitHub и получите Client ID и Client Secret.
3. Вставьте их в настройки провайдера Supabase.
4. Укажите Callback URL, который Supabase показывает на странице настройки провайдера, в OAuth-приложении Google/GitHub.

## 4. Запуск

Можно открыть `index.html` через расширение Live Server в VS Code. Обычно адрес будет `http://127.0.0.1:5500` или `http://localhost:5500`. Добавьте фактический адрес в Redirect URLs Supabase.

## 5. Публикация на GitHub Pages

1. Создайте новый публичный GitHub-репозиторий.
2. Загрузите `index.html`, `style.css`, `script.js`, `schema.sql` и `README.md`.
3. Откройте **Settings → Pages**.
4. Выберите публикацию из ветки `main`, папка `/root`, сохраните настройки.
5. Дождитесь публикации и добавьте полученный GitHub Pages URL в Supabase → Authentication → URL Configuration → Redirect URLs.

## Проверка для демонстрации

1. Зарегистрируйте пользователя по Email и паролю.
2. Войдите в аккаунт.
3. Добавьте задачу — она должна появиться в списке.
4. Обновите страницу и убедитесь, что задача осталась.
5. Отметьте задачу выполненной и удалите другую.
6. Войдите под другим пользователем: задачи первого пользователя ему не должны отображаться.
7. Отдельно проверьте Google и GitHub после настройки OAuth-провайдеров.

> OAuth не заработает только от загрузки файлов на GitHub: необходимо зарегистрировать приложения Google и GitHub и внести их Client ID/Secret в Supabase.
