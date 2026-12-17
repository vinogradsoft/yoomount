# Как добавить перетаскивание своему компоненту

Соберём ленту слайдов для презентации. Слайды можно менять местами, а обложка должна оставаться первой. Для этого нужны два правила. Обложку нельзя захватить. Любой другой слайд можно захватить, но нельзя поставить перед обложкой.

В Yoomount за эти правила отвечают два базовых класса. У каждого свой набор методов, которые движок вызывает по ходу перетаскивания.

| Класс в `Yoomount.components` | За что отвечает | Куда подключить |
| --- | --- | --- |
| `DraggableProgram` | Можно ли взять элемент, как он выглядит во время переноса, что сделать при завершении | К слайду через `setDraggableProgram` |
| `DropZoneProgram` | Какие элементы принимает лента, где показать место вставки, что изменить при отпускании | К ленте через `setDropZoneProgram` |

Лента хранит порядок слайдов. Поэтому один метод перестановки можно вызвать и по нажатию кнопки, и при отпускании мыши.

## Сначала посмотрите, что меняется на экране

Запустите `npm run dev` и выберите [«Порядок слайдов»](../../examples/custom-dnd/). Потяните «Луну» к правому краю «Марса» и задержите курсор.

![Полупрозрачная Луна уже после Марса, в модели Луна ещё перед Марсом](../assets/slide-preview.png)

В ленте «Луна» уже третья, а под ней в строке «Порядок в модели» всё ещё вторая. Полупрозрачную копию называют **ghost**. Она показывает, куда встанет слайд, если сейчас отпустить мышь. Нажмите **Esc**. Копия исчезнет, и исходный слайд вернётся на место. Для отмены не пришлось восстанавливать ни массив, ни сохранённый документ.

Повторите движение и на этот раз отпустите мышь над лентой. В журнале справа появится `drop`, и порядок в модели изменится. Теперь подведите другой слайд к левому краю обложки. Красная рамка покажет, что вставка запрещена.

## 1. Опишите, что можно захватить

Ниже соберём упрощённую версию без журнала и кнопок. Подключите [JS и CSS библиотеки](../../README.md) и поместите четыре фрагмента по порядку в один `<script type="module">` вместо кода запуска. Воспользуемся готовой разметкой `HorizontalDndItem` и `HorizontalDndStrip`. В этой версии за слайд можно взяться в любом месте.

```js
const {DraggableProgram, DropZoneProgram, HorizontalDndItem, HorizontalDndStrip} = Yoomount.components;

class SlideDrag extends DraggableProgram {
    constructor() {
        super("slide-card");
    }

    dragCondition(root, slide) {
        return slide.getId() !== "cover";
    }

    createGhost(slide) {
        const ghost = super.createGhost(slide);
        ghost.draggable.removeAttribute("id");
        ghost.draggable.inert = true;
        ghost.draggable.style.outline = "2px dashed currentColor";
        return ghost;
    }
}

class Slide extends HorizontalDndItem {
    constructor({id, label}) {
        super({label});
        this.name = "Slide";
        this.setId(id);
        this.setDraggableProgram(new SlideDrag());
    }
}
```

В `dragCondition` приходят корневой элемент и сам слайд. Верните `false`, чтобы остановить перенос до появления копии. Здесь так защищена обложка. В другом редакторе условием может стать блокировка слоя.

`super.createGhost(slide)` создаёт один клон и возвращает объект с полями `draggable` и `default`. Оба ссылаются на этот клон. Уберём у него идентификатор и отключим взаимодействие с его содержимым. Во время движения движок переносит уже созданную копию между позициями.

## 2. Опишите, куда можно положить слайд

