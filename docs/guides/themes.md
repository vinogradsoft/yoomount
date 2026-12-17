# Цвета и разметка

Для светлого фона или другого цвета текста достаточно CSS. Для перемещения подписи на индикаторе можно заменить шаблон одного компонента. Оба способа работают с той же моделью данных.

## Поменять цвета

Подключите свой CSS после `yoomount.css`. В [редакторе афиши](../../examples/layout/editor.css) переменные меняются на `body`, чтобы их унаследовало всё окно.

```css
body {
  --bg-body: #181d29;
  --bg-editor: #282e3c;
  --text: #d6dbe3;
  --text-active: #ffffff;
}
```

Внутри `HtmlSurface` открывается отдельный документ. Его цвета задаёт [собственная таблица стилей](../../examples/layout/poster.html).

## Перенести подпись индикатора

Откройте [пример](../../examples/custom-theme/). Над шкалой видны название задачи и процент. Нажмите «Следующий шаг». Библиотека сама обновит ширину полоски, значение в `output` и атрибут `aria-valuenow`.

В `theme.templates.ProgressBar` передаётся объект с полями `html`, `roles` и `requiredRoles`. Первое задаёт разметку. Второе связывает имена, которые знает компонент, с CSS-селекторами. Третье перечисляет обязательные значения `data-ym-role`.

```html
<section data-ym-role="progress-bar-root">
    <output data-ym-role="progress-bar-label"></output>
    <div data-ym-role="progress-bar-track">
        <div data-ym-role="progress-bar-value"></div>
    </div>
</section>
```

В [main.js](../../examples/custom-theme/main.js) посмотрите, как `label` связан с `progress-bar-label`. Переместите `output` под шкалу, сохранив его роль. Проверьте значения 0%, 100% и промежуточный шаг.

## Проверить свой шаблон

```js
const result = Yoomount.theme.diagnoseRuntimeThemeConfig({
    theme: {templatePack: "studio", templates: {ProgressBar: meter}}
});
console.table(result.issues);
```

Здесь `meter` — объект из примера. Встроенная тема `studio` даёт начальный набор шаблонов, а `templates` заменяет выбранные компоненты. Для разметки, составленной из ролей, есть также `Yoomount.theme.createDataRoleTemplate`. Поддерживаемые имена собраны в [справочнике](../reference/templates.md).

Если меняете вкладку или панель, проверьте захват, перетаскивание и нажатие на кнопки внутри. За эти действия отвечают [дополнительные атрибуты](drag-and-drop.md).
