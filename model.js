// Данные тестового задания NovaSkill, июнь — август 2026 года.
(() => {
  'use strict';

  // Средние за день. Тёплые контакты и горячие заявки могут пересекаться.
  const months = Object.freeze([
    Object.freeze({ name: 'Июнь', warm: 92, hot: 9 }),
    Object.freeze({ name: 'Июль', warm: 127, hot: 14 }),
    Object.freeze({ name: 'Август', warm: 176, hot: 18 }),
  ]);
  const launch = Object.freeze({ average: 420, max: 690, hotMax: 86, days: 2 });
  const evening = Object.freeze({ share: 64, start: '18:30', end: '22:30' });

  // Показатели подрядчика за период. Минуты включают гудки, активность дана в часах.
  const team = Object.freeze({
    staff: 12, shift: 9.2, calls: 96, messages: 118, minutes: 128, activity: 6.2,
  });
  const speed = Object.freeze({
    medianMinutes: 8 * 60 + 40, within15: 6, within3h: 34, auto: 65,
  });

  // Из исходных 100 в каждой группе: вход, диалог, заказ или взнос, оплата за 14 дней.
  const funnels = Object.freeze({
    warm: Object.freeze([100, 64, 18, 7]),
    hot: Object.freeze([100, 82, 61, 43]),
  });

  const assumptions = Object.freeze({
    // Условия задания для текущего потока.
    hours: 48, perManager: 7, days: 7, shifts: 6,
    // Проектное допущение о резерве штата и границы калькулятора.
    reservePercent: 20, min: 3, max: 15,
  });

  function ratio(value, base) {
    if (!Number.isFinite(value) || !Number.isFinite(base) || base <= 0) {
      throw new RangeError('Для сравнения нужны конечные числа и положительная база.');
    }
    return value / base;
  }

  function growth(value, base) {
    return ratio(value - base, base) * 100;
  }

  const { hours, perManager, days, shifts, reservePercent, min, max } = assumptions;
  const exact = hours / perManager;
  // Сначала обеспечиваем целую смену каждый день, затем считаем штат на неделю.
  const shift = Math.ceil(exact);

  function weeklyStaff(count, shiftsPerPerson) {
    return Math.ceil(count * days / shiftsPerPerson);
  }

  const staff5 = weeklyStaff(shift, 5);
  const baseline = Object.freeze({
    exact,
    shift,
    staff6: weeklyStaff(shift, shifts),
    staff5,
    withReserve: Math.ceil(staff5 * (100 + reservePercent) / 100),
  });

  function scenario(count = shift) {
    if (!Number.isInteger(count) || count < min || count > max) {
      throw new RangeError(`Число менеджеров в смене должно быть целым от ${min} до ${max}.`);
    }
    const capacity = count * perManager;
    return {
      count,
      load: hours / count,
      capacity,
      utilization: hours / capacity * 100,
      margin: capacity - hours,
      staff5: weeklyStaff(count, 5),
      status: count < shift ? 'deficit' : count === shift ? 'balance' : 'reserve',
    };
  }

  globalThis.NovaModel = Object.freeze({
    months, launch, evening, team, speed, funnels, assumptions,
    growth, ratio,
    paymentGap: funnels.hot[3] - funnels.warm[3],
    paymentRatio: ratio(funnels.hot[3], funnels.warm[3]),
    baseline, scenario,
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.NovaModel;
})();