```js
class SlideDrop extends DropZoneProgram {
    constructor() {
        super(0.35, "horizontal");
    }

    getAcceptable() {
        return ["Slide"];
    }

    dropCondition(slide, from, oldIndex, oldRole, to, newIndex, newRole) {
        return from === to && oldRole === "items" && newRole === "items" &&
            oldIndex !== newIndex && to.canMove(slide, newIndex);
    }

    insertGhost(slide, from, oldIndex, oldRole, to, newIndex, newRole, ghost, htmlIndex) {
        super.insertGhost(slide, from, oldIndex, oldRole, to, newIndex, newRole, ghost, htmlIndex);
        ghost.dropzoneElement.dataset.preview = String(newIndex);
    }

    removeGhostFeedback(slide, from, oldIndex, oldRole, to, newIndex, newRole, ghost) {
        delete ghost.dropzoneElement.dataset.preview;
    }

    drop(slide, from, oldIndex, oldRole, to, newIndex, newRole) {
        return to.moveSlide(slide, newIndex);
    }
}
```

У `getAcceptable()` и `super("slide-card")` разные задачи. **Зона сверяет список допустимых типов с `slide.getName()`.** Здесь это `"Slide"`. Имя `"slide-card"` используется при передаче данных через браузерный `DataTransfer`. Строка `"items"` обозначает роль детей внутри ленты. Эти три имени можно выбирать независимо.

В конструкторе зоны `horizontal` задаёт ось сортировки. Порог `0.35` влияет на то, насколько далеко нужно зайти за край соседнего элемента, чтобы сдвинуть копию. Для вертикального списка используйте `"vertical"` и расположите элементы сверху вниз.

Движок вызывает `dropCondition` при движении курсора и ещё раз перед вставкой. Здесь `from === to` ограничивает перенос одной лентой. Оставьте в этом методе только проверку.

Управлять подсветкой удобнее парой методов. В `insertGhost` сначала покажите копию с помощью `super`, затем пометьте зону атрибутом `data-preview`. В `removeGhostFeedback` снимите метку. Саму копию уберёт движок. Ни один из этих методов не меняет порядок слайдов в модели.

## 3. Измените порядок в самой ленте

```js
class SlideStrip extends HorizontalDndStrip {
    constructor() {
        super();
        this.name = "SlideStrip";
        this.setDropZoneProgram("items", new SlideDrop());
    }

    replaceItemsFromState(items) {
        this.clearItems();
        for (const item of items) this.add(new Slide(item));
        return true;
    }

    canMove(slide, index) {
        return slide.getParent() === this && slide.getId() !== "cover" &&
            Number.isInteger(index) && index > 0 && index < this.getItems().length;
    }

    moveSlide(slide, index) {
        return this.canMove(slide, index) && this.moveItemToIndex(slide.getId(), index);
    }
}
```

`replaceItemsFromState` создаёт наши экземпляры `Slide` при чтении `state.items`. Без этого шага встроенная лента создала бы обычные `HorizontalDndItem`. Зона принимает только `Slide`.

**Индекс вставки уже рассчитан без переносимого элемента.** В ленте «Обложка, Луна, Марс, Сатурн» у Луны индекс 1. Пока её тащат, остаются «Обложка, Марс, Сатурн». Для вставки после Марса движок передаст `newIndex = 2`. Передайте его прямо в `moveItemToIndex`. Дополнительный вычет единицы вернул бы Луну на старое место.

Лента сама синхронизирует элементы на странице с новым порядком. Если вручную переставить только DOM-узлы, в сохранённой конфигурации останется старый порядок. Метод `drop` должен вернуть `true` только при успехе. Возврат `false` не откатит изменения, которые ваш код уже успел внести в модель.

## 4. Зарегистрируйте ленту и проверьте результат

```js
const {ComponentFactory, PlatformBootstrap} = Yoomount.bootstrap;
const bootstrap = new PlatformBootstrap({componentFactory: new ComponentFactory({SlideStrip})});
const {frame} = await bootstrap.start({
    layout: {children: [{
        component: "SlideStrip", role: "center",
        state: {items: [
            {id: "cover", label: "Обложка"},
            {id: "moon", label: "Луна"},
            {id: "mars", label: "Марс"},
            {id: "saturn", label: "Сатурн"}
        ]}
    }]}
});
const [strip] = frame.getChildComponents();
```

Переместите «Луну» вправо, затем обратно. Попробуйте сдвинуть обложку и поставить «Сатурн» перед ней. Для проверки из кода вызовите `strip.getItems().map(slide => slide.getId())`. Порядок также доступен в `strip.toConfig().state.items`.

