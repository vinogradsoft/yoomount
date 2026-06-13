# DnD contract

Этот документ фиксирует контракт `src/dnd2` для авторов компонентов. DnD сейчас
стабилизируется как interaction/runtime слой, а не как доменная модель редактора.

## Границы

Pointer-события `dragover`, hover, enter/leave и визуальное preview не идут через
worker/bus/replay. Это interaction noise.

Итоговое действие после `drop` может стать semantic command/message, если
конкретный компонент или transport adapter так решит. Пример: `MOVE_COMPONENT_NODE`,
`MOVE_PLUGIN_SLOT`, `PALETTES_TRANSFER_SLOT`, `MOVE_TAB_CONTEXT`.

DnD не должен ломать component boundaries:
- `DragEngine` вычисляет hit testing, роли, индексы и lifecycle listeners
- `DraggableProgram` описывает, можно ли тащить компонент и какой ghost создать
- `DropZoneProgram` описывает, что drop zone принимает и как применить drop
- component owner меняет model/component tree только через свой публичный API
- UI делает DOM projection и visual ghost placement

External/native payloads, например файлы из browser `DataTransfer.files`, не
маскируются под component. Движок нормализует их в payload с именем
`native:files`, а drop zone принимает его через `DropZoneProgram.getAcceptable()`.
Raw `File` objects остаются локальными browser objects; worker/replay может
получать только descriptors/resource ids, если конкретный компонент так решит.

## Связь с component author API

DnD является отдельной extension surface для авторов компонентов, но работает по
тем же boundary-правилам, что и остальные root APIs:
- draggable component хранит `DraggableProgram` через
  `setDraggableProgram()` / `getDraggableProgram()`
- owner container хранит drop-zone programs через
  `setDropZoneProgram(name, program)` / `getDropZoneProgram(name)`
- template markers только соединяют DOM с этими programs
- `dropCondition(...)` не меняет состояние и не вызывает semantic commands
- `drop(...)` применяет итоговую операцию через публичный API owner component,
  например `requestMoveSlotToIndex()` или `requestMoveContext()`

Если компоненту не хватает DnD-сценария, добавляется program/root API contract.
Не нужно решать это обходом DOM, доступом к внутренним child components или
дублированием логики `DragEngine` в конкретной UI.

## DnD capability declarations

DnD имеет отдельные component-level capabilities. Они не подмешиваются в
`getCapabilityDeclarations()` runtime/bus, потому что drag hover/preview не
является message/capability routing. Для авторов компонентов и runtime debug
есть отдельный API:

```js
component.getDndCapabilityDeclarations()
```

Draggable component возвращает:

```js
{
    type: "draggable",
    componentName: "Slot",
    programName: "slot-root",
    formats: ["slot-root"],
    platformGhost: true
}
```

Drop-zone owner возвращает:

```js
{
    type: "dropzone",
    programName: "slots",
    accepts: ["Slot"],
    direction: "vertical",
    threshold: 0.3
}
```

Смысл этого слоя:
- runtime/debug может показать, что компонент реально умеет по DnD
- разработчик компонента видит, какие program names должен сохранить template
- template markers остаются wiring, а не скрытым источником capabilities
- bus/replay не засоряется pointer-level декларациями

`Container.getDropZoneProgramNames()` возвращает имена установленных drop-zone
programs. Эти имена должны совпадать с `data-dnd-dropzone`.

`createDndTemplateDiagnostics(component)` сверяет текущий DOM-шаблон компонента
с его DnD programs:

- `data-dnd-draggable` должен иметь matching `DraggableProgram`
- зарегистрированный `DraggableProgram` должен иметь marker в template
- `data-dnd-dropzone="name"` должен совпадать с именем registered drop-zone
  program
- drop-zone marker должен объявлять `data-dnd-role`, чтобы `newIndex` считался
  в component-model role, а не зависел от DOM decorations

