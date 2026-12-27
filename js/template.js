// Пустое помещение для новых объектов: обычный набор услуг без чьих-либо реквизитов.
const line = (id, title, service, kind, unit, coef, extra = {}) => ({ id, title, service, kind, unit, coef, loss: '0', names: { calc: `${title} за {месяц}`, act: `${title} за {месяц} {год} г.` }, ...extra });
export const blankObject = (name) => ({
  id: 'o' + Date.now().toString(36), name, order: 99, updatedAt: new Date().toISOString(),
  lines: [line('cold', 'Холодная вода', 'cold', 'meter', 'куб. м', '1'), line('hot', 'Горячая вода', 'hot', 'meter', 'куб. м', '1'), line('drain', 'Водоотведение', 'drain', 'sum', 'куб. м', '1', { from: ['cold', 'hot'] }), line('power', 'Электроэнергия', 'power', 'meter', 'кВт·ч', '1'), line('heat', 'Отопление', 'heat', 'meter', 'куб. м', '1')],
  docs: { corner: '', calcTitle: 'АКТ-РАСЧЕТ', calcSub: 'к счёту', qtyHead: 'Всего', totalCalc: 'Итого:', calcNoSeparate: false, landlordAct: ['Исполнитель: '], tenantAct: ['Заказчик: '], sumHead: 'Сумма', totalAct: 'Итого без НДС:', signAct: '',
    bank: { name: '', bik: '', corr: '', acc: '', inn: '', kpp: '', recipient: '', accLabel: '' }, billTitle: 'Счёт на оплату', billItemsHead: 'Товары (услуги)', supplier: [''], buyer: [''], signBill: '', signBillUnder: false, wordsCapital: false, billDateRule: 'next' },
});