## Как добавить ручку и кнопки

В [полном примере](../../examples/custom-dnd/main.js) у слайда две области. За рисунок можно тянуть, кнопки со стрелками позволяют выполнить ту же перестановку без перетаскивания. Вот ключевые части шаблонов.

```html
<article data-ym-role="horizontal-dnd-item-root" data-dnd-draggable>
    <div data-dnd-draghandle="picture">
        <span data-ym-role="horizontal-dnd-item-label"></span>
    </div>
    <div data-dnd-no-drag>
        <button>←</button><button>→</button>
    </div>
</article>
```

Укажите `data-dnd-draggable` на корне слайда. Если есть ручки `data-dnd-draghandle`, захват начинается с них. Дайте каждой непустое имя. Кнопки и поля ввода размещайте рядом с ручкой, за её пределами. Для них используйте `data-dnd-no-drag`.

```html
<section data-ym-role="horizontal-dnd-strip-root">
    <div data-ym-role="horizontal-dnd-strip-items"
         data-dnd-dropzone="items" data-dnd-role="items"></div>
</section>
```

Зону ставьте на вложенный элемент, в котором лежат дети. `data-dnd-dropzone` должен совпадать с первым аргументом `setDropZoneProgram`. Роль `data-dnd-role` должна совпадать с ролью детей. В данном случае обе строки равны `items`. Роль шаблона `data-ym-role` помогает представлению найти этот узел.

## Как управлять подсветкой

Пока курсор над разрешённой позицией, `data-preview` содержит её индекс. Если пользователь пытается поставить слайд перед обложкой, базовый метод `insertProhibitedFeedback` ставит `data-ym-dnd-state="rejected"`, а `removeProhibitedFeedback` убирает его, когда запрет перестаёт действовать. Чтобы увидеть оба состояния, добавьте стили к странице.

```css
[data-dnd-dropzone][data-preview] { box-shadow: inset 0 0 0 2px #42c19a }
[data-dnd-dropzone][data-ym-dnd-state="rejected"] { box-shadow: inset 0 0 0 2px #e96a53 }
```

Когда курсор переходит с допустимой позиции на запрещённую, прежняя копия может оставаться на экране. Поэтому правило для отказа стоит последним. Если хотите ещё и объяснить причину, переопределите `insertProhibitedFeedback`, как в [programs.js](../../examples/custom-dnd/programs.js). Вызов `super` сохранит стандартные атрибуты.

Снятие подсветки может вызываться несколько раз. Удалять уже снятый атрибут безопасно. Метод `dragend` вызывается и при успешном переносе, и при отмене. Если вы сохраняете порядок на сервере, привяжите сохранение к успешному изменению модели.

## Как перенести это в свой компонент

Если у вас уже есть карточка и список на основе `Container`, можно оставить свои классы и разметку.

1. Отметьте корень карточки и узел списка, куда представление вставляет детей. Сверьте `data-dnd-role` с ролью, по которой список возвращает карточки через `getChildrenInRole`.
2. После установки шаблона вызовите `setDraggableProgram` на карточке и `setDropZoneProgram` на списке. Сделайте это до добавления компонентов в окно. Встроенное представление ленты при создании разметки назначает свои программы, поэтому порядок здесь важен.
3. В `getAcceptable` укажите имя своего компонента. Замените `"items"` в проверках на роль карточек и перенесите правила списка в `canMove`.
4. В `drop` вызовите метод своего списка, который меняет порядок и обновляет представление. Проверьте три случая — успешный перенос, запрет и отмену посреди движения.

При переносе между двумя контейнерами можно переместить [тот же компонент](../../src/dnd/HorizontalDndStripDropZone.js) или [создать из его данных компонент другого типа](dnd-conversion.md). Во втором примере карточка фильма внутри каталога меняет место, а в программе фестиваля становится сеансом.

В [справочнике DnD](../reference/dnd.md) собраны аргументы методов, состояния и диагностика. Для файлов с диска начните с [FileDropZone](drag-and-drop.md).