После bootstrap ту же проверку по живому дереву компонентов можно смотреть через
runtime debug API:
`__CH_BOOTSTRAP_DEBUG__.runtime.getDndTemplateDiagnostics()` или табличный
`console.table(__CH_BOOTSTRAP_DEBUG__.runtime.getDndTemplateDiagnosticsRows())`.
Это удобнее, когда template уже заменен темой или product shell собран из JSON.

## Identity terminology

В DnD есть четыре разных имени. Их нельзя подменять друг другом:

- component acceptance identity: `draggableComponent.getName()`. Именно это
  сравнивается с `DropZoneProgram.getAcceptable()`.
- draggable program name: `DraggableProgram.getName()`. Это platform
  DataTransfer format и имя program-а, а не component type.
- drop-zone program name: значение `data-dnd-dropzone`, совпадающее с ключом в
  `setDropZoneProgram(name, program)`.
- template drag handle marker: `data-dnd-draghandle`. Он только ограничивает
  DOM-область старта drag и не участвует в acceptance matching.

Например, `Slot` может иметь draggable program `slot-root`, а `Palettes`
drop-zone program `slots`. Тогда `PalettesDropZone.getAcceptable()` должен
вернуть `["Slot"]`, а не `["slot-root"]` и не `["slots"]`.

## Template markers

DnD-атрибуты в шаблоне являются wiring markers, не domain identity.
Полный inventory ролей и markers для замены верстки зафиксирован в
`docs/template-contract.md`.

Draggable root:

```html
<div data-dnd-draggable></div>
```

Drop zone:

```html
<div data-dnd-dropzone="items" data-dnd-role="items"></div>
```

Opaque interaction zone:

```html
<div data-dnd-no-drag></div>
```

Правила:
- `data-dnd-draggable` только включает native drag listeners на root DOM node
- если внутри root есть `data-dnd-draghandle`, drag стартует только из этих
  собственных handles; декор внутри handle тоже считается частью handle
- `data-dnd-no-drag` запрещает старт platform DnD из отмеченного subtree
- `data-dnd-dropzone="items"` выбирает program через `component.getDropZoneProgram("items")`
- `data-dnd-role="items"` задает component child role для индексов и drop
- если `data-dnd-role` отсутствует, используется fallback `data-ym-role`
- смена шаблона может переносить markers, но не должна менять role/program names
  без изменения component contract
- `ExternalPluginHost` content помечается `data-dnd-no-drag`, потому что React,
  Monaco, React Flow и похожие external runtimes сами управляют внутренними
  pointer/drag gestures; platform DnD должен работать на shell/handle уровне

## DraggableProgram

`DraggableProgram` принадлежит перетаскиваемому компоненту.
Компонент хранит его через `setDraggableProgram()` / `getDraggableProgram()`;
UI может настроить program при создании html, но не является владельцем program.

`DraggableProgram.getName()` возвращает имя draggable program-а и platform
DataTransfer format. Это не имя компонента, не имя DOM handle и не acceptance
identity.

Drop zones сравнивают `DropZoneProgram.getAcceptable()` с
`draggableComponent.getName()`.

`getDataTransferFormats(draggableComponent)` возвращает browser-native formats,
которые будут записаны в `event.dataTransfer` на `dragstart`.
По умолчанию это `[getName()]`, чтобы старые program-ы продолжали работать.
Если drag должен экспортировать данные в редактор, iframe или внешний target,
program может вернуть несколько форматов:

```js
getDataTransferFormats() {
    return ["text/html", "text/plain"];
}

convertFormat(component, format) {
    if (format === "text/html") {
        return "<section>Snippet</section>";
    }
    if (format === "text/plain") {
        return "Snippet";
    }
    return null;
}
```

`convertFormat(draggableComponent, format)` вызывается отдельно для каждого
format. Значение `null`/`undefined` не записывается. Для browser-native formats
нужно возвращать строку; объектные ссылки component tree не являются
переносимым native payload и используются только внутренней runtime-логикой.
Built-in `HtmlSnippet` использует этот путь как маленький palette item: он
остается обычным component/plugin, но наружу отдает `text/html` и `text/plain`.

