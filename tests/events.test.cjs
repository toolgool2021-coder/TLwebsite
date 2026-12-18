// Запуск из корня репозитория: node --test tests/events.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const calendar = require("../events.js");

// Свой набор дат, чтобы правки рабочего календаря не ломали тесты.
const config = {
  mode: "auto", utcOffsetHours: 6,
  events: {
    party: { enabled: true, from: "12-15", to: "01-10", theme: "newyear" },
    snow: { enabled: true, from: "12-01", to: "02-29", theme: "winter" },
    spooky: { enabled: true, from: "10-24", to: "11-01", theme: "halloween" }
  }
};
const at = (time, settings = config, preview) => calendar(settings, Date.parse(time), preview);
const theme = (...args) => at(...args).event?.theme;

test("Границы дат включены, приоритет работает и после смены года", () => {
  for (const [date, expected] of [
    ["2026-10-23", undefined], ["2026-10-24", "halloween"], ["2026-11-01", "halloween"],
    ["2026-11-02", undefined], ["2026-11-30", undefined], ["2026-12-01", "winter"],
    ["2026-12-14", "winter"], ["2026-12-15", "newyear"], ["2027-01-10", "newyear"],
    ["2027-01-11", "winter"], ["2027-02-28", "winter"], ["2027-03-01", undefined],
    ["2028-02-29", "winter"], ["2028-03-01", undefined], ["2031-12-31", "newyear"]
  ]) assert.equal(theme(date + "T12:00:00+06:00"), expected, date);
});

test("Полночь по Бишкеку независимо от часового пояса браузера", () => {
  assert.equal(theme("2026-12-14T17:59:59Z"), "winter");
  assert.equal(theme("2026-12-14T18:00:00Z"), "newyear");
  const before = at("2026-12-31T17:59:59.801Z");
  assert.equal(before.seconds, 1);
  assert.equal(before.delay, 199);
  assert.equal(before.greeting, false);
  const after = at("2026-12-31T18:00:00Z");
  assert.equal(after.year, 2027);
  assert.equal(after.greeting, true);
  assert.equal(after.seconds, 0);
  assert.equal(after.delay, 86400000);
  assert.equal(at("2027-12-30T18:00:00Z").seconds, 86400);
});

test("Ручной режим, выключение и предпросмотр не изменяют календарь", () => {
  const date = "2026-12-17T12:00:00Z";
  assert.equal(theme(date, { ...config, mode: "spooky" }), "halloween");
  assert.equal(theme(date, { ...config, mode: "off" }, "snow"), undefined);
  assert.equal(theme(date, config, "off"), undefined);
  assert.equal(theme(date, config, "snow"), "winter");
  assert.equal(theme(date, config, "__proto__"), "newyear");
  const disabled = { ...config, events: { ...config.events, party: { ...config.events.party, enabled: false } } };
  assert.equal(theme(date, disabled), "winter");
  assert.equal(theme(date, disabled, "party"), "winter");
  assert.equal(theme(date, { ...disabled, mode: "party" }), undefined);
  assert.equal(theme(date), "newyear");
});

test("Однодневный ивент и ошибочная дата", () => {
  const birthday = { enabled: true, from: "06-01", to: "06-01", theme: "custom" };
  const settings = { ...config, events: { invalid: { ...birthday, from: "02-30" }, birthday } };
  assert.equal(theme("2029-05-31T17:59:59Z", settings), undefined);
  assert.equal(theme("2029-05-31T18:00:00Z", settings), "custom");
  assert.equal(theme("2029-06-01T18:00:00Z", settings), undefined);
});

test("Праздничные темы и приоритет событий по времени Бишкека", () => {
  const settings = {
    ...config,
    events: {
      love: { enabled: true, theme: "valentine", from: "02-13", to: "02-15" },
      spring: { enabled: true, theme: "nooruz", from: "03-20", to: "03-23" },
      flag: { enabled: true, theme: "independence", from: "08-31", to: "08-31" },
      ...config.events
    }
  };
  for (const [date, expected] of [
    ["2027-02-12T17:59:59Z", "winter"],
    ["2027-02-12T18:00:00Z", "valentine"],
    ["2027-02-15T17:59:59Z", "valentine"],
    ["2027-02-15T18:00:00Z", "winter"],
    ["2027-03-19T18:00:00Z", "nooruz"],
    ["2027-03-23T18:00:00Z", undefined],
    ["2027-08-30T18:00:00Z", "independence"],
    ["2027-08-31T18:00:00Z", undefined]
  ]) assert.equal(theme(date, settings), expected, date);
  assert.equal(theme("2027-10-31", settings, "spring"), "nooruz");
  assert.equal(theme("2027-10-31", settings, "off"), undefined);
});
