# StaffDesk

StaffDesk — учебное клиент-серверное приложение по теме «Служащий».

Система содержит публичный справочник служащих, регистрацию пользователей, личный кабинет с кадровыми заявками и панель кадровика для управления карточками, заявками и аудитом.

## Запуск

```bash
docker compose up --build -d
```

По умолчанию приложение доступно по адресу:

```text
http://localhost:8098
```

Учетная запись администратора:

```text
email: admin@example.com
password: admin12345
```

Остановка:

```bash
docker compose down
```

Полная очистка базы:

```bash
docker compose down -v
```

## Структура

```text
backend/app              FastAPI backend
backend/db/migrations    SQL-миграции PostgreSQL
frontend                 React + TypeScript frontend
Dockerfile               сборка frontend и backend в один контейнер
docker-compose.yml       запуск приложения и PostgreSQL
```

## Что Реализовано

- REST API на FastAPI;
- React SPA;
- JWT-авторизация;
- роли `user` и `admin`;
- bcrypt-хеширование паролей;
- CRUD карточек служащих;
- создание и обработка кадровых заявок;
- PostgreSQL: таблицы, представления, функции, процедуры, триггеры;
- автоматические SQL-миграции при старте backend;
- журнал аудита;
- LocalStorage для JWT, фильтров и черновика заявки.