Built-in `DockItemDraggableProgram` используется панелями, которые можно двигать
внутри `DockArea`. Он не хранит политику в DOM: перед стартом drag он спрашивает
component API `isDockItemMovable()` с совместимым fallback на
`isFramePanelMovable()`. Поэтому один экземпляр `Instruments` может быть
закрепленным (`state.framePanelMovable: false`), а другой - переносимым, без
смены шаблона.

`usesPlatformGhost(draggableComponent)` решает, должен ли движок временно
вынимать source component из дерева и заменять его platform ghost-ом. По
умолчанию возвращается `true`, это режим сортировки/перемещения компонентов.
Компоненты, которые только экспортируют данные во внешний target, должны
вернуть `false`: тогда source остается в DOM, а drag ограничивается записью
browser `DataTransfer`. Built-in `HtmlSnippet` работает именно так, чтобы
native drop в редакторы, input/textarea и iframe не ломал component tree.

`dragCondition(draggableHtmlElement, draggableComponent)` отвечает только на
вопрос, можно ли начать drag. Базовая реализация возвращает `false`.

`createGhost(draggableComponent)` возвращает объект с DOM elements:

```js
{
    default: HTMLElement,
    draggable: HTMLElement,
    items: HTMLElement
}
```

`default` и `draggable` покрывают простой случай. Role-specific ключи нужны
сложным компонентам, когда разные части ghost должны попадать в разные DOM места.
Движок делает ghost pointer-inert и дальше перемещает эти же elements. Он не
должен повторно клонировать ghost при hover.
На `dragleave`, `drop` и `dragend` движок удаляет все `Element` values текущего
ghost-а, а не только `default`/`draggable`. Это нужно сложным компонентам,
которые показывают preview несколькими несвязанными DOM-частями.

## DropZoneProgram

`DropZoneProgram` принадлежит owner component drop zone, а не leaf item.
Container хранит programs по имени из `data-dnd-dropzone` через
`setDropZoneProgram(name, program)` / `getDropZoneProgram(name)`.

`getAcceptable()` возвращает имена компонентов, которые drop zone умеет принять:

```js
getAcceptable() {
    return ["HorizontalDndItem"];
}
```

Это сравнивается с `draggableComponent.getName()`, а не с
`DraggableProgram.getName()`.

`direction` может быть `vertical` или `horizontal`. `threshold` нормализуется
движком в диапазон `0..1` и управляет тем, насколько далеко курсор должен пройти
по оси drop zone, чтобы preview перешел на соседнюю позицию.

## Author recipes

### Component sorting

```js
class TaskCardDragProgram extends DraggableProgram {
    constructor() {
        super("task-card");
    }

    dragCondition(handle, component) {
        return component.getName() === "TaskCard";
    }
}

class TaskListDropProgram extends DropZoneProgram {
    getAcceptable() {
        return ["TaskCard"];
    }

    drop(card, fromList, oldIndex, oldRole, toList, newIndex, newRole) {
        return toList.requestMoveTask(card.getTaskId(), newIndex, newRole);
    }
}
```

Шаблон owner-а должен держать wiring markers на своей DOM-границе:

```html
<section data-ym-role="task-list-root">
  <div data-ym-role="task-list-items"
       data-dnd-dropzone="tasks"
       data-dnd-role="items"></div>
</section>
```

Шаблон draggable component может ограничить старт drag через handle:

```html
<article data-ym-role="task-card-root" data-dnd-draggable="" draggable="true">
  <header data-ym-role="task-card-head" data-dnd-draghandle="task-card"></header>
  <section data-ym-role="task-card-body" data-dnd-no-drag=""></section>
</article>
```

### Native text/html export

Компонент, который является palette snippet-ом, не обязан перемещаться в component
tree. Он может только записать browser-native formats:

```js
class HtmlSnippetDragProgram extends DraggableProgram {
    constructor() {
        super("html-snippet");
    }

    usesPlatformGhost() {
        return false;
    }

    getDataTransferFormats() {
        return ["text/html", "text/plain"];
    }

    convertFormat(snippet, format) {
        if (format === "text/html") {
            return snippet.getSnippetHtml();
        }
        if (format === "text/plain") {
            return snippet.getSnippetText();
        }
        return null;
    }
}
```

### Native files

Для файлов source component нет. Drop zone принимает payload identity
`native:files`:

```js
class AssetDropProgram extends DropZoneProgram {
    getAcceptable() {
        return ["native:files"];
    }

    dropPayloadCondition(payload) {
        return payload.type === "native:files" && payload.files.length > 0;
    }

    dropPayload(payload, owner) {
        return owner.requestImportFiles(payload.files.map((file) => file.descriptor));
    }
}
```

### Workspace split

Workspace split drop не должен знать DOM layout соседей. Он получает target
`TabbedPane` и вызывает root API owner-а, например
`requestMoveTabToNewGroup(tab, edge)`. Визуальный feedback может быть любым, но
итоговая операция остается command/request уровня компонента.

### Template diagnostics

После смены шаблона или темы запускай:

```js
createDndTemplateDiagnostics(component)
```

Диагностика должна быть первой проверкой, если DnD “не цепляется”:

- `DND_DRAGGABLE_PROGRAM_NOT_MARKED`: program есть, но нет `data-dnd-draggable`
- `DND_DRAGHANDLE_WITHOUT_DRAGGABLE_MARKER`: `data-dnd-draghandle` лежит не
  внутри draggable root
- `DND_DROPZONE_PROGRAM_NOT_FOUND`: marker `data-dnd-dropzone` не совпал с
  `setDropZoneProgram(name, program)`
- `DND_DROPZONE_ROLE_MISSING`: marker не объявил `data-dnd-role`, поэтому
  component-model index будет нестабильным
- `DND_DROPZONE_PROGRAM_NOT_MARKED`: program есть, но шаблон не содержит
  matching `data-dnd-dropzone`

## Индексы

`dropCondition(...)` и `drop(...)` получают component-model индексы, а не raw DOM
child indexes.

Сигнатура:

```js
dropCondition(
    draggableComponent,
    fromDropzoneComponent,
    oldIndex,
    oldRole,
    toDropzoneComponent,
    newIndex,
    newRole
)
```

Гарантии:
- `oldIndex` - индекс dragged component в `oldRole` на момент `dragstart`
- `oldRole` - component role, из которой начали drag
- `newRole` - target component role, куда предлагается drop
- `newIndex` нормализован движком перед вызовом user program
- `newIndex` не должен быть отрицательным
- `newIndex` не должен выходить за границы target insertion range
- DOM decorations, whitespace, pseudo-elements и текущий ghost не входят в
  component-model индекс

Для same-container reorder target range считается после исключения текущего
dragged из hit-test списка. Поэтому при `N` текущих child components пользователь
получает индекс в диапазоне `0..N-1`.

Для transfer между разными drop zones target range равен `0..N`, где `N` -
число существующих child components в target role.

Пустая drop zone может дать preview с `newIndex = 0`, но конкретная program сама
решает, поддерживает ли первый insert.

## dropCondition и drop

`dropCondition(...)` не должен менять component tree, model или DOM. Это чистая
проверка возможности preview/drop.

`drop(...)` выполняет реальную операцию через публичный API owner component:

```js
drop(draggable, from, oldIndex, oldRole, to, newIndex, newRole) {
    return to.moveItemToIndex(draggable.getId(), newIndex);
}
```

