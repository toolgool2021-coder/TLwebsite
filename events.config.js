// Все настройки ивентов здесь. После изменения сохрани файл и обнови страницу.
window.TL_EVENTS = {
  // "auto" по календарю, "off" отключает всё.
  // Для постоянной темы укажи её ключ, например "newyear", "winter" или "halloween".
  mode: "auto",

  city: "Бишкек",
  utcOffsetHours: 6, // Единое время для всех посетителей, UTC+6.

  // Даты повторяются каждый год. Формат ММ-ДД, обе границы включены.
  // При совпадении дат побеждает первая включённая строка.
  // enabled: false отключает конкретный ивент, включая его предпросмотр.
  events: {
    newyear:   { enabled: true, from: "12-15", to: "01-10", theme: "newyear" },
    valentine: { enabled: true, from: "02-13", to: "02-15", theme: "valentine", title: "День влюблённых" },
    nooruz:    { enabled: true, from: "03-20", to: "03-23", theme: "nooruz", title: "Нооруз" },
    independence: { enabled: true, from: "08-31", to: "08-31", theme: "independence", title: "День независимости КР" },
    halloween: { enabled: true, from: "10-24", to: "11-01", theme: "halloween", title: "Хэллоуин" },

    winter:    { enabled: true, from: "12-01", to: "02-29", theme: "winter", title: "Зима в Бишкеке" },

    // Своя дата. Убери // в начале строки. Чтобы перекрыть другие ивенты, перенеси её выше.
    // birthday: { enabled: true, from: "06-01", to: "06-01", theme: "custom", title: "День рождения TL", color: "#ccb0ff" },
  },
};
// Для просмотра выбери праздник в шапке или добавь к адресу ?event= и ключ из списка.
// Параметр ?event=off отключает тему. Без параметра снова работает расписание.
