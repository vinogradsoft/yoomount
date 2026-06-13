# Component Authoring Checklist

Этот документ - практический чеклист для разработчика, который пишет свой
компонент под платформу. Нормативные правила лежат в
`docs/component-architecture.md`; здесь только прикладной порядок действий.

Статус: достаточный authoring-срез закрыт. Этот checklist и executable
reference считаются базовым contract-ом для разработки своих компонентов; новые
helper-ы стоит добавлять только от конкретного компонента или product scenario,
а не ради общей полировки.

Исполняемый reference: `tests/components/ComponentAuthoringReference.test.js`.
Если есть сомнение, как должен выглядеть маленький MVC-компонент или composite
root, сначала смотри этот тест.

## 1. Определи полезную root-единицу

Компонент, который добавляется в `layout.children`, должен быть полезной
root-единицей: его можно назвать, дать `runtime.pluginId`, `runtime.instanceId`,
`room` и использовать через публичный API.

Минимальная структура:

```js
class MyPanel extends Container {
    constructor() {
        super();
        this.name = "MyPanel";
        this.model = new MyPanelModel();
        this.setUI(new MyPanelUI());
    }
}
```

Не начинай с DOM. Сначала определи, что root-компонент умеет делать и какие
descriptor snapshots он отдает наружу.

## 2. Держи состояние в model

Model хранит canonical state. Root-компонент читает и меняет model через свои
методы, а UI только проецирует это состояние в DOM.

Хорошая форма:

```js
getValueDescriptor() {
    return {
        value: this.getValue()
    };
}

setValue(value) {
    let changed = this.model.setValue(value);
    if (changed !== true) {
        return false;
    }
    this.getUI().render(this);
    this.publishValueChanged();
    return true;
}
```

Плохая форма: хранить canonical value в DOM input, dataset или случайном поле UI.

### Value helpers для простых input-like компонентов

Если компонент похож на `Slider`, `ProgressBar`, `NumberField`, `Checkbox` или
`ColorPicker`, не копируй локальные `hasOwn`, `normalizeNumber`,
`resolveStateConfig` и sparse `toConfig()` руками. Используй
`ComponentValueSupport` из public components API:

```js
import {
    createSparseStateConfig,
    hasStateProperty,
    normalizeComponentRangeValue,
    pickComponentStatePatch,
    resolveComponentStateConfig
} from ".../public/components";
```

Практический смысл:

- `resolveComponentStateConfig(input)` принимает и `{state: {...}}`, и прямой
  state object из constructor/buildFromEnvironment
- `hasStateProperty(state, key)` корректно видит `0`, `false` и пустую строку
- `pickComponentStatePatch(state, fields)` собирает whitelist patch для
  `SET_STATE`/transport adapter без truthy-проверок и лишних полей
- `normalizeComponentNumber/String/Boolean/Range/RangeValue` задают единый
  способ нормализации простых values
- `createSparseStateConfig(model, fields)` помогает сохранять только отличия от
  defaults, не раздувая config

Helper-ы не заменяют model/root API. Компонент все равно должен иметь свои
доменные методы (`setValue`, `requestSetValue`, `getValueDescriptor`) и свои
имена событий/команд.

Минимальный рецепт для своего value-control:

- model хранит canonical state и нормализует его через `ComponentValueSupport`
- root принимает config через `resolveComponentStateConfig(data)` и
  `buildFromEnvironment()`
- root отдает `getValueDescriptor()` и локальные mutators: `setValue()`,
  `setRange()`, `setLabel()` или их предметные аналоги
- root request helpers (`requestSetValue()`, `requestSetState()`) отправляют
  semantic command с `meta.target` через runtime helper, а без sender вызывают
  тот же локальный root API
- `SET_STATE` принимает только whitelisted поля через
  `pickComponentStatePatch(state, fields)`
- template держит стабильные роли для input/value projection; DOM не становится
  canonical state

## 3. Root API говорит доменными словами

Публичный API root-компонента должен быть в терминах предмета компонента:

- `get...Descriptor()`
- `get...Descriptors()`
- `get...ById()`
- `select...()`, `update...()`, `move...()`
- `requestSelect...()`, `requestUpdate...()`, `requestMove...()`

Не отдавай наружу внутреннюю форму детей, если можно отдать descriptor или
предметный метод.

## 4. Request helpers идут через runtime helper

Если действие может быть command/request в runtime, root-компонент должен иметь
`request...()` метод. Для обычных semantic command используй
`requestRuntimeCommand()`, а не ручную сборку envelope.

```js
requestSetValue(value) {
    if (!Number.isFinite(value)) {
        return false;
    }

    return this.requestRuntimeCommand(
        "MY_PANEL_SET_VALUE",
        {value},
        () => this.setValue(value)
    );
}
```

Что это дает:

- при наличии sender команда уходит в bus с canonical `meta.target`
- используется runtime room компонента
- без runtime есть local fallback
- root API остается одинаковым для runtime и unit-тестов

Если компоненту нужен свой descriptor/factory, например transient command или
особый replay shape, используй нижележащий `requestRuntimeIntent()` и передай
свою `create...JobMessage` фабрику.

```js
function createPreviewJobMessage(name, meta, options = {}) {
    return createJobMessage(name, {
        meta,
        family: "command",
        room: options.room,
        semantic: "transient",
        transient: true,
        priority: 9
    });
}

requestPreviewValue(value) {
    return this.requestRuntimeIntent(
        "MY_PANEL_PREVIEW_VALUE",
        {previewValue: value},
        createPreviewJobMessage,
        () => false
    );
}
```

Если settings/inspector-компонент должен отправить command другому root
component-у, не подставляй `meta.target` вручную. Используй
`requestRuntimeCommandToTarget()` или `requestRuntimeIntentToTarget()`:

```js
requestPatchSurfaceNode(surfaceTarget, nodeId, patch) {
    return this.requestRuntimeCommandToTarget(
        "HTML_SURFACE_PATCH_NODE_ATTRIBUTES",
        surfaceTarget,
        {nodeId, patch}
    );
}
```

## 5. Facts/events публикуй через publishRuntimeFact

Наблюдения о случившемся не должны выглядеть как request helper.

```js
publishValueChanged() {
    return this.publishRuntimeFact(
        "MY_PANEL_VALUE_CHANGED",
        this.getValueDescriptor()
    );
}
```

`publishRuntimeFact()` не добавляет `meta.target`: facts/events являются fan-out
наблюдениями, а source задается runtime sender context. Для обычных semantic
facts отдельная фабрика не нужна; если fact имеет специальный descriptor,
передай свою `create...JobMessage` фабрику третьим аргументом.

## 6. UI вызывает root API

UI знает template roles и DOM, но не владеет доменным состоянием.

Хорошо:

```js
let button = component.getRoleTarget("action");
button.addEventListener("click", (event) => {
    event.preventDefault();
    component.requestSetValue(component.getValue() + 1);
});
```

Плохо:

```js
button.addEventListener("click", () => {
    component.model.value++;
    button.dataset.value = component.model.value;
});
```

UI может синхронизировать прямые structural parts своего root-компонента, но не
ходит внутрь дочерних компонентов.

Внутри UI ищи элементы через `component.getRoleTarget(role)`, а не через
hardcoded `querySelector("[data-ym-role=...]")`. Тогда компонент переживет
замену template/theme, если новый template сохраняет role contract.

### Renderer/editor context для коллекций

Для `List`, `Tree` и `Table` custom renderer/editor получает context object. Это
публичная граница для checkbox/input/dropdown внутри строки, node или cell:

- context содержит root `component`, текущий descriptor snapshot
  (`item`/`node`/`cell`), `index` или `rowIndex`/`columnIndex`, `element` и
  `document`
- свежий snapshot читается через `getItemDescriptor()`,
  `getNodeDescriptor()` или `getCellDescriptor()`
- изменения идут через callbacks: `updateItem(patch)`, `updateNode(patch)`,
  `updateCell(value)`, `selectItem()`, `selectNode()`, `toggleNode()`,
  `selectCell()`
- cell editor дополнительно получает `commitCell(value)` и `cancelEdit()`

Renderer/editor может вернуть DOM node, string или сам заполнить `element` и
вернуть `true`. Он не должен хранить canonical state в DOM и не должен менять
model напрямую; callback-и идут в root request API и дальше в semantic command,
если компонент подключен к runtime.

## 7. Template roles являются контрактом разметки

Компонент должен иметь role template с обязательными role markers. Тогда проект
сможет заменить HTML при инициализации через theme/template contract, не ломая
логику компонента.

```js
getBuiltinRoleTemplate() {
    return createDataRoleTemplate({
        html: [
            '<section data-ym-role="panel-root">',
            '  <output data-ym-role="panel-value"></output>',
            '  <button data-ym-role="panel-action"></button>',
            '</section>'
        ].join(""),
        roles: {
            root: "panel-root",
            value: "panel-value",
            action: "panel-action"
        },
        defaultRole: "root"
    });
}
```

Не завязывай поведение на случайные классы темы. Классы - визуальная часть,
`data-ym-role` - контракт. `createDataRoleTemplate()` подходит для обычного
случая, где каждый role key соответствует одному `data-ym-role` marker.
Для сложных selectors, например role + дополнительный attribute, используй
низкоуровневый `createRoleTemplate()`.

## 8. Composite root знает только direct children

Если компонент состоит из полезных дочерних компонентов, root может знать их
только как direct children по роли, runtime target или публичному API ребенка.

Хорошо:

```js
getEditorByTarget(target) {
    return this.getChildByRuntimeTarget(target, "editor");
}

describeEditorTarget(target) {
    return this.describeChildRuntimeTarget(target, "editor");
}
```

Если `pluginId` совпадает у нескольких direct children, single lookup должен
оставаться неоднозначным. Используй точный `{pluginId, instanceId}` или plural
lookup:

```js
let matches = this.getChildrenByRuntimeTarget("EditorPanel");
let exact = this.getChildByRuntimeTarget({
    pluginId: "EditorPanel",
    instanceId: "editorA"
});
```

Не делай так:

```js
this.getChildInRole("editor").getChildInRole("content").someInternalMethod();
```

Если внешний код нуждается в действии внутри child, добавь root-level метод или
descriptor у владельца.

## 9. DnD логика живет в Program hooks

Drag/drop поведение компонента настраивается через `DraggableProgram` и
`DropZoneProgram`.

Правило:

- `dragCondition()` решает, можно ли начать drag
- `dropCondition()` решает, можно ли drop в эту позицию
- `createGhost()`/ghost hooks отвечают за preview
- итоговый `drop()` вызывает публичный root API владельца

Drop не должен вручную мутировать DOM или model, если есть root request helper.

```js
drop(draggable, fromOwner, oldIndex, oldRole, toOwner, newIndex, newRole) {
    return toOwner.requestMoveItem(draggable.getId(), newIndex);
}
```

Pointer hover, ghost placement, native drag image и threshold не являются
bus/replay messages. Итоговая доменная операция может быть command/request.

Для диагностики и проверки template wiring компонент может показать свои DnD
возможности через `component.getDndCapabilityDeclarations()` и
`container.getDropZoneProgramNames()`:

```js
component.getDndCapabilityDeclarations()
container.getDropZoneProgramNames()
createDndTemplateDiagnostics(component)
```

Это отдельный component-level API, не runtime `getCapabilityDeclarations()`.
Runtime capability resolver не должен отвечать за pointer/hover DnD.
Если после смены шаблона `findContext`/dropzone ведет себя странно, сначала
проверь `createDndTemplateDiagnostics(component)`: она ловит рассинхрон
`data-dnd-dropzone`, `data-dnd-role`, `data-dnd-draghandle` и program names.

Не смешивай четыре имени:

- component acceptance identity: `draggableComponent.getName()`
- draggable program name: `DraggableProgram.getName()`
- drop-zone program name: значение `data-dnd-dropzone`
- drag handle marker: значение `data-dnd-draghandle`

`DropZoneProgram.getAcceptable()` сравнивается с именем компонента, а не с
program name и не с handle marker.

Для external/native payload-ов, например файлов из `DataTransfer.files`, не
создавай fake component. Drop zone принимает payload name (`native:files`) через
`getAcceptable()` и реализует `dropPayloadCondition()` / `dropPayload()`.
Raw `File` objects обрабатываются локально компонентом; для replay публикуй
descriptors или resource ids, если это нужно продукту.

## 10. Runtime identity задавай явно

Для каждого экземпляра компонента в runtime:

```json
{
    "component": "MyPanel",
    "role": "right",
    "runtime": {
        "pluginId": "MyPanel",
        "instanceId": "rightMyPanel",
        "room": "workspace.myPanel"
    }
}
```

`pluginId` - definition/class/use-case identity. `instanceId` - конкретный
экземпляр. Если в системе два `MyPanel`, у них могут быть одинаковые `pluginId`,
но разные `instanceId`.

## 11. Минимальный набор тестов для нового компонента

Перед тем как считать компонент готовым для платформы, закрой:

- model/root state через descriptor и mutator
- UI action вызывает root `request...()` helper
- request helper отправляет command через `requestRuntimeCommand()` или
  custom `requestRuntimeIntent()` и имеет local
  fallback
- fact/event публикуется через `publishRuntimeFact()`
- template roles есть и обязательные markers валидируются
- если есть direct child components, lookup идет через role/runtime target и
  diagnostics показывает ambiguity
- если есть DnD, Program hooks вызывают root request API, а не DOM/model mutation
- `toConfig()` сохраняет `runtime.pluginId`, `runtime.instanceId`, `room`

## 12. Чего не делать

- не читать и не менять `component.components` напрямую
- не возвращать старые generic lookup-и по id/index ради удобства
- не обходить дерево через цепочки `getChild...().getChild...()`
- не строить bus envelope вручную в полезном root-компоненте
- не использовать `event.payload` как fallback для component command meta
- не хранить canonical state в DOM
- не делать template classes частью поведения
- не смешивать `target` с top-level `pluginId`/`instanceId`

## 13. Быстрая проверка reference

```sh
npm test -- tests/components/ComponentAuthoringReference.test.js
```

Этот тест является минимальным executable contract для component authoring:
leaf/root MVC, request/fact helpers, DnD hooks, template roles и composite
direct-child coordination.