`drop(...)` не должен вручную взъерошивать DOM. После изменения component/model
состояния UI должен сам спроецировать результат.
Если owner component предоставляет request-layer, встроенная drop program должна
предпочитать `requestMove...()` над прямым `move...()`: так итоговый `drop`
становится semantic command для worker/replay при наличии runtime sender-а и
остается локальным fallback-ом без runtime wiring.
Для transfer между разными owner components command маршрутизируется в target
owner через `meta.target`, а source owner передается отдельным runtime target в
component-specific поле. Встроенный `Palettes` использует:

```js
{
    name: "PALETTES_TRANSFER_SLOT",
    meta: {
        target: {pluginId: "Palettes", instanceId: "rightPalettes"},
        source: {pluginId: "Palettes", instanceId: "leftPalettes"},
        slotId: "slot-a",
        toIndex: 0
    }
}
```

`drop(...)` должен вернуть `true` только если итоговая операция принята. Если
он возвращает `false`, drag engine считает drop отмененным и восстанавливает
перетаскиваемый компонент на исходное место.

`insertGhost(...)` - visual hook. Он вызывается только для разрешенной позиции
или для показа исходной позиции dragged. Если DOM preview index отличается от
component index, движок передает `targetIndexHtml` отдельно.

`insertProhibitedFeedback(...)` зарезервирован для visual feedback при запрете.
Он не должен менять model/component tree.

## Native file payloads

Файловый drag с рабочего стола или из браузера приходит не из component tree.
Для него нет `DraggableProgram`, `oldIndex`, `newIndex` и ghost reorder.

Движок распознает `DataTransfer.types/items/files` и создает payload:

```js
{
    kind: "native-files",
    name: "native:files",
    files: [File],
    descriptors: [{name, size, type, lastModified}],
    fileCount: 1,
    types: ["Files"]
}
```

Drop zone, которая принимает файлы, возвращает `["native:files"]` из
`getAcceptable()` и реализует native hooks:

```js
dropPayloadCondition(payload, owner, role) {
    return owner.canDropPayload(payload);
}

dropPayload(payload, owner, role) {
    return owner.requestDropPayload(payload);
}
```

`dropPayloadCondition(...)` может быть оптимистичным во время `dragover`, потому
что часть браузеров раскрывает реальные `File` objects только на `drop`. Поэтому
валидация по имени/типу/размеру должна окончательно повторяться в `dropPayload`.

Built-in `FileDropZone` использует этот путь: он хранит raw `File` objects
локально в компоненте, наружу отдает descriptors и не делает upload сам.

## DockArea side item DnD

`Frame.left` и `Frame.right` не являются DnD-зонами. Боковые полоски
перемещаются через отдельный компонент `DockArea`, который монтируется в side
role фрейма и владеет одной drop zone `items`:

```html
<section data-ym-role="dock-area-root" data-ym-position="left">
    <div data-ym-role="dock-area-items"
         data-dnd-dropzone="items"
         data-dnd-role="items"></div>
</section>
```

Built-in `DockAreaDropZone` принимает `Palettes` и `Instruments`. Она работает
только с role `items` на `DockArea`:
- same-area drop вызывает `dockArea.moveItemToIndex(...)`
- cross-area drop вызывает `sourceDockArea.transferItemToDockArea(...)`
- first insert в пустой `DockArea` идет в индекс `0`; пустой `dock-area-items`
  должен оставаться небольшой hit target/drop-lane, но не возвращать старую
  фиксированную ширину side panel
- при переносе между left/right dock area panel `position` синхронизируется с
  новой стороной
- после успешного drop вызываются `transform(...)` владельцев, а DOM не правится
  вручную из program

Шаблоны панелей должны иметь root marker и собственную handle-зону:

```html
<aside data-ym-role="panel-root" data-dnd-draggable draggable="true">
    <div data-ym-role="panel-drag-handle" data-dnd-draghandle="dock-item"></div>
</aside>
```

Кнопки, resize handles и вложенные компоненты не должны становиться скрытой
ручкой всей панели. Если нужно другое поведение, компонент меняет
`DraggableProgram` или свою policy, а не смысл `DockAreaDropZone`.

Movability - policy компонента. Для built-in panels preferred API:
`setDockItemMovable(false)` / `isDockItemMovable()`. Старый
`framePanelMovable` state пока читается как legacy alias, но новые компоненты
должны называть эту возможность как dock item policy, а не как владение `Frame`.

## TabbedPane workspace split DnD

`TabbedPane` имеет отдельную drop zone `workspace-split` на workspace area. Она
не сортирует tabs внутри header-а, а создает новую tab group рядом с текущей:

```html
<div data-ym-role="workspace-container"
     data-dnd-dropzone="workspace-split"
     data-dnd-role="workspace"></div>
```

Built-in `TabbedPaneSplitDropZone` по умолчанию работает в `orientation: "edge"`
режиме:
- левая/правая кромка workspace создает horizontal split before/after
- верхняя/нижняя кромка workspace создает vertical split before/after
- center area не является split target и не должна принимать drop

Drop zone передает `{orientation, position}` в root API
`TabbedPane.requestMoveContextToNewGroup(...)`. Если текущий parent `SplitPane`
имеет другую orientation, owner создает nested `SplitPane`, а не пересобирает
все дерево layout-а. Поэтому можно получить структуру вида:

```text
SplitPane(horizontal)
  pane:workspace -> SplitPane(vertical)
    pane:workspace -> SplitPane(horizontal)
      pane:workspace -> TabbedPane
      pane:workspace-split -> TabbedPane
    pane:workspace-split -> TabbedPane
  pane:preview -> TabbedPane
```

Если такой split является конфиговой границей workspace layout-а, а не
временной DnD-группой, он должен объявлять `state.collapseSinglePane: false`.
Тогда закрытие соседней tab group не схлопнет его в родительский `SplitPane`, и
следующие workspace split drop-и останутся внутри этой границы.

При drop-е в новую tab group без явного `pane.sizePx` owner делит видимую
область исходного `TabbedPane` пополам между старой и новой группой. Если
разработчик передал `pane.sizePx`, этот размер считается ручным layout
override и auto-even sizing не применяется.

Pane id локален внутри конкретного `SplitPane`. При создании nested tab group
owner может менять размеры только direct panes того `SplitPane`, который
непосредственно содержит исходный `TabbedPane` и новую группу. Одноименные pane
id во вложенном или внешнем `SplitPane` не являются target-ами этой операции.
Поэтому nested split drop не должен менять размеры внешних sibling panes, даже
если у внешней pane и вложенной новой pane совпадает id вроде `end-split`.

Для старого поведения можно явно создать program с `orientation: "auto"`: тогда
drop использует orientation ближайшего parent `SplitPane`. Фиксированные
`"horizontal"` / `"vertical"` режимы ограничивают workspace split одной осью.

## Текущий scope

Стабилизированные сценарии:
- vertical same-container reorder на `Palettes`
- vertical transfer между двумя `Palettes` через root API и
  `PALETTES_TRANSFER_SLOT` при наличии runtime sender-а
- forbidden vertical preview на `Palettes` в начале и конце списка
- horizontal same-container reorder на `HorizontalDndStrip`
- forbidden horizontal preview на `HorizontalDndStrip` в начале и конце списка
- horizontal transfer между двумя `HorizontalDndStrip`
- horizontal dock item reorder/transfer между двумя `DockArea`
- horizontal first insert в пустые left/right `DockArea` drop-lanes
- horizontal first insert в пустой `HorizontalDndStrip`
- horizontal same-container reorder tabs на `TabbedPane` / `TabContainer`
- workspace edge split tabs на `TabbedPane`: left/right создает horizontal group,
  top/bottom создает vertical group
- nested workspace split tabs: если requested orientation отличается от parent
  `SplitPane`, создается вложенный `SplitPane`
- repeated workspace split tabs: повторное создание новых tab groups не должно
  оставлять пустые direct panes и не должно уводить следующую группу за границу
  ближайшего workspace `SplitPane`
- workspace split после удаления соседней preview-группы: новая group создается
  внутри актуального workspace split tree, а не рядом с конфиговой layout
  границей
- nested workspace split size locality: при совпадающих pane id во внешнем и
  вложенном `SplitPane` auto-even sizing меняет только direct owner panes и
  сохраняет размеры внешних sibling panes
- DOM-bound editor transfer на Monaco reference host: перенос tab-а и создание
  новой group сохраняют `ExternalPluginHost`/content DOM nodes, живую Monaco
  model и не вызывают `unmount`
- split-clone tab transfer: перенос clone/original между группами не должен
  создавать дубликаты одного context-а внутри одной `TabbedPane`
- transfer в non-empty и emptied target groups: если source/target group
  становится пустой, `SplitPane` удаляет только эту временную pane и сохраняет
  соседние direct panes
- `TabbedPane` tab reorder через `requestMoveContextToIndex()`, а не прямой
  `moveContextToIndex()`, когда доступен root request API
- native file drop через `FileDropZone` и payload `native:files`
- role-keyed/composite ghost object lifecycle
- template rebuild/reinsert без утечек DnD listeners
- индексы считаются по component children, а не по raw DOM children

## Smoke

Актуальная real-browser проверка DnD2:

```sh
npm run smoke:dnd
npm run smoke:drag
npm run smoke:dnd:file
```

`npm run smoke:dnd` является acceptance-входом для всего DnD baseline-а: он
запускает browser-driven component drag suite и native file drop smoke.

`npm run smoke:drag` эквивалентен `npm run smoke:drag:dnd2`.
Список browser-driven сценариев не дублируется руками в docs: suite
`dnd2-current` строится из ключей `DND2_SCENARIO_CONTRACTS` в
`scripts/run-real-drag-smoke.js`. Если добавлен новый DnD regression contract,
он должен попасть туда, иначе он считается focused/debug-сценарием, а не частью
acceptance baseline.

`npm run smoke:dnd:file` отдельно проверяет synthetic browser file payload на
`FileDropZone`, потому что этот сценарий не является real mouse-driven component
drag.

Старые real-drag проверки прежнего DnD runtime удалены. Acceptance-критерий
для браузерного DnD сейчас только `src/dnd2`.

Focused workspace/editor regression scenarios можно запускать отдельно:

```sh
node scripts/run-real-drag-smoke.js --scenario t10-real-dnd2-tab-workspace-split-drop-fixture
node scripts/run-real-drag-smoke.js --scenario t10-real-dnd2-tab-workspace-vertical-split-drop-fixture
node scripts/run-real-drag-smoke.js --scenario t10-real-dnd2-tab-workspace-vertical-split-transfer-fixture
node scripts/run-real-drag-smoke.js --scenario t10-real-dnd2-tab-nested-workspace-split-roundtrip-fixture
node scripts/run-real-drag-smoke.js --scenario t10-real-dnd2-tab-nested-workspace-horizontal-split-drop-fixture
node scripts/run-real-drag-smoke.js --scenario t10-real-dnd2-tab-nested-workspace-mixed-transfer-fixture
node scripts/run-real-drag-smoke.js --scenario t10-real-dnd2-tab-nested-workspace-horizontal-split-roundtrip-fixture
node scripts/run-real-drag-smoke.js --scenario t10-real-dnd2-tab-workspace-cross-group-split-drop-fixture
node scripts/run-real-drag-smoke.js --scenario t10-real-dnd2-tab-nested-workspace-split-size-collision-fixture
node scripts/run-real-drag-smoke.js --scenario t10-real-dnd2-monaco-repeated-new-group-fixture
npm run smoke:drag:dnd2:monaco-preview-close
```

Следующие этапы:
- generic transfer command только после второго-третьего component-level transfer
  сценария, где станет понятно, что общее действительно общее
