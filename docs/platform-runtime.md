# Runtime плагинов

Этот документ описывает, какими должны быть плагины в платформе и как они должны
общаться между собой. Он намеренно не описывает DnD, popup positioning, конкретный
редактор или готовый продукт.

Главная цель сейчас - убрать жесткость runtime так, чтобы один и тот же тип
компонента можно было использовать в системе много раз без конфликтов.

## Плагин

Плагин - это runtime-участник системы.

Плагином может быть:
- полезный корневой компонент
- скрытый сервис
- transport adapter
- automation/replay участник
- capability provider
- lazy/surrogate endpoint

Полезный корневой компонент считается плагином даже тогда, когда у него пока нет
сообщений шины. Если компонент может быть самостоятельной единицей композиции, он
должен иметь runtime identity.

Примеры полезных компонентных плагинов:
- `TabbedPane`
- `MenuBar`
- `Palettes`
- `Instruments`
- будущий property panel
- будущий editor/document host

Внутренние structural parts полезной единицы не обязаны становиться отдельными
плагинами, если без корневого компонента они не имеют самостоятельного смысла.

## Runtime identity

`component` в env config - это строительный тип: какой класс создать.

`pluginId` - это id plugin definition. Для компонентных плагинов он может
совпадать с классом компонента, но не обязан. Если два `TabbedPane` выполняют
разные роли и имеют разные сообщения/capabilities, им нужны разные `pluginId`,
например `WorkspaceTabs` и `InspectorTabs`.

`pluginId` не является уникальным runtime-экземпляром.

`instanceId` - это id конкретного runtime-экземпляра. Именно он отличает один
экземпляр `WorkspaceTabs` от другого экземпляра `WorkspaceTabs` в той же системе.

Для компонентных плагинов стабильный экземпляр в layout/component config
задается как `runtime.instanceId`. Старый `runtime.instanceName` больше не
является transitional input. Внутренний component API использует
`setRuntimeInstanceId()` / `getRuntimeInstanceId()` и прямой runtime contract
component instance отклоняет `instanceName` как alias.

`room` - это логическая область маршрутизации и кооперации. Несколько экземпляров
одного `pluginId` могут принимать одинаковые semantic messages, если они находятся
в разных rooms или явно адресованы разным `instanceId`.

Пример:

```json
{
    "component": "TabbedPane",
    "runtime": {
        "pluginId": "WorkspaceTabs",
        "instanceId": "workspaceTabs",
        "room": "workspace.host",
        "transport": {
            "accept": {
                "TABBED_PANE_SELECT_TAB": {
                    "family": "command"
                }
            },
            "publish": {},
            "subscribe": {}
        },
        "capabilities": [
            {
                "name": "workspace-host",
                "scope": "global",
                "actions": [
                    "open-context",
                    "select-context",
                    "close-context"
                ]
            }
        ]
    }
}
```

Правило: `pluginId != instanceId`.

Еще одно правило: `component` и `pluginId` не одно и то же. Один component class
может быть основой для многих plugin definitions.

Новые project-level компоненты должны добавляться через `ComponentFactory`, а не
через правку core factory под каждый продукт. `PlatformBootstrap` может получить
расширенную factory и собрать env tree с компонентами конкретного проекта.

Project-level transport adapters должны добавляться через
`ComponentTransportParticipantFactory`. Нельзя расширять core `instanceof`-цепочку
под каждый новый продукт. Если adapter объявляет default transport descriptors без
явного `room`, они наследуют `runtime.room` component instance; глобальные
маршруты нужно объявлять через `scope: "global"` явно.

`getName()` нельзя считать canonical identity. Если нужен тип плагина, используется
`pluginId`. Если нужен конкретный участник, используется `instanceId`.

Generic runtime target normalizer принимает canonical `target` и прямую короткую
форму `{pluginId, instanceId}` только как разные входные формы. Объект, где
nested `target` задан вместе с top-level `pluginId`/`instanceId`/`instanceName`,
отклоняется: identity не должна жить в двух местах сразу.
В runtime target поле `instanceName` не является alias для `instanceId`: такие
ссылки отклоняются, даже если значение совпадает с существующим runtime
`instanceName`.

Runtime contract живого component instance принадлежит самому instance. Global
`PluginDefinitionRegistry` не должен быть единственным источником instance-specific
`room`, `transport` и `capabilities`: несколько экземпляров одного `pluginId`
могут иметь разные rooms. Поэтому router и capability resolver сначала используют
descriptor живого instance. Для deferred/catalog сценариев registry и bootstrap
`PluginDefinitionCatalog` могут хранить несколько definitions одного `pluginId`,
если у них есть canonical `runtime.instanceId`; `runtime.instanceName` в plugin
definition больше не является transitional input. Lookup по одному `pluginId`
остается fallback и не должен использоваться там, где нужен конкретный instance.
Live runtime instance identity читается только из canonical API/fields:
`getInstanceId()`, `getRuntimeInstanceId()` или `instanceId`. Runtime object
`getInstanceName()` и `instanceName` не являются alias для instance identity.

Если одному `pluginId` соответствует несколько definitions или deferred records,
pluginId-only lookup не должен выбирать первый попавшийся record. В таких местах
нужно использовать `instanceId` или list API (`getDefinitionsByPluginId`,
`listByPluginId`) и затем явно выбрать нужный instance.

То же правило действует для live instances. `getInstanceByPluginId(pluginId)` и
`PluginInstanceResolver.resolve(pluginId)` возвращают instance только когда он
единственный. Если live instances несколько, нужно использовать `instanceId` или
list API `getInstancesByPluginId` / `resolveAllByPluginId`.

Runtime-control messages (`SET_PLUGIN_ACCEPTING_MESSAGES`,
`SET_PLUGIN_SUBSCRIPTIONS_ENABLED`) адресуют live instance только через
`meta.target.pluginId` и `meta.target.instanceId`. Top-level
`meta.pluginId`/`meta.instanceId` в таких bus messages не являются canonical
input и отклоняются вместо выбора target.

Reference resolver должен сохранять `instanceId` в descriptor/presentation и
уметь адресовать deferred definition по одному `instanceId`, если по нему можно
однозначно восстановить `pluginId`.

Debug API при описании live instance тоже должен искать definition по runtime
target `{pluginId, instanceId}`. Иначе repeated live instances без embedded
definition descriptor потеряют instance-specific transport/capabilities.

Menu/free-command bindings, которые выводят family/room из plugin definition,
тоже должны хранить runtime target. Если несколько definitions одного `pluginId`
принимают одинаковый command message, descriptor lookup по одному `pluginId`
считается неоднозначным. Внутренний command spec меню хранит владельца команды в
`target`, а не дублирует `pluginId`/`instanceId` рядом с ним. При отправке
free-command меню переносит этот runtime target в `meta.target`; `command.data`
не должен задавать другой `target`.

Plugin definition `registerMeta` тоже хранит runtime identity только в
`registerMeta.target.pluginId` и `registerMeta.target.instanceId`, но это
derived copy из canonical `runtime.instanceId`, а не отдельный источник input.
Top-level
`registerMeta.pluginId`/`registerMeta.instanceId`/`registerMeta.instanceName`
не являются runtime contract и отклоняются. `registerMeta.target.instanceName`
и definition-level `target.instanceName` также отклоняются. Если
`registerMeta.target.instanceId` или definition-level `target.instanceId`
присутствуют, они должны совпадать с `runtime.instanceId` и не могут заменить
его. Top-level `definition.instanceId`/`definition.instanceName` не являются
canonical input и отклоняются. В plugin definitions instance identity читается
только из `runtime.instanceId`.
`registerMeta.self`, `registerMeta.loader` и
`registerMeta.dependency` остаются соседними секциями metadata, но не источниками
identity.

Assembly entries тоже target-aware. Identity assembly entry объявляется только в
`target`: `target.pluginId` обязателен, `target.instanceId` нужен для конкретного
runtime instance. Несколько assembly entries одного `pluginId` допустимы, если
они различаются `target.instanceId`. Если catalog содержит несколько definitions
одного `pluginId`, assembly entry должен указать instance target; target с одним
`pluginId` без `instanceId` считается неоднозначным. Меню и presentation fallback
из assembly должны адресовать тот же runtime target, что и definition/instance.
Каноническая форма assembly placement fallback для panel/command hosts -
`presentation.placementArea`. Top-level `placementArea` в assembly не является
частью runtime config contract и отклоняется как неоднозначный legacy input.
Top-level `pluginId`/`instanceId`/`instanceName` в assembly entry тоже не являются
canonical input и отклоняются. Все canonical instance identity поля внутри одного
assembly entry (`target.instanceId`, `runtime.instanceId` и
`overrides.runtime.instanceId`) должны указывать на один и тот же runtime
participant. `runtime.instanceName` и `overrides.runtime.instanceName` в assembly
entry не являются transitional input и отклоняются. Normalized assembly entries
хранят identity только в `target`;
downstream assembly consumers должны читать их через runtime target helpers.
Assembly lookup references могут использовать
короткую форму `{pluginId, instanceId}` или wrapper `{target: {...}}`, но не обе
формы в одном объекте. `target.instanceName` в assembly entry и `instanceName` в
lookup reference не являются alias: конкретный instance указывается только через
`instanceId`.

Plugin config в runtime config имеет только canonical форму объекта:
`plugins.catalog` содержит plugin definitions, `plugins.assembly` содержит
runtime assembly entries. Array shorthand, где весь `plugins` config является
списком definitions, не является частью runtime contract и отклоняется.

Assembly config можно диагностировать до bootstrap/publish через
`diagnosePluginAssemblyConfig(pluginsConfig)` или
`RuntimeConfig.getPluginAssemblyDiagnostics()`. После запуска тот же смысл
доступен в debug API как
`__CH_BOOTSTRAP_DEBUG__.runtime.getPluginAssemblyDiagnostics()`. Диагностика
показывает повторяющиеся catalog/assembly targets, assembly entries без catalog
definition, неоднозначные pluginId-only ссылки на catalog, mismatch между
`pluginId` и `manifest.identity.id`, mismatch внутри assembly runtime target, а
также lazy targets без `self.src`/`overrides.self.src`.
Runtime debug API также дает общий снимок `runtime.getHealth()`: он объединяет
assembly diagnostics, layout diagnostics, theme diagnostics, deferred health,
dispatch error log, route table diagnostics, текущую causality policy, replay
policy diagnostics и live causality diagnostics summary в
`healthy/status/summary/issues/checks`.
Для отладки фактической wiring-карты после bootstrap есть
`__CH_BOOTSTRAP_DEBUG__.runtime.getRoomMap()`. Это live snapshot, а не чтение
исходного env config: он группирует по `roomKey` component instances, runtime
plugin descriptors, deferred/surrogate endpoints, owner/fan-out route entries и
subscription routes. Поэтому через него видно, какие rooms получились после
defaults, assembly overrides, lazy activation и external host handoff.
Если нужна не room-группировка, а живое дерево компонентов, есть
`getComponentTree()` и табличный `getComponentTreeRows()`: они показывают
`path`, `parentPath`, `role`, component/config name, runtime target, room и
visibility. Это удобно для альтернативных product shells, где, например,
`MenuBar` вообще отсутствует.
`getRoomMapRows()` дополнительно показывает transport declaration counters:
`acceptDeclarations`, `publishDeclarations`, `ownerPublishDeclarations`,
`fanOutPublishDeclarations`, `subscribeDeclarations`. Это важно для
owner-routed outgoing commands: `publish.command` не создает route, но остается
видимым как исходящая декларация plugin-а.
Для быстрого console view есть табличная проекция:
`console.table(__CH_BOOTSTRAP_DEBUG__.runtime.getComponentTreeRows())` или
`console.table(__CH_BOOTSTRAP_DEBUG__.runtime.getRoomMapRows())`.
Для DnD wiring есть отдельный live snapshot:
`__CH_BOOTSTRAP_DEBUG__.runtime.getDndTemplateDiagnostics()` и табличный
`getDndTemplateDiagnosticsRows()`. Он идет по фактическому component tree после
bootstrap и показывает только компоненты, у которых есть DnD markers или DnD
capabilities: `draggableProgram`, количество `data-dnd-draggable`,
`data-dnd-draghandle`, `data-dnd-dropzone`, registered drop-zone programs и
`issueCodes`. Для быстрой проверки шаблонов удобно вызвать
`console.table(__CH_BOOTSTRAP_DEBUG__.runtime.getDndTemplateDiagnosticsRows())`.
`checks.routing.diagnostics` показывает тот же route table snapshot, что
`runtime.getRouteTableDiagnostics()`, а `summary` содержит компактные счетчики
rooms, owner/fan-out/unknown routes, unscoped routes, subscription routes и
subscriber routes. Routing health дополнительно проверяет структуру route
table: owner route должен иметь runtime identity владельца, fan-out route
должен иметь runtime identity publisher-а, subscribers должны иметь runtime
identity, а unknown route type становится error issue.
Эти routing issues попадают в общий плоский `issues` список и в
`checks.routing.issues`; счетчики лежат в `summary.routingIssues`,
`summary.routingErrors` и `summary.routingWarnings`. Пустой fan-out route без
подписчиков сам по себе не считается health issue: publisher может быть
объявлен раньше подписчиков. `checks.causalityPolicy.diagnostics`
показывает тот же snapshot, что `runtime.getCausalityPolicyDiagnostics()`, а
`summary` содержит компактные счетчики tracked correlations/signatures,
repeated signatures и близость к limit. Эти счетчики сами по себе не делают
health unhealthy. `checks.replayPolicy.diagnostics` показывает effective replay
policy без records: active policy packs, allowlist size, remap counts и
effective causality policy sources. Компактные счетчики лежат в
`summary.replayPolicyPackCount`, `summary.replayAllowlistCount`,
`summary.replayRemapRuleCount` и `summary.replayCausalityBlockGraphWarningCount`;
они нужны для выбора strict replay defaults и сами по себе не делают health
unhealthy. Layout config можно диагностировать через
`diagnoseRuntimeLayoutConfig(jsonObject)`,
`RuntimeConfig.getLayoutDiagnostics()` или
`__CH_BOOTSTRAP_DEBUG__.runtime.getLayoutDiagnostics()`. Layout diagnostics
показывает top-level layout fields, normalization errors, duplicate runtime
targets внутри `layout.children` и `runtime.instanceName` aliases. Theme config
можно диагностировать через `diagnoseRuntimeThemeConfig(jsonObject)`,
`RuntimeConfig.getThemeDiagnostics()` или
`__CH_BOOTSTRAP_DEBUG__.runtime.getThemeDiagnostics()`. Theme diagnostics
показывает ошибки `theme.templatePack`, `theme.templates`, отсутствующие
required role markers и role selector mismatches до создания компонентов.
Built-in pack, например `theme.templatePack: "studio"`,
разворачивается в обычные template descriptors; явные `theme.templates`
перекрывают шаблоны из pack-а. Bootstrap применяет результат как полный
replacement map: если тема объявлена, старые глобальные template registrations
заменяются ровно этим набором; явный `theme.templates: {}` без pack-а очищает
их. Если theme config отсутствует, ручная инициализация `ThemeManager` перед
bootstrap сохраняется. Публичный runtime вход для авторов приложений -
`Yoomount.theme`; там доступны `ThemeManager`, `createRoleTemplate`,
`createDataRoleTemplate`, diagnostics и built-in pack resolver. Template replacement применяется до
создания frame/layout, поэтому действует и на компоненты, которые появляются
глубже из `layout.children` или component state, например `Slot` из
`Palettes.state.slots`. `issues` является плоским нормализованным списком
проблем из assembly/layout/theme/routing/deferred/dispatch/collector checks, а
`checks` сохраняет детальный drill-down. Для deferred-specific options можно передать
`runtime.getHealth({ deferred: { includeOptional: true } })`. Health
snapshot fail-soft: если отдельная диагностика падает, `getHealth()` не падает
сам, а добавляет `diagnostic-collector-error` в `issues`, помечает
соответствующий `checks.*.error` и увеличивает `summary.diagnosticErrors`.
При запуске platform bootstrap assembly/layout/theme diagnostics являются guard-ом:
unhealthy config останавливает bootstrap до создания frame/bus, чтобы конфликт
runtime identity не превращался в частично собранное окно.

Runtime-registered component definition не должен объявляться singleton.
Singleton может быть осознанной политикой конкретного plugin definition, но не
правилом для component type.

Runtime control messages должны адресовать конкретный instance через
`target.instanceId`, если один `pluginId` имеет несколько live instances.
PluginId-only target в таких командах является неоднозначным и должен быть
отклонен, а не случайно применен к первому найденному instance. Session lifecycle
history тоже хранит identity в `history[].target`; top-level
`history[].pluginId`/`history[].instanceId` отклоняется и не является fallback
input.

Placement-команды, которые просят panel/host показать plugin, тоже должны
передавать runtime target. Каноническая форма command `meta` для placement
input:

```json
{
    "target": {
        "pluginId": "InspectorTool",
        "instanceId": "rightInspectorTool"
    },
    "placementArea": "instruments"
}
```

PluginId-only placement допустим только как короткая форма для заведомо
однозначного plugin definition. Runtime-created menu/placement messages должны
передавать identity только через `meta.target`; top-level `pluginId` и
`instanceId` рядом с `target` не являются canonical output. Если вход передает
top-level identity рядом с `target`, такой input отклоняется как раздвоенный.
Panel/host transport adapters не восстанавливают placement target из top-level
`meta.pluginId`/`meta.instanceId`: bus message без `meta.target` не выбирает
hosted plugin. То же правило действует для `REGISTER_COMPLETE`, когда panel или
`ExternalPluginHost` пытается привязать ранее deferred target.
Owner-routed bus messages тоже проверяют сам контейнер `meta`: top-level
`meta.pluginId`/`meta.instanceId`/`meta.instanceName` отклоняется, даже если route
в комнате сейчас единственный и даже если рядом есть совпадающий `meta.target`.
Иначе старый payload мог бы случайно пройти как "сообщение без target" и
сломать replay/remap для repeated instances.

Debug API должен показывать repeated instances явно. В
`__CH_BOOTSTRAP_DEBUG__.plugins.listPlugins()` и
`describePluginInstances(pluginId)` descriptor содержит `pluginId`, `instanceId`,
`room`, transport descriptors, capabilities и capability requirements конкретного
live instance.

External plugins - это такой же runtime participation layer, как component
plugins, но с пользовательской технологией внутри: React, jQuery, iframe,
legacy widget или любой другой runtime. Их нельзя сводить к panel placement.
Есть два основных режима:

1. Visible external plugin размещается в component tree через платформенную
   оболочку `ExternalPluginHost`. Host является обычным component plugin,
   участвует в layout ownership, имеет parent/role/state, а сам external plugin
   остается runtime target внутри `state.target`:

```json
{
    "component": "ExternalPluginHost",
    "role": "right",
    "runtime": {
        "pluginId": "ReactEditorHost",
        "instanceId": "reactEditorHost",
        "room": "workspace.react.editor.host"
    },
    "state": {
        "target": {
            "pluginId": "ReactEditor",
            "instanceId": "reactEditor"
        },
        "runtimeProfile": "dom-bound",
        "hiddenBindingMode": "keep-bound"
    }
}
```

2. Headless external plugin не обязан появляться в `layout.children`. Он может
   жить только в `plugins.assembly`, слушать bus, работать в room, логировать,
   синхронизировать или интегрироваться с внешней системой. В component tree он
   появляется только если ему действительно нужен component ownership: parent
   lifecycle, UI slot, host API или сохранение state вместе с layout.

Если внешнему плагину нужен component ownership, но его UI не должен быть
видимым сразу, `ExternalPluginHost.state.visible` можно выставить в `false`.
Host останется в layout/runtime tree и сохранит `state.target`, но не будет
монтировать target и занимать место в теме до явного показа.

По умолчанию скрытие host-а работает как lazy detach: внешний plugin
развязывается и при следующем показе будет привязан заново. Для тяжелых
DOM-bound редакторов можно задать
`ExternalPluginHost.state.hiddenBindingMode = "keep-bound"`. Тогда переход
visible -> hidden не удаляет hosted plugin container и не вызывает
`terminate`/`offEventListeners`; plugin получает только
`componentHidden(event, context)`, а при возврате -
`componentVisible(event, context)`. Реальный DOM removal по-прежнему остается
границей `offEventListeners`.

В момент binding-а visible external plugin получает lifecycle context вторым
аргументом hook-ов `init(component, context)`, `terminate(component, context)`,
`onEventListeners(component, context)`, `offEventListeners(component, context)`,
`componentVisible(event, context)`, `componentHidden(event, context)` и
опционального `componentLayoutChanged(event, context)`. Для
React/Monaco wrapper-а основной entrypoint - `context.element`: DOM root,
который вернул сам plugin через `getHtml()`. Context также содержит
`host`, `component`, `plugin`, `target`, `hostTarget`, `room`, `visible`,
`inserted`, `runtimeProfile`, `pluginDefinition`, `ownerContext`, `sender` и
`sendMessage(message)`. Внешний plugin не должен искать host через
`component.getParent()`: при первом `init` wrapper уже имеет DOM root и target,
но parent attachment может еще не быть developer-facing контрактом.
`ownerContext` - это context прямого владельца host-а, если владелец его
предоставляет. Например `EditorShell` передает туда tab context:
`tabId`, descriptor, `contextData`, `tabApi` и live content handle. При смене
owner context host вызывает `ownerContextChanged(event, context)` у внешнего
plugin-а; `DomBoundExternalPlugin` прокидывает это в hook
`onOwnerContextChanged(event, context)`. Внешние editor wrappers должны брать
identity открытого документа из `context.ownerContext.contextData`, например
`resourceUri` и `language`, а не искать активный tab через parent tree. Если
owner context меняет resource identity у уже смонтированного DOM-bound editor-а,
wrapper отвечает за переключение своего внутреннего document/model handle.
Page-builder/iframe wrappers используют тот же путь для текущего выбранного
участка или viewport, например `selectedNodeId` и `viewportId`: эти значения
должны идти через owner context и `publishOwnerContextFact(...)`, а не через
обход дерева компонентов.
Для платформенного HTML/iframe selection baseline добавлен generic
`HtmlSurface`: он хранит `documentHtml`, `selectedNodeId`, `viewportId` и
`resourceUri` в модели, локально обрабатывает iframe pointer/click в UI, а в
runtime пропускает только semantic `HTML_SURFACE_SELECT_NODE`,
`HTML_SURFACE_CLEAR_SELECTION`, `HTML_SURFACE_PATCH_NODE_ATTRIBUTES` и
`HTML_SURFACE_SELECTION_CHANGED`.
По умолчанию iframe блокирует скрипты (`sandbox="allow-same-origin"`). Для
доверенного preview можно включить `state.allowScripts: true`, тогда sandbox
становится `allow-same-origin allow-scripts`; это убирает browser error
`Blocked script execution ... allow-scripts`, но должно использоваться только
для доверенного HTML.
Selection fact несет не только ids, но и generic node descriptor:
`nodeId`, `tagName`, `attributes`, `textContent`, `parentNodeId`, `path`.
Inspector/settings plugins должны читать эти данные через root API или fact meta,
а не трогать iframe DOM напрямую.
Изменение атрибутов выбранного HTML-узла идет тем же путем:
settings/inspector отправляет `HTML_SURFACE_PATCH_NODE_ATTRIBUTES` с
`meta.nodeId` и `meta.patch`, `HtmlSurface` меняет модельный `documentHtml`,
перерисовывает iframe и публикует обновленный descriptor. `data-ym-node-id`
через patch не меняется, потому что это identity узла.
Generic `HtmlSelectionInspector` закрепляет этот путь как обычный компонент:
его можно визуально положить в `Palettes`, но runtime room оставить рядом с
`HtmlSurface`, чтобы он слушал `HTML_SURFACE_SELECTION_CHANGED` без обхода
component tree и без доступа к iframe DOM. Если инспектору задан
`state.surfaceTarget`, его settings-control может отправить
`HTML_SURFACE_PATCH_NODE_ATTRIBUTES` именно в этот `HtmlSurface` через
`meta.target`, поэтому UI остается сменяемым, а write path остается semantic
command-ом. Список редактируемых атрибутов задается через
`state.attributeControls`, например `data-component` и `data-source`; пустое
значение в control-е превращается в `patch.remove`.
`context.sender` и `context.sendMessage()` выбирают sender живого external
plugin, если он доступен через `plugin.getSender()` или `plugin.sender`; это
сохраняет runtime source внешнего plugin-а для исходящих сообщений. Если у
plugin-а sender еще недоступен, context использует sender wrapper-container-а
или самого host-а как fallback.

Для `dom-bound` runtime `onEventListeners` / `offEventListeners` являются
границами DOM-mount. `active-mounted` tab context, split/layout перестройка или
template rebuild могут вынуть host element из документа и позже вернуть новый
element без полной деактивации runtime target. Поэтому wrappers с DOM-bound
ресурсами, например Monaco, должны освобождать editor/listener/cache в
`offEventListeners` и монтироваться заново из свежего `context.element` в
`onEventListeners`. `componentLayoutChanged(event, context)` предназначен для
легкого relayout после reorder/resize, когда DOM root остался тем же. Скрытие
через `componentHidden(event, context)` не вызывает relayout: layout скрытого
DOM-bound editor-а часто видит нулевые размеры; следующий показ пройдет через
`componentVisible(event, context)` и выполнит один relayout.

Для внешних React/Vue/Monaco/React Flow wrappers есть public helper
`Yoomount.bus.DomBoundExternalPlugin`. Он не тянет конкретный UI framework в
core, но дает образцовый lifecycle skeleton: mount происходит только когда
`context.element.isConnected === true`, `offEventListeners` выполняет DOM-bound
unmount, `componentVisible` / `componentHidden` не уничтожают runtime, а
`componentLayoutChanged` вызывает relayout/remount если DOM root сменился.
Низкоуровневый `send(name, meta)` строит canonical runtime envelope, но для
обычной работы wrapper должен использовать intent helpers ниже.

Чтобы wrappers не обходили component parent tree и не парсили lifecycle object
вручную, `DomBoundExternalPlugin` дает helper API:
`getInstanceId()`, `getTargetMeta()`, `getLifecycleContext()`,
`getOwnerContext()`, `getOwnerContextId()`, `getOwnerContextData()`,
`getOwnerContextValue(name, fallbackValue)` и `createOwnerContextMeta(extra)`.
`getTargetMeta()` использует runtime-assigned `instanceId`, даже если wrapper
не прокинул `factoryContext.instanceId` в constructor. Например editor wrapper
может получить
`resourceUri` через `this.getOwnerContextValue("resourceUri")`, а активный
context id через `this.getOwnerContextId()`. Для отправки в bus base class дает
явные helpers: `publishFact(name, meta)`, `publishOwnerContextFact(name, extra)`
и `sendCommand(name, meta)`. Для owner-routed commands, адресованных другому
runtime participant, есть `createCommandMeta(target, extra)` и
`sendCommandTo(target, name, extra)`: они принимают target в canonical форме
`{pluginId, instanceId}` и не дают смешивать его с `extra.target`.
`publishOwnerContextFact` добавляет `target`, `contextId` и owner `contextData`,
а helper отправки берет `room`, `semantic`,
`transient` из outgoing descriptor. Эти typed helpers требуют, чтобы message name
был объявлен в `publish` descriptors wrapper-а; если нужно вручную отправить
экспериментальный envelope вне contract, остается низкоуровневый
`send(name, meta, options)`. `sendCommand` дополнительно требует canonical
`meta.target.pluginId` и `meta.target.instanceId`, потому что command messages
owner-routed и должны быть однозначны для repeated runtime instances.
`publish` descriptor с `family: "command"` является исходящей декларацией для
sender-а: он добавляет family/room/source и не создает fan-out route. Доставку
такого command делает `accept` route целевого participant-а. Если command нужно
наблюдать как широковещательное сообщение, descriptor должен явно указать
`routing: "fan-out"`, и это уже отдельный observable contract.
Для входящих command/subscription handlers base class дает canonical meta
helpers: `getMessageMeta(event)`, `hasMessageMetaValue(event, name)` и
`getMessageMetaValue(event, name, fallbackValue)`. Они читают только
`event.meta` или raw `event.body.meta`; `event.payload` не является fallback
для command contract.
`room` в constructor считается runtime/default transport room. Для subclasses,
которые переопределяют `getTransportMessageDescriptors()`, есть
`this.normalizeTransportDescriptors(...)`: он добавляет default room к
`accept`/`publish`/`subscribe`, кроме descriptors со `scope: "global"`.

### Author-facing wrapper contract

Для разработчика внешнего wrapper-а публичный путь такой:

- наследовать `Yoomount.bus.DomBoundExternalPlugin`
- объявить стабильный `pluginId`, `room`, `html` и, если instance заранее
  известен, `instanceId`; runtime-assigned `instanceId` все равно попадет в
  `getTargetMeta()`
- объявить принимаемые команды в `getTransportMessageDescriptors().accept`
- объявить исходящие facts/commands в `getTransportMessageDescriptors().publish`
- связать handlers через `getTransportHandlers().accept` или
  `getTransportHandlers().subscribe`
- монтировать стороннюю библиотеку только в `onMount(element, context)`
- освобождать DOM-bound ресурсы в `onUnmount(element, context)`
- выполнять resize/fit/layout в `onLayout(element, context)` или
  `onLayoutChanged(event, context)`
- читать документ/контекст владельца через `getOwnerContextId()`,
  `getOwnerContextData()` и `getOwnerContextValue(name, fallbackValue)`
- принимать входящие command values через `getMessageMetaValue(event, name)`
- публиковать состояние через `publishOwnerContextFact(name, extra)`
- отправлять owner-routed command другому participant через
  `sendCommandTo(target, name, extra)`

Не использовать в wrapper-е:

- обход component parent tree для поиска tab/editor/host
- ручную сборку `{head, body}` envelope для обычных typed messages
- `event.payload` как fallback для входящих commands
- top-level `pluginId`/`instanceId` рядом с `meta.target`
- DOM outside `context.element` как источник mount ownership
- `display:none`/detached DOM как сигнал, что heavy editor можно оставить без
  lifecycle unmount; для сохранения live DOM используйте `keep-bound`

Этот contract намеренно не зависит от React/Monaco/Vue. Платформа дает только
host context, runtime identity и bus helpers; конкретный framework остается
внутри external plugin bundle.

Reference-only UI/runtime dependencies such as React, ReactDOM, Monaco and
React Flow must not become platform core dependencies or imports. They may live
in external plugin bundles or dev/reference entries under `src/dev/*`; the
`yoomount` core entry and non-dev `src` modules stay framework-agnostic. Any
bundled reference entry that imports `src/dev/*` or `src/dev-local.js` must be
named with the `dev-` prefix.

Build entrypoints are split by intent:

- `npm run build` builds the reusable platform core only (`yoomount` and
  `queue-worker`) and cleans old `dist` assets before emitting.
- `npm run build:dev` builds the platform plus explicit dev/reference entries
  such as `dev-monaco-plugin` and local `dev-local` when that ignored file
  exists.
- `npm run dev` serves the same dev/reference target for the local smoke/demo
  shell.

Public package surface is intentionally narrow:

- package entrypoints (`main`, `browser`, `exports["."]`) point only to
  `dist/yoomount.js`; consumers use the browser runtime API from `Yoomount.*`
  (`Yoomount.components`, `Yoomount.bus`, `Yoomount.theme`, etc.)
- `dist/queue-worker.js` is published as the default queue transport worker
  asset, but not as a JavaScript module subpath
- source modules under `src/`, tests, smoke runners, scripts, local
  `src/dev-local.js`, `src/dev/*`, `docs/work/*` and generated dev bundles such
  as `dist/dev-*` are not package surface
- `package.json.files` is an explicit allowlist: runtime bundle, queue worker,
  public docs and tracked `examples/env` / `examples/plugins` fixtures only
- `npm run smoke:package` runs a real downstream install check: it builds core,
  packs the package into `/tmp`, installs the tarball into a temporary consumer,
  verifies the installed file allowlist and loads `dist/yoomount.js` in
  headless Chrome through `node_modules/yoomount`

Исполняемый authoring reference лежит в
`smoke/external-authoring-wrapper-plugin.js` и проверяется сценарием
`t20-external-plugin-authoring-contract`: wrapper намеренно не передает
`instanceId` в constructor, но получает runtime-assigned identity в
`getTargetMeta()`, читает owner context, принимает command через
`getMessageMetaValue`, публикует facts через `publishOwnerContextFact` и
отправляет command через `sendCommandTo`. Сценарий также держит второй owner с
тем же `pluginId`, чтобы проверить, что command доставляется именно в
`meta.target.instanceId`, а pluginId-only route для repeated owners считается
ambiguous.
Desktop markdown reference дополнительно проверяет обратный command-flow:
`DevMonacoMarkdownEditor` принимает `DEV_MONACO_REQUEST_SAVE`, читает
`saveTarget` из command meta и отправляет `DEV_MARKDOWN_SAVE_REQUESTED` через
`sendCommandTo` с owner context, resource/model URI и текущим markdown text.

Focused regression commands:

- `npm run smoke:external` runs the external wrapper baseline:
  React-like lifecycle, authoring contract and desktop markdown reference.
- `npm run smoke:markdown` runs only the desktop markdown reference:
  `TabbedPane -> EditorShell -> ExternalPluginHost -> Monaco wrapper`.

Минимальный wrapper:

```js
class ReactEditorPlugin extends Yoomount.bus.DomBoundExternalPlugin {
    constructor(context) {
        super({
            pluginId: "ReactEditor",
            title: "React editor",
            instanceId: context.instanceId,
            room: "workspace.react.editor",
            html: '<section class="react-editor-root"></section>'
        });
        this.value = "";
    }

    getTransportMessageDescriptors() {
        return this.normalizeTransportDescriptors({
            accept: {
                REACT_EDITOR_SET_VALUE: {
                    family: "command"
                }
            },
            publish: {
                REACT_EDITOR_READY: {
                    family: "fact"
                },
                REACT_EDITOR_CHANGED: {
                    family: "fact"
                },
                REACT_EDITOR_REQUEST_SAVE: {
                    family: "command"
                }
            }
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                REACT_EDITOR_SET_VALUE: (event) => this.acceptSetValue(event)
            },
            subscribe: {}
        };
    }

    onMount(element) {
        this.root = ReactDOM.createRoot(element);
        this.root.render(<Editor onReady={() => this.publishFact("REACT_EDITOR_READY", {
            target: this.getTargetMeta()
        })}/>);
    }

    onUnmount() {
        this.root.unmount();
        this.root = null;
    }

    acceptSetValue(event) {
        this.value = this.getMessageMetaValue(event, "value", "");
        this.publishOwnerContextFact("REACT_EDITOR_CHANGED", {
            valueLength: this.value.length
        });
    }

    requestSave(target) {
        this.sendCommandTo(target, "REACT_EDITOR_REQUEST_SAVE", {
            contextId: this.getOwnerContextId(),
            value: this.value
        });
    }

    onLayout() {
        // Monaco/React Flow/chart wrappers do their resize/fitView/layout here.
    }
}
```

Управлять таким host-ом можно platform-ui командами
`EXTERNAL_PLUGIN_HOST_SHOW`, `EXTERNAL_PLUGIN_HOST_HIDE` и
`EXTERNAL_PLUGIN_HOST_TOGGLE`. В этих командах `meta.target` указывает на
runtime identity самого `ExternalPluginHost`, а не на вложенный external plugin:

```json
{
    "name": "EXTERNAL_PLUGIN_HOST_TOGGLE",
    "family": "platform-ui",
    "room": "workspace.react.editor.host",
    "meta": {
        "target": {
            "pluginId": "ReactEditorHost",
            "instanceId": "reactEditorHost"
        }
    }
}
```

`presentation.placementArea` остается механизмом команды/presentation для
существующих panel hosts, но не является canonical способом описывать layout.
Top-level `placementArea` в assembly отклоняется. Canonical размещение видимого
external plugin - `layout.children` + `ExternalPluginHost`.

Если visible external plugin ленивый, его definition все равно должен быть в
`plugins.catalog`, а assembly entry должен хранить тот же runtime target, который
использует `ExternalPluginHost.state.target`. Bootstrap синхронизирует assembly
metadata до сборки layout, поэтому host может запросить activation по target даже
до того, как `DECLARE_PLUGIN_DEFINITION` уже обработан deferred runtime.

Menu payloads use the same target rule: `CREATE_MENU_ITEMS` and menu command
entries must declare plugin identity in `target`. Top-level
`pluginId`/`instanceId` on menu payloads or entries are rejected as ambiguous
legacy identity.

Если один catalog definition используется несколькими assembly entries, каждый
entry может задать свою `overrides.runtime.room`. Эта room становится default
для `transport.accept`, `transport.publish`, `transport.subscribe` и capability
declarations/requirements без явного `room`. Descriptor/declaration/requirement
с `scope: "global"` room не наследует. Это позволяет нескольким external plugin
instances одного `pluginId` иметь одинаковые message names/capabilities, но
работать в разных rooms.

## Компонент как плагин

Компонент в этой платформе - это иерархическая MVC-единица любой глубины.

Обычная граница:
- model хранит канонические данные
- controller/root component владеет публичным API
- UI отображает состояние и координирует только прямые известные части

Сложный компонент может содержать дочерние компоненты, а те могут содержать свои
дочерние компоненты. Внешний код не должен доставать нужное действие через цепочку
`getChild().getChild().method()`. Если действие или данные нужны снаружи, это
должно стать публичным API корневого компонента или явно объявленным capability.

Transport adapter не владеет доменной логикой. Он переводит сообщения шины в
публичный API владельца. Состояние меняет component/model/runtime owner.
Публичный API корневого компонента принимает доменные аргументы компонента, а не
сырой bus event. Форма сообщения шины остается внутри transport adapter.
Если adapter нужно преобразовать внешнюю ссылку вроде `index` в доменный id, это
тоже должен делать root component через публичный API, а не adapter через доступ
к дочернему компоненту.

Runtime config разделяет envelope и layout. Top-level `platform`, `mountSelector`,
`styles`, `plugins`, `automation` и другие системные секции не являются деревом
интерфейса. Canonical место для дерева интерфейса - `layout.children`;
top-level `children`, `runtime` и `roleOverrides` не являются входом runtime
config и не используются как layout. Runtime config с такими top-level полями
отклоняется как неоднозначный.

Component tree config должен быть полноценным контрактом сборки. Канонические
поля component node: `component`, `role`, `runtime`, `roleOverrides`, `state`,
`children`. `component` хранит construction name из `ComponentFactory`, `role`
задает прямую роль в родителе, `runtime` задает plugin identity/contract.
Нормализация требует непустые `component` и `role`; если `runtime` присутствует,
в нем должен быть непустой `pluginId`. При сборке вложенных узлов environment не
должен терять root/current definition, а `toConfig()` должен возвращать тот же
construction name, под которым component был создан из factory. `space` не
является canonical полем component node; для component placement используется
`role`.

`children` в component node описывает вложенные полезные component units. Оно не
должно использоваться как дамп внутренних structural parts владельца. Если
компонент сам управляет своими прямыми служебными частями, например `Palettes`
управляет `Slot`, а `Instruments` управляет `Tool`, их layout/UI-состояние
сохраняется в `state` владельца:

Внешний runtime/debug/application code должен читать такое состояние через
root-level API владельца. Для panel hosts это descriptor методы вроде
`Palettes.getSlotDescriptors()` / `getSlotDescriptorByPluginRef(...)`,
`Instruments.getItemDescriptors()` / `getItemDescriptorByPluginRef(...)` и
`ExternalPluginHost.getHostedPluginDescriptor()`.
Для исходящих owner-routed component intents базовый `Component` дает
`createRuntimeTarget()`: он формирует canonical `meta.target` из
`runtime.pluginId`/`runtime.instanceId` с fallback-ом на имя компонента.
Если нужен полезный компонент, размещенный внутри slot, владелец должен дать
предметный метод вроде `Palettes.getSlotComponents(slotId, role)`. Внешний код
не должен строить цепочку `getSlotBy...().getChildrenInRole(...)` ради доступа к
вложенной полезной единице.

```json
{
    "component": "Palettes",
    "role": "right",
    "state": {
        "position": "right",
        "sizeMode": "normal",
        "slots": [
            {
                "id": "palette-inspector",
                "target": {
                    "pluginId": "InspectorPanel",
                    "instanceId": "rightInspector"
                }
            }
        ],
        "selectedSlotId": "palette-inspector"
    }
}
```

Такой `state` принадлежит root component и должен восстанавливаться через его
публичный API. Полезные вложенные компоненты при этом остаются в `children`;
служебные `Slot`/`Tool` не протекают в дерево полезных компонентов.
Hosted plugin refs внутри panel state объявляются только в `target`. Top-level
`pluginId`/`instanceId` внутри `state.slots[]` или `state.items[]` не являются
canonical input и не используются как fallback. Для runtime model items `name`
тоже не является plugin identity fallback; hosted plugin identity живет в
`target`.

Если полезный компонент должен быть размещен внутри конкретного structural
`Slot`, slot state entry может объявить `children`. Эти nodes строятся внутрь
`Slot` по обычному component node контракту и проектируются в роль `control`
(`slot-content` в текущем template pack). Сам `Slot` при этом не становится
layout node и не сериализуется как `children` владельца:

```json
{
    "component": "Palettes",
    "role": "right",
    "state": {
        "slots": [
            {
                "id": "palette-bravo",
                "target": {
                    "pluginId": "BravoPanel",
                    "instanceId": null
                },
                "children": [
                    {
                        "component": "TabbedPane",
                        "role": "control",
                        "runtime": {
                            "pluginId": "InspectorTabs",
                            "instanceId": "inspectorTabs",
                            "room": "workspace.inspector.tabs"
                        }
                    }
                ]
            }
        ]
    }
}
```

Для `TabbedPane` вкладки тоже являются state владельца, а не дочерними полезными
component nodes. Каноническая форма - `state.contexts`; содержимое вкладки, если
оно является компонентом, живет внутри конкретного context entry:

```json
{
    "component": "TabbedPane",
    "role": "right",
    "state": {
        "contentSwitchStrategy": "active-mounted",
        "contexts": [
            {
                "contextId": "inspector",
                "title": "Inspector",
                "content": {
                    "component": "InspectorPane",
                    "runtime": {
                        "pluginId": "InspectorPane",
                        "instanceId": "rightInspectorPane",
                        "room": "workspace.inspector"
                    }
                }
            }
        ],
        "activeContextId": "inspector"
    }
}
```

`TabContainer`, `Tab` и mounted tab content не должны протекать как обычные
`children` `TabbedPane`. Root `TabbedPane` восстанавливает contexts через свой
public API и регистрирует созданные content components через component creation
events.

Компонент или subtree, динамически добавленный в уже зарегистрированный runtime
component, проходит через тот же runtime lifecycle. Узлы subtree становятся
runtime plugin только если у них есть явный `runtime.pluginId`: это позволяет
live layout API добавлять полезные компоненты без обхода runtime registry, но не
превращает служебные `Slot`, `Tool`, `Tab` и другие structural parts в plugin
instances случайно. Structural node без собственной runtime identity все равно
может проводить lifecycle для полезных вложенных компонентов.
При удалении runtime subtree из дерева соответствующие live runtime instances,
routes и generated definitions удаляются тоже; повторное добавление регистрирует
их заново.

Frame-level export должен сохранять runtime envelope исходного конфига:
`platform`, `mountSelector`, `styles`, `plugins`, `automation` и другие top-level
секции не являются layout-деревом и не должны теряться при сохранении интерфейса.
При `Frame.toConfig()` заменяются только поля, которыми владеет live frame:
`name`, `title`, `description` и актуальный layout state. `runtime`,
`roleOverrides` и `children` всегда пишутся в `layout`; legacy top-level поля
при сохранении удаляются.

`Frame` также владеет легким API микро-уведомлений для тяжелых операций:

```js
frame.beginOperationNotice("indexing", "rgb(0 148 207 / 0.16)");
frame.beginOperationNotice("build", "rgb(255 170 40 / 0.16)");
frame.endOperationNotice("build");
frame.clearOperationNotices();
```

Уведомления хранятся в `Map`; последняя запущенная активная операция управляет
визуальным цветом. Root API не заставляет продукт напрямую трогать DOM: `FrameUI`
сам выставляет theme hooks (`blue-rotate`, `data-ym-state-operation-notice`,
`--bg-main-accent`). Это interaction/rendering состояние shell-а, а не layout
tree и не child ownership.

Для runtime-сценариев тот же API доступен через сообщения:

```js
FRAME_BEGIN_OPERATION_NOTICE
FRAME_END_OPERATION_NOTICE
FRAME_CLEAR_OPERATION_NOTICES
```

Payload живет в `meta`, а адресация остается канонической:

```js
{
    "name": "FRAME_BEGIN_OPERATION_NOTICE",
    "family": "command",
    "room": "workspace.frame",
    "meta": {
        "target": {
            "pluginId": "RootFrame",
            "instanceId": "rootFrame"
        },
        "noticeId": "indexing",
        "color": "rgb(0 148 207 / 0.16)"
    }
}
```

Эти сообщения помечены как `semantic: "transient"` и `transient: true`: они
идут через bus для маршрутизации и lazy/runtime discipline, но не являются
macro/replay состоянием.

## Объявления плагина

Плагин должен явно объявлять свой контракт участия в системе:
- какие сообщения он принимает
- какие сообщения он может публиковать
- какие сообщения он слушает
- какие capabilities он предоставляет
- какие capabilities ему нужны
- в какой room или группе он работает, если это важно

Эти объявления нужны не только для маршрутизации. Они также нужны для debug,
record/replay, lazy loading, surrogate plugins и будущей автоматизации.

Capability declaration и `requires.capabilities` без явного `room` наследуют
`runtime.room`, если их `scope` не `global`. `scope: "global"` не наследует room.
`CapabilityResolver` принимает нормализованный requirement object
`{name, scope, room}` так же, как строковое имя capability, и фильтрует provider
по `scope` и `room`. Это важно для repeated providers: два плагина могут
предоставлять одну capability в разных rooms, а consumer выбирает свою room через
собственный runtime contract. Runtime debug descriptor показывает эти требования
в `requirements.required` и `requirements.optional`.

Debug API дополнительно диагностирует эти требования:
`__CH_BOOTSTRAP_DEBUG__.plugins.describeRequirement(requirement)` показывает
providers и статус `ready`, `deferred`, `not-ready`, `missing`, `ambiguous` или
`unknown`; `describePluginRequirements(ref)` делает то же для всех required и
optional requirements конкретного plugin instance. Для deferred/surrogate
instances тот же смысл доступен через
`__CH_BOOTSTRAP_DEBUG__.deferred.getRequirementDiagnostics(ref)`.
`__CH_BOOTSTRAP_DEBUG__.deferred.listRequirementIssues()` возвращает deferred
instances, у которых required requirements сейчас неразрешимы: `missing`,
`ambiguous`, `not-ready` или `unknown`. Optional requirements включаются явно:
`listRequirementIssues({ includeOptional: true })`. Deferred provider по умолчанию
не считается issue, потому что он уже известен системе и может быть активирован.
`__CH_BOOTSTRAP_DEBUG__.deferred.getActivationDiagnostics(ref)` показывает
preflight загрузки lazy definition: есть ли `registerMeta.self.src`, какой loader
mode будет выбран и были ли load/activation failures. Быстрый список проблемных
lazy definitions доступен через `listActivationIssues()`.
`__CH_BOOTSTRAP_DEBUG__.deferred.getHealth()` возвращает общий снимок deferred
runtime: количество records, состояние definition/endpoint/activation, buffered
counters и списки activation/requirement issues.
На уровне всего runtime тот же deferred снимок входит в
`__CH_BOOTSTRAP_DEBUG__.runtime.getHealth()`, рядом с assembly diagnostics и
dispatch errors.

Скрытая связь через hardcoded имя другого компонента допускается только как
локальная временная необходимость и должна считаться архитектурным долгом.

## Rooms и группы

Room - это не DOM-позиция и не component ownership. Это логическая область
совместной работы.

Группа плагинов может быть собрана вокруг одной room или ветки rooms. Например:
- большой editor component владеет выбранным объектом
- width panel меняет ширину
- color panel меняет цвет
- transform panel меняет координаты
- все они работают через одну semantic room выбора объекта

Плагин может слушать:
- точную room через `scope: "exact"`; это default для `transport.subscribe`
- room и все дочерние rooms через `scope: "branch"`
- все rooms через `scope: "global"`
- явно адресованные ему сообщения

`transport.accept` / `transport.publish` / `transport.subscribe` используют
только plain room path. Room-match синтаксис `=room`, `exact:room`,
`branch:room`, `room/**`, `room/*` намеренно запрещен в transport descriptors:
для routing branch используется `scope: "branch"` рядом с обычным `room`.
Wildcard/exact room rules принадлежат replay filters/remap policy, где это
именно matcher, а не адрес route table.

Какие уровни он слушает, должно следовать из его объявления, а не из случайного
места в DOM или из имени компонента. Подписка без `scope: "global"` и без room
ловит только unscoped messages, а не все сообщения системы.

В component runtime contract descriptor без `room` по умолчанию относится к
`runtime.room` этого экземпляра. Если transport descriptor должен быть
глобальным, это нужно написать явно:

```json
{
    "runtime": {
        "room": "editor.selection",
        "transport": {
            "subscribe": {
                "SELECTION_CHANGED": {
                    "family": "event"
                },
                "APPLICATION_THEME_CHANGED": {
                    "family": "event",
                    "scope": "global"
                }
            }
        }
    }
}
```

В этом примере `SELECTION_CHANGED` слушается в `editor.selection`, а
`APPLICATION_THEME_CHANGED` слушается глобально.

Если нужен observer всей ветки, используется `scope: "branch"`:

```json
{
    "runtime": {
        "room": "editor",
        "transport": {
            "subscribe": {
                "EDITOR_FACT_CHANGED": {
                    "family": "fact",
                    "scope": "branch"
                }
            }
        }
    }
}
```

## Общение между плагинами

Сообщения шины должны быть смысловыми, а не DOM-шумом.

Хорошие кандидаты для сообщений:
- command
- accepted request
- fact/event о важном изменении состояния
- результат pipeline/inter-plugin взаимодействия
- user-visible state change
- replay/planning intent

Плохие кандидаты:
- hover
- mousemove
- layout recalculation
- transient visual feedback
- внутреннее перерисовывание UI

Routing должен различать хотя бы две ситуации:
- command/request, где нужен предсказуемый владелец или набор владельцев
- fan-out event/fact, где несколько участников могут слушать одно событие

По умолчанию:
- `command` и `request` являются owner-routed сообщениями и должны объявляться в
  `transport.accept`
- `event` и `fact` являются fan-out сообщениями и должны объявляться в
  `transport.publish` плюс `transport.subscribe`

Каждый declared `transport.accept` и `transport.subscribe` у live plugin должен
иметь явный handler с тем же message name в `getTransportHandlers().accept` или
`getTransportHandlers().subscribe`. Runtime не выводит handler name из метода
компонента и не подставляет fallback по соглашению `acceptFoo`: custom message
names являются частью transport contract. `BusRouter` валидирует это до
регистрации owner route или subscriber route; отсутствующий handler считается
ошибкой подключения plugin, а не silent no-op при доставке сообщения.
Debug API для live plugins показывает тот же контракт в
`__CH_BOOTSTRAP_DEBUG__.plugins.listPlugins()[].transportHandlerCoverage`:
declared names, реальные function handlers, `missing`, `extra` и общий
`complete` по `accept` / `subscribe`.

Owner-routed dispatch не использует fallback по parent room, unscoped room или
unclassified family. Если команда отправлена в `workspace.right`, она должна
попасть в точный owner route `workspace.right` или быть отклонена. Parent/global
fallback относится к fan-out/observer path, где несколько подписчиков осознанно
слушают ветку rooms.

В одном точном owner route могут жить несколько runtime owners, если у них разные
`pluginId`/`instanceId`. Тогда command/request становится addressable: dispatcher
выбирает владельца через `meta.target.pluginId` и `meta.target.instanceId`.
Сообщение без target или с одним `pluginId`, который соответствует нескольким
instances, отклоняется как неоднозначное. Это правило применяется к owner target,
а не ко всем payload target-ам подряд: например placement-команда панели может
использовать `meta.target` как ссылку на hosted plugin, а route owner при этом
остается сама панель.

Fan-out routes допускают несколько publishers для одного `name/family/room`.
Это нужно для repeated runtime components: например несколько hidden task
runtimes могут публиковать один lifecycle fact в одной room и не конфликтовать
при регистрации. Для совместимости diagnostics сохраняет поле `publisher` как
первого publisher-а; если publishers несколько, route table дополнительно
показывает `publisherCount` и `publishers`.

Fan-out subscriber может зарегистрироваться раньше publisher-а. `BusRouter`
создает subscription hub по declared `name/family/room`, поэтому lazy/surrogate
endpoint уже может слушать `event/fact` сообщения, пока настоящий plugin или
внешний runtime еще загружается. Доставка fan-out сообщения собирает подходящие
exact, parent-room и unscoped subscription routes, поэтому `scope: "branch"` и
`scope: "global"` не зависят от того, появился publisher до или после
subscriber-а. Когда publisher появляется позже, он подключается к подходящему
fan-out route; если publisher временно снимается, уже зарегистрированные
subscribers не сбрасываются и получают сообщения после повторной регистрации
publisher-а. Subscriber-only fan-out route с `publisherCount: 0` считается
валидным промежуточным состоянием lazy/deferred runtime и не ломает routing
health. Для `command/request` это запрещено: subscription считается fan-out
контрактом, поэтому owner-routed family требует явного `routing: "fan-out"`.

`BusRouter.getRouteDiagnostics(message)` и debug API
`__CH_BOOTSTRAP_DEBUG__.runtime.getRouteDiagnostics(message)` показывают, как
runtime искал route: какая routing policy применена, разрешен ли fallback, какие
family/room ключи проверялись, какой route выбран и является ли он owner или
fan-out. Для owner route diagnostics включает runtime identity владельца
(`pluginId`/`instanceId`) и, если route адресуемый, список возможных owners,
запрошенный target и результат выбора. Для fan-out route diagnostics включает runtime
identity publisher-а и aggregate delivery view: какие подписчики совпали через
`exact`, `branch` и `global` scope, включая их runtime identity. Если сообщение
доставляется через несколько fan-out hubs, diagnostics показывает
`routeMatchCount` и `routeMatches`: например exact publisher route плюс
parent-room branch subscriber route и unscoped global subscriber route. Это
debug-контракт; он повторяет реальную fan-out доставку, но не подменяет будущую
causality/cycle policy.

`BusRouter.getRouteTableDiagnostics()` и
`__CH_BOOTSTRAP_DEBUG__.runtime.getRouteTableDiagnostics()` дают snapshot всей
routing-table: owner routes с runtime identity владельца, fan-out routes,
runtime identity publisher-а, количество subscription routes и подписчиков по
scopes. Snapshot также содержит `roomSummaries`: агрегаты по rooms для
owner/fan-out routes и subscriber routes. Это нужно для проверки rooms в живой
сборке: можно увидеть, кто реально владеет command route, кто объявил event/fact
route, какие observer routes сейчас слушают события и где они сгруппированы.
Top-level counters показывают `unscopedRouteCount`, `subscriptionRouteCount`,
`subscriptionSubscriberCount`, `unscopedSubscriptionRouteCount` и
`unscopedSubscriptionSubscriberCount`, чтобы быстро увидеть, какая часть route
table еще живет вне room branches.

Если нужен осознанный нестандартный случай, descriptor может явно задать
`routing`:

```json
{
    "transport": {
        "publish": {
            "COMMAND_OBSERVED": {
                "family": "command",
                "routing": "fan-out"
            }
        },
        "accept": {
            "SNAPSHOT_FACT_REBUILD": {
                "family": "fact",
                "routing": "owner"
            }
        }
    }
}
```

Semantic/replay policy является отдельной осью, не заменяет `family`.
Сообщение может быть `family: "event"` и при этом оставаться смысловым, если оно
описывает важное изменение состояния. Hover/preview/dragover должны объявляться
как transient:

```json
{
    "name": "TAB_HOVER_PREVIEW",
    "family": "event",
    "room": "workspace.tabs",
    "semantic": "transient",
    "transient": true
}
```

Recorder/replay по умолчанию блокируют transient messages до allowlist/family
фильтров. Поэтому случайно allowlist-нутый hover не попадет в macro и не будет
replay-иться. Для низкоуровневой диагностики можно явно включить
`includeTransient: true` в `automation.recordReplay.recorder` или
`automation.recordReplay.replay`, но это не default macro-поведение.

Чтобы не получать циклы, сообщения должны иметь достаточно контекста для
диагностики и фильтрации: источник, room, family/type, target при необходимости,
correlation/causation при необходимости.

Semantic trace metadata живет в `meta`, а не в DOM event:

```json
{
    "name": "PATCH_SELECTION",
    "family": "command",
    "room": "editor.vector.selection",
    "meta": {
        "messageId": "msg-1",
        "source": {
            "pluginId": "WidthPanel",
            "instanceId": "widthPanel"
        },
        "target": {
            "pluginId": "VectorEditor",
            "instanceId": "vectorEditor"
        },
        "correlationId": "corr-1",
        "causationId": "click-1"
    }
}
```

`source` описывает участника, породившего смысловое сообщение. `target`
используется только когда сообщение адресуется конкретному runtime participant.
`messageId` идентифицирует само смысловое сообщение, `correlationId` связывает
цепочку действий, `causationId` указывает ближайшую причину. Эти поля не меняют
routing сами по себе: сейчас recorder/replay
сохраняет их как diagnostics (`causality`, `causalityKey`), чтобы следующий срез
мог строить cycle diagnostics и replay/remap rules без чтения DOM noise.
`Sender` добавляет `messageId` и `correlationId` к исходящим semantic job
messages, если их нет. Если message отправлен во время обработки другого
semantic message, runtime также проставляет `causationId` от текущего
`messageId`. Plugin sender добавляет `meta.source`, когда runtime identity
plugin instance известна. Если plugin пытается явно отправить `meta.source`, он
должен совпасть с runtime source этого sender; чужой source отклоняется как
спуфинг diagnostic identity.
Trace chain diagnostics строятся из recorder records через
`createBusTraceDiagnostics(records)`. Debug API
`__CH_BOOTSTRAP_DEBUG__.recordReplay` дополнительно дает
`getTraceDiagnostics(logKey)` и `getTraceChain(correlationId, logKey)`: они
показывают messages, chains, causation edges, roots/orphans/duplicates,
повторяющиеся semantic signatures внутри correlation chain и warnings без
влияния на routing/replay. Top-level `summary` дает быстрые счетчики:
`chainCount`, `cycleCount`, `orphanCount`, `duplicateMessageIdCount`,
`repeatedSignatureCount`, а также `repeatedSignatures[]` с correlation id,
signature descriptor, indexes и message ids для повторяющихся смысловых
операций. `summary.warningGroups[]` группирует trace warnings по причине и
показывает indexes, normalized names, correlation ids, message ids и causation
ids.
Replay preflight уже возвращает неблокирующие `causalityWarnings` для первых
очевидных проблем: `self-causation`, `causality-cycle`,
`causation-without-correlation` и `repeated-message-id` /
`repeated-causality-key`. По умолчанию эти предупреждения не делают preflight
`ok: false`, потому что room-branch replay может легально начинаться с середины
цепочки. Если runtime config задает
`automation.causalityPolicy.blockGraphWarnings`, выбранные graph warnings
становятся жесткой policy и попадают в `causalityPolicyErrors`.
Для replay-only warnings, которые не являются live graph warning-ами, есть
отдельный strict список `automation.causalityPolicy.blockReplayWarnings`.
Например, он может заблокировать `causation-without-correlation` или
`repeated-causality-key` в replay preflight, не меняя live dispatch guard.
`summary.causality.warningGroups` группирует эти warnings по причине и
показывает indexes, normalized names, correlation ids, message ids и causation
ids, чтобы warning chain можно было прочитать без ручного обхода полного
массива `causalityWarnings`.
Когда graph warning становится blocking policy error, decision и replay error
дополнительно содержат `blockedGraphWarningSummary`: счетчики по причинам,
indexes, message ids, causation ids и cycle message ids. В preflight summary эта
выжимка агрегируется в `summary.causality.policyErrorGraphWarnings`.
Когда replay-only warning становится blocking policy error, error содержит
`blockedReplayWarningSummary`, а summary поднимает
`summary.causality.policyErrorReplayWarnings`.
Runtime bus дополнительно имеет causality guard против живых message loops:
внутри одного `correlationId` одинаковая смысловая сигнатура
`name/family/room/source/target` может повториться только ограниченное число раз
(`32` по умолчанию). Это не ловит похожие пользовательские действия в разных
correlation chains, но останавливает цикл вида `A -> B -> A -> B` до зависания
очереди. Guard можно отключить или настроить через `Bus({causalityPolicy})`, но
по умолчанию превышение лимита падает явно. В runtime config этот параметр
лежит в `automation.causalityPolicy`, рядом с `automation.recordReplay`. Replay
preflight применяет ту же policy к replay plan и возвращает
`causalityPolicyErrors`; такой plan получает `ok: false` и не запускается.
Causality policy decision содержит и стабильную строковую `signature`, и
читаемый `signatureDescriptor` с `name`, `family`, `room`, `source`, `target`.
Это позволяет понять, какая именно смысловая операция повторилась в correlation
chain, не парся JSON-строку. Replay preflight также поднимает limit state:
каждый policy error содержит `remaining`, `overLimit` и `overLimitBy`, а
`summary.causality.policyErrorLimitState` агрегирует observed count, limit и
перелет через лимит по всему replay plan.
Live runtime state guard-а можно смотреть через
`bus.getCausalityPolicyDiagnostics()` или
`__CH_BOOTSTRAP_DEBUG__.runtime.getCausalityPolicyDiagnostics()`. Snapshot
показывает активную policy, tracked correlation ids, counts по semantic
signatures, `remaining`, `atLimit` и `overLimit`. Для каждой correlation
snapshot также хранит bounded causality graph по `messageId -> causationId`:
root ids, edges, orphan causations, duplicate message ids, self-causation и
cycles. Эти graph warnings являются diagnostics и не блокируют delivery сами по
себе, пока policy явно не перечислит их в `blockGraphWarnings`. Значение `true`
блокирует все известные graph warnings, массив строк блокирует только выбранные
коды, например `["causality-cycle", "self-causation"]`. Repeat-limit semantic
signature остается default-защитой от живого loop-а. `blockGraphWarnings`
принимает только известные warning codes; неизвестная строка отклоняется как
ошибка config, чтобы опечатка не создавала видимость включенного strict guard-а.
Размер graph history ограничен `maxTrackedMessagesPerCorrelation` (`512` по
умолчанию), чтобы long-running correlation не превращалась в unbounded memory.
Для проверки конкретного message без побочных эффектов есть
`bus.getMessageDiagnostics(message)` и
`__CH_BOOTSTRAP_DEBUG__.runtime.getMessageDiagnostics(message)`: рядом
возвращаются `route` diagnostics, компактный `routeSummary` и dry-run
`causalityPolicy` preview (`currentCount`, `nextCount`, `wouldReachLimit`,
`wouldExceedLimit`). Preview также показывает, создаст ли message graph warning
типа orphan causation, duplicate message id, self-causation или cycle без
мутации live guard state. `routeSummary` не заменяет полный route diagnostics, а
дает быстрый ответ для живого стенда: найден ли route, какой route type выбран,
использован ли family/room fallback у выбранного route, кто owner/publisher,
сколько recipients получит сообщение и какие subscriber scopes сработали.
Для fan-out `routeSummary.deliveryRouteCount`, `subscriberCount`,
`deliveryScopes` и `deliveryRoomKeys` считаются по aggregate delivery, поэтому
preview совпадает с тем, что реально получит runtime. Этот preview не записывает
signature в guard state.
Replay skipped records содержат `filterDecision`, построенный через
`createBusMessageFilterDecision(...)`. Он показывает, какой фильтр остановил
message: allow by name/family/room, exclude by name/family/room или отсутствие
положительного match при `requirePositiveMatch`. Room filters работают как
ветки: правило для `workspace.document` совпадает с
`workspace.document.selection`. Явный exact match пишется как
`=workspace.document` или `exact:workspace.document`; явная глубокая ветка -
`branch:workspace.document` или `workspace.document/**`; прямой дочерний уровень
- `workspace.document/*`. Эти правила обрабатываются общим room matcher-ом из
public bus API: `matchRoomRule(...)`, `matchesRoomPath(...)`,
`normalizeRoomMatchRule(...)`. Если room filter участвовал в решении,
`filterDecision.roomMatches.allow` / `exclude` показывает конкретное правило
room, которое совпало.
Replay preflight дополнительно содержит `filterSummary`: общий счетчик records,
сколько попало в replay plan, сколько skipped, распределение skipped reasons,
распределение filter reasons и агрегаты room branch matches. Это быстрый
debug-surface для проверки room replay: можно увидеть, что правило
`allowRooms: ["workspace.document"]` реально собрало потомков вроде
`workspace.document.selection`, не перебирая каждый skipped record вручную.
Низкоуровневый helper `createBusReplayFilterSummary(...)` экспортируется через
public bus namespace.
Replay preflight также содержит `routeDiagnostics` для каждого replayable item:
исходный route diagnostics, компактный `routeSummary` и `error`, если
`assertRoute(...)` не нашел handler. Это позволяет до запуска replay увидеть,
какой owner/fan-out route будет выбран, где использован fallback и почему item
попал в `missingHandlers`.
Для addressable owner routes `routeSummary.ownerRouting` показывает список
возможных owners, запрошенный `meta.target`, выбранного owner-а и ошибку выбора.
Если recorded command был записан на старый `instanceId`, replay remap применяется
к `meta.target.instanceId` до route preflight, поэтому diagnostic уже показывает
live target.
Replay preflight также строит `traceDiagnostics` по replayable plan: chains,
causation edges, cycles, orphan/duplicate message ids и repeated semantic
signatures. Компактная выжимка лежит в `summary.causality`: warning reasons,
policy error reasons, blocked correlations/signatures и trace counters. Так
видно, является ли подозрительная цепочка только warning-ом или именно
blocking violation runtime causality policy.
Для быстрого чтения preflight есть `summary`, построенный через
`createBusReplayPreflightSummary(preflight)`: status, counts, blocking reasons,
causality/remap/filter summaries, агрегат route diagnostics и `rooms` coverage
по replayable/skipped records. Debug API дополнительно дает
`recordReplay.createPreflightSummary(records, options)`.
Если нужно понять replay policy без records, используется
`createBusReplayPolicyDiagnostics(bus, options)` или debug wrapper
`recordReplay.getReplayPolicyDiagnostics(options)`. Runtime debug API также
дает тот же снимок через `runtime.getReplayPolicyDiagnostics(options)` и
поднимает compact summary в `runtime.getHealth().checks.replayPolicy`. Этот
снимок показывает effective allowlist, allow/exclude filters, remap policy
shape/counts, active policy pack ids и effective causality policy с источниками
`runtime/policyPack/explicit`. Room-branch macro flow должен читаться через эти
же surfaces: policy pack может дать `allowRooms` и strict
`causalityPolicy.blockGraphWarnings`, runtime health показывает эти defaults, а
recorder preflight применяет их вместе - sibling rooms уходят в skipped, а
blocking graph warnings становятся `causalityPolicyErrors`.
Для bus-scoped recorder log доступны
`recordReplay.getRecorderPreflight(key, options)` и
`recordReplay.getRecorderPreflightSummary(key, options)`: они берут records из
`bus.getRecordReplayLog(key)` и используют тот же replay preflight contract.
`LocalAsyncQueueTransport` должен дофлашивать очередь даже если handler/listener
упал. Ошибка передается через `error` event transport-а; если error listener не
зарегистрирован, она перекидывается асинхронно после flush, чтобы проблема была
видна, но хвост очереди не застревал.
Runtime bus дополнительно пишет ошибки dispatch-а в диагностический журнал:
`bus.getDispatchErrorLog()` возвращает последние handler/policy ошибки вместе с
сообщением и `causalityPolicyDecision`, если ошибка пришла из causality guard.
Журнал можно очистить через `bus.clearDispatchErrorLog()`. Это не меняет
семантику ошибки: dispatcher всё равно бросает ее наружу, а transport уже
решает, как дофлашивать очередь.
Тот же журнал доступен из debug surface:
`__CH_BOOTSTRAP_DEBUG__.runtime.getDispatchErrorLog()` и
`__CH_BOOTSTRAP_DEBUG__.runtime.clearDispatchErrorLog()`.
Recorder records содержат `recordDecision`, построенный через
`createBusRecorderDecision(...)`: он объясняет recorder mode decision
(`trace-domain`, `macro-record`, `transport-debug` и т.д.) и вложенное
`filterDecision`. Для debug-сценариев recorder config может передать
`onSkip(record)`, чтобы увидеть отфильтрованные records без записи их в log.
`createBusRecorderSummary(records, skipped)` агрегирует recorded/skipped
records: сколько реально записано, сколько skipped, сколько replayable, какие
recorder/semantic/family/filter reasons встретились и какие room branch rules
совпали, а также room coverage и trace summary отдельно для recorded и skipped.
`recordReplay.getRecorderSummary(key, skipped)` дает такой же summary по
bus-scoped recorder log; skipped передаются явно, потому что recorder не хранит
skipped records в основном log.
Перед allow/exclude фильтрами recorder применяет recordable family policy:
`macro-record` по умолчанию использует профиль `semantic-commands`
(`command`, `request`, `domain` fallback), `trace-domain` - `domain-trace`,
`trace-all-bus` - `all`, `transport-debug` - `transport-debug`. Конфиг может
переопределить это через `recorder.recordableProfile` или точечный список
`recorder.recordableFamilies`. Итог виден в `recordDecision.familyDecision`.
Перед family policy recorder применяет semantic policy. Итог виден в
`recordDecision.semanticDecision`; transient message получает reason
`transient-message` и не доходит до allowlist/family filters.

## Worker, replay и macro

Шина и worker нужны не просто для передачи событий. Они являются основой для
записи и воспроизведения цепочек смысловых действий.

Replay/macro должен работать с semantic messages, а не с DOM noise. Цепочка может
быть записана, изменена и переисполнена, чтобы получить похожий результат.

Сейчас сборочная runtime-настройка record/replay находится в
`automation.recordReplay` env config, а plugin/group-level default policy может
приходить из выбранных replay policy packs и из `manifest.replay`.
`manifest.replay` не должен добавляться пустой секцией: пустая секция не меняет
поведение и только создает ложное ощущение активной политики.

Project-level replay preset можно объявить прямо в
`automation.recordReplay.presets`. Строка или объект только с `id` остается
ссылкой на заранее зарегистрированный preset, а объект с `recorder`, `replay`
или `macroRecordAllowlists` становится inline env preset-ом и превращается в
обычный replay policy pack. Это тот же механизм, что и programmatic presets:
`macroRecordAllowlists` задает named allowlist profiles, `recorder` и `replay`
используют тот же policy словарь, что `automation.recordReplay.recorder/replay`,
а `replay.remap` попадает в `getReplayRemapConfig()`.
Для reusable project preset предпочтительный путь - зарегистрировать preset в
`ReplayPresetCatalog` и выбрать его в env по id. Inline preset остается удобным
для стенда/локальной сборки, но не вводит отдельный runtime contract.

```json
{
    "automation": {
        "recordReplay": {
            "presets": [{
                "id": "vector-room",
                "macroRecordAllowlists": {
                    "default": ["SELECTION_CHANGED"],
                    "session": ["SELECTION_CHANGED", "SET_WIDTH"]
                },
                "recorder": {
                    "allowFamilies": ["fact", "command"],
                    "allowRooms": ["editor.vector"]
                },
                "replay": {
                    "allowRooms": ["editor.vector"],
                    "causalityPolicy": {
                        "blockGraphWarnings": ["causality-cycle"]
                    },
                    "remap": {
                        "instanceIds": {
                            "vector-recorded": "vector-live"
                        }
                    }
                }
            }],
            "replay": {
                "allowlistProfile": "session"
            },
            "recorder": {
                "enabled": true,
                "allowlistProfile": "session"
            }
        }
    }
}
```

Inline preset не вводит второй способ routing/replay настройки: после
нормализации он становится обычным `ReplayContributionRegistry` policy pack, а
env `automation.recordReplay.recorder/replay` остается явным override поверх
его defaults.
Например, `examples/env/studio.json` подключает встроенный `workspace` preset и
inline preset для комнаты `workspace.inspector.tabs`, чтобы инспекторский
`TabbedPane` получил собственные macro allowlists, `allowRooms` и strict
`causality-cycle` policy без отдельного registered preset module. Его runtime
transport descriptors также явно ставят `recordable: true` и `replayable: true`,
поэтому `runtime-plugin-definitions` policy pack может вывести default
record/replay allowlist из самого component contract. Smoke-сценарий
`t13-replay-inspector-tabs-preflight` проверяет уже не только diagnostics:
`TABBED_PANE_SELECT_TAB` в `workspace.inspector.tabs` попадает в replay plan и
роутится в owner `InspectorTabs/inspectorTabs`, а та же команда из соседней
room отсекается фильтром как `room-not-allowed`. Smoke-сценарий
`t14-replay-inspector-tabs-execution` выполняет тот же intent через replay и
проверяет, что active context компонента меняется через публичный API.
Smoke-сценарий `t15-recorder-inspector-tabs-intent` проверяет обратную сторону:
intent, отправленный через runtime adapter sender, записывается с `family`,
`room`, `meta.source`, `meta.target` и trace metadata, а recorder preflight по
этому log остается replay-ready.
Smoke-сценарий `t16-replay-inspector-tabs-target-contract` закрепляет target
contract на replay path: canonical `meta.target` роутится в
`InspectorTabs/inspectorTabs`, а top-level или раздвоенная target identity
блокируется preflight до запуска replay.

Минимальный declarative contract для plugin manifest:

```json
{
    "manifest": {
        "transport": {
            "accept": {
                "DOCUMENT_SAVE": {
                    "family": "command",
                    "room": "workspace.document",
                    "recordable": true,
                    "replayable": true
                }
            }
        },
        "replay": {
            "recorder": {
                "allowRooms": ["workspace.document"]
            },
            "replay": {
                "allowFamilies": ["command"],
                "allowRooms": ["workspace.document"]
            }
        }
    }
}
```

`recordable: true` добавляет message в default recorder allowlist и добавляет
его `family` в default `recordableFamilies`, поэтому opt-in fact/event не
отсекается macro recorder-ом как не-command. `replayable: true` - в default
replay allowlist. `manifest.replay.recorder` и
`manifest.replay.replay` принимают тот же фильтрующий словарь, что
`automation.recordReplay.recorder/replay`: `allow`, `allowFamilies`,
`allowRooms`, `excludeNames`, `excludeFamilies`, `excludeRooms`; recorder также
может задавать `recordableProfile` и `recordableFamilies`. Сборочный
`automation.recordReplay` остается override: если в env/options задан свой
непустой список, он перекрывает default из policy pack.
Transient messages дополнительно режутся semantic policy: `transient: true` или
`semantic: "transient"` не записываются и не replay-ятся без явного
`includeTransient: true`.
Runtime component definitions тоже участвуют в этой policy. Bootstrap ставит
policy pack, который читает live `PluginDefinitionRegistry`, поэтому component
plugin из `layout.children` может объявить `recordable/replayable` в runtime
transport descriptor и попадет в default recorder/replay allowlist без отдельной
manifest assembly записи.
Replay policy pack может также вернуть `causalityPolicy` из
`getReplayPolicyConfig({bus, options})`. Effective policy собирается слоями:
runtime `automation.causalityPolicy`, затем defaults из policy pack, затем явные
replay options (`automation.recordReplay.replay.causalityPolicy` или options,
переданные в replay API). Pack defaults могут усиливать проверку, но точечный
replay call может явно заменить список `blockGraphWarnings`. Workspace pack по
умолчанию добавляет только `["causality-cycle"]`: orphan/self warnings остаются
diagnostics, потому что room-branch replay может начинаться с середины цепочки.

Workspace planning intents (`WORKSPACE_OPEN_CONTEXT`,
`WORKSPACE_SELECT_CONTEXT`, `WORKSPACE_CLOSE_CONTEXT`,
`WORKSPACE_CLOSE_ACTIVE_CONTEXT`, `WORKSPACE_SET_ACTIVE_VIEW`) объявлены как
semantic `command` intents с `recordable: true` и `replayable: true`. Конкретный
workspace replay preset profile (`default`, `session`, `sessionClose`,
`sessionDirectClose`) по-прежнему решает, какие из них входят в macro allowlist
для данной сборки.

Planning context не должен зависеть от случайного набора методов конкретного
hosted component. Если hosted component хочет открыть planning/LLM слой наружу,
он может объявить root API `getPlanningContextDescriptor()`. Resolver читает из
него `resourceRef`, `projectData`, `stateRef`, `documentSessionId`,
`documentType`, `activeViewId`/`viewId`, `views`/`availableViews`, `selection`,
`dirty`/`draftDirty`; данные `contextData` самого workspace descriptor остаются
первичными. Для write-side active view component может объявить
`updatePlanningContext({activeViewId})`; старые точечные методы остаются
совместимостью для уже существующих компонентов.

`TabbedPane` является первым canonical component intent contract: объявленные
`TABBED_PANE_SELECT_TAB`, `TABBED_PANE_CLOSE_TAB`, `TABBED_PANE_MOVE_TAB` и
`TABBED_PANE_UPDATE_TAB` обогащаются как semantic `command` intents с
`recordable: true` и `replayable: true`. Это применяется только к тем messages,
которые конкретный `TabbedPane` действительно объявил в своем runtime transport;
новые routes автоматически не создаются.

`TabbedPane.state.closeMode` задает политику закрытия для конкретного экземпляра:
`"closable"` оставляет per-tab `closable`, `"locked"` запрещает user-facing
закрытие всех contexts в этом `TabbedPane`. В locked mode UI не показывает
крестики, `requestCloseContext()` и входящий `TABBED_PANE_CLOSE_TAB` не закрывают
context. Это policy pane-а, а не переписывание состояния каждого tab: serialize
сохраняет `closeMode`, а per-tab `closable` остается исходной настройкой.

Platform UI placement имеет отдельный core policy pack. `PALETTES_TOGGLE_PLUGIN`
и `INSTRUMENTS_TOGGLE_PLUGIN` являются semantic `platform-ui` intents с
`recordable: true` и `replayable: true`, поэтому macro recorder/replay может
записать пользовательское действие show/hide hosted plugin без включения всего
UI-шумового семейства. Сборочные menu messages (`CREATE_MENU_ITEMS`,
`UPDATE_MENU_ITEMS`, `REMOVE_MENU_ITEMS`) остаются platform-ui transport
механикой, но не попадают в macro allowlist по умолчанию.

`PlanningPlugin` объявляет свои request messages (`PLANNING_BUILD_REQUEST`,
`PLANNING_VALIDATE_PLAN`, `PLANNING_EXECUTE_PLAN`, `PLANNING_RUN_LOCAL`,
`PLANNING_RUN_REMOTE`) как semantic `request` intents с `recordable: true` и
`replayable: true`. Его result messages (`PLANNING_REQUEST_BUILT`,
`PLANNING_PLAN_VALIDATED`, `PLANNING_PLAN_EXECUTED`,
`PLANNING_LOCAL_COMPLETE`, `PLANNING_REMOTE_COMPLETE`, `PLANNING_ERROR`)
остаются semantic `fact` messages без default macro-записи: replay должен
повторять request/action, а не подменять выполнение сохраненным результатом.
Planner output нормализуется на границе plugin как snapshot. Plain
`plan`/`diagnostics` data клонируется до validation, execution и result emit,
чтобы planner или remote adapter не могли поздней мутацией поменять уже
принятый план. Runtime handles с поведением, например component object в
`WORKSPACE_OPEN_CONTEXT`, сохраняются ссылками: это явная executable reference,
а не сериализуемая planning data.

`TaskRuntime` может работать как hidden runtime participant. Он объявляет
semantic commands `TASK_RUNTIME_RUN_TASK` и `TASK_RUNTIME_CANCEL_TASK` с
`recordable: true` и `replayable: true`; owner routing выбирает конкретный
runtime через `meta.target`, поэтому несколько task runtimes могут жить в одной
room. Данные task command передаются в `meta.task`; generic aliases
`meta.payload`/`meta.input` не являются supported input. Lifecycle сообщения
`TASK_RUNTIME_TASK_QUEUED`,
`TASK_RUNTIME_TASK_STARTED`, `TASK_RUNTIME_TASK_PROGRESS`,
`TASK_RUNTIME_TASK_COMPLETED`, `TASK_RUNTIME_TASK_FAILED` и
`TASK_RUNTIME_TASK_CANCELLED` являются semantic `fact` messages и публикуются
как fan-out observations. Runtime definition replay policy подхватывает только
commands в macro record/replay allowlist; lifecycle facts остаются результатом
выполнения и по умолчанию не записываются.

`EditorUndoRuntime` также может работать как hidden runtime participant. Он
объявляет semantic commands `EDITOR_UNDO_CAPTURE_SNAPSHOT`,
`EDITOR_UNDO_UNDO` и `EDITOR_UNDO_REDO` с `recordable: true` и
`replayable: true`; owner routing выбирает конкретный undo runtime через
`meta.target`. Undo commands читают данные из direct `meta` fields или
`meta.snapshot` для capture input; `meta.payload`/`meta.input` не являются
supported input. Result messages `EDITOR_UNDO_SNAPSHOT_CAPTURED`,
`EDITOR_UNDO_UNDO_APPLIED` и `EDITOR_UNDO_REDO_APPLIED` являются semantic
`fact` messages. В fact payload уходит serializable snapshot descriptor
(`snapshotTime`, `snapshotMessageKey`, `state`), а не live `Snapshot` object.
Macro record/replay policy аналогично берет только undo commands, а не result
facts.

Имена runtime commands/facts, descriptor resolvers и job-message helpers
экспортируются через public components API: `yoomount.components.*` или
`__CH_BOOTSTRAP_DEBUG__.components.*` в dev/debug сценарии. Пользовательский код
не должен копировать строковые имена сообщений вручную.

Контракт metadata для component commands: semantic component commands передают
owner target и command-specific данные в `event.meta`. Например `slotId`,
`itemId`, `contextId`, `sizeMode`, `source*`/`target*` и `patch` живут рядом с
`meta.target`, потому что это один command metadata envelope, который виден
routing, replay/remap и transport adapter-у. `event.payload` не является
fallback для таких команд, а top-level поля event-а не являются вторым входным
форматом. Это правило не запрещает общий bus payload для произвольных
event/fact сообщений; оно фиксирует только canonical shape owner-routed
component commands.

`Palettes` объявляет semantic component commands `PALETTES_MOVE_SLOT`,
`PALETTES_SELECT_SLOT`, `PALETTES_TOGGLE_SLOT_SELECTION`,
`PALETTES_SET_SIZE_MODE`, `PALETTES_RESIZE_SLOT` и
`PALETTES_RESIZE_PANEL` для перестановки slot-ов, выбора slot-а, смены layout
size mode, итогового изменения высоты slot-а и итогового изменения ширины
панели через root API. Это итоговые операции, которые можно послать через
worker/replay. DnD drop вызывает `requestMoveSlotToIndex()`: при наличии runtime sender
отправляется command, без sender остается прямой локальный fallback. Pointer
hover, ghost preview, threshold-расчеты DnD, live slot resize и live panel
resize остаются локальной interaction/rendering логикой; mouseup resize
фиксируется через `requestSetSlotHeightPx()` или `requestSetPanelWidthPx()`.

`TabbedPane` поддерживает такой же request-layer поверх своего root API:
`requestSelectContext()`, `requestCloseContext()`, `requestMoveContext()`,
`requestMoveContextToIndex()` и `requestUpdateContext()`. При наличии runtime
sender они отправляют `TABBED_PANE_SELECT_TAB`, `TABBED_PANE_CLOSE_TAB`,
`TABBED_PANE_MOVE_TAB` или `TABBED_PANE_UPDATE_TAB` с `meta.target`; без sender
вызывают соответствующие локальные методы `selectContext`/`closeContext`/
`moveContext`/`moveContextToIndex`/`updateContext`.
`setCloseMode("locked")` блокирует user-facing close path для одного экземпляра
`TabbedPane`; `isContextClosable(contextId)` возвращает effective state с учетом
этой policy.
Для IDE-like tab groups `TabbedPane` также делегирует владельцу
`requestMoveContextToNewGroup()` и `requestMoveContextToAdjacentGroup()`.
Создание pane-а, выбор соседней группы и удаление пустой группы остаются
ответственностью root layout component (`SplitPane`), а не `TabContainer` UI.

`Instruments` объявляет `INSTRUMENTS_SELECT_ITEM` и `INSTRUMENTS_MOVE_ITEM` как
semantic component commands для выбора и перестановки tool items по стабильным
id. `requestSelectItem()` и `requestMoveItem()` отправляют owner-routed command
с `meta.target` и runtime room; без sender используют локальный root API
`selectItemById()` / `moveItemById()`.

`Instruments.state.items[]` также может описывать command item: если у item есть
`command`, click не выбирает hosted plugin, а отправляет free-command через
transport adapter. В таком item `target` является runtime target команды и
попадает в `meta.target` исходящего job message; он не считается hosted plugin
ref панели и не участвует в `togglePlugin()`/`getItemDescriptorByPluginRef()`.
Это нужно для кнопок вроде "открыть настройки", "показать модалку" или
запустить editor action без создания отдельной dock-панели.

`ModalDialog` является reusable container-компонентом для временных экранов:
ошибок, подтверждений и настроек. Вложенные панели настроек кладутся в роль
`content`; если задан `state.activeContentId`, модалка показывает только один
content child. `activeContentId` сопоставляется со стабильной identity child-а:
сначала `runtime.instanceId`, затем DOM/component id, затем `runtime.pluginId`
или `getName()` если это однозначно. Для переключения есть root API
`selectContent(contentId)` / `clearActiveContent()` и command
`MODAL_DIALOG_SELECT_CONTENT` с `meta.contentId`. `MODAL_DIALOG_OPEN` и
`MODAL_DIALOG_SET_CONTENT` также могут передать `activeContentId`, чтобы одним
сообщением открыть модалку и выбрать нужную панель.

Reference collection-компоненты (`List`, `Tree`, `Table`) имеют общий boundary:
данные живут в модели, DOM является UI projection, а полезные вопросы
разработчика идут в root API. Для этого у коллекций есть стабильные lookup и
guard методы: `hasItem()` / `hasNode()` / `hasCell()`,
`canSelectItemById()` / `canSelectNodeById()` / `canSelectCell()`,
`isItemSelected()` / `isNodeSelected()` / `isCellSelected()` и
`getSelectedItemDescriptor()` / `getSelectedNodeDescriptor()` /
`getSelectedCellDescriptor()`. Эти методы не заменяют mutation API; они
фиксируют границу, чтобы renderer/user code не вычислял состояние по DOM.

`List` является первым reference collection-компонентом этапа MVC boundaries:
items живут как данные `ListModel`, а строки DOM являются UI projection/renderer
слоем, не child MVC-компонентами по умолчанию. `List` объявляет
`LIST_SELECT_ITEM`, `LIST_UPDATE_ITEM` и `LIST_MOVE_ITEM` как semantic component
commands для выбора, обновления и перестановки items по стабильным id.
`requestSelectItem()`, `requestUpdateItem()` и `requestMoveItem()` отправляют
owner-routed command с `meta.target` и runtime room; без sender используют
локальный root API `selectItemById()` / `updateItemById()` / `moveItemById()`.
Renderer context может вызвать `updateItem(patch)`, например из checkbox/change
handler-а, но canonical state все равно остается в `ListModel`. `patch.id` не
является допустимым update: смена identity item-а должна быть отдельной
операцией, чтобы selection/replay target не становились двусмысленными.

`Slider`, `ColorPicker` и `ProgressBar` являются generic value-компонентами
для настроек и долгих операций. Их canonical state живет в `SliderModel`,
`ColorPickerModel` и `ProgressBarModel`; DOM range/color input, alpha input,
swatch и заполненная progress line являются UI projection. `Slider` объявляет
`SLIDER_SET_VALUE` и `SLIDER_SET_STATE`, `ColorPicker` объявляет
`COLOR_PICKER_SET_VALUE` и `COLOR_PICKER_SET_STATE`,
`ProgressBar` объявляет `PROGRESS_BAR_SET_VALUE`,
`PROGRESS_BAR_SET_INDETERMINATE` и `PROGRESS_BAR_SET_STATE` как semantic
component commands. `requestSetValue()`, `requestSetState()` /
`requestSetIndeterminate()` отправляют owner-routed command с `meta.target` и
runtime room; без sender выполняют локальный root API. `SET_STATE` принимает
частичный state в canonical `meta` и не использует legacy `payload`. Template
changes должны сохранять role markers `slider-input`, `slider-value`,
`color-picker-input`, `color-picker-alpha-input`, `color-picker-preview`,
`progress-bar-track`, `progress-bar-value` и не делать DOM canonical state.
`ColorPicker.value` остается normalized hex `#rrggbb`, а
`ColorPicker.alpha` хранит opacity в диапазоне `0..1`.
Runtime baseline проверяется focused smoke-командой `npm run smoke:value`: она
посылает `SLIDER_SET_STATE`, `COLOR_PICKER_SET_STATE` и
`PROGRESS_BAR_SET_STATE` через bus в живые instances стенда и сверяет модель с
DOM projection.

`Tree` продолжает тот же reference collection-подход для иерархических данных:
узлы живут в `TreeModel`, DOM-строки являются UI projection/renderer слоем, а
узел не становится child MVC-компонентом по умолчанию. `Tree` объявляет
`TREE_SELECT_NODE`, `TREE_TOGGLE_NODE` и `TREE_UPDATE_NODE` как semantic
component commands для выбора, expand/collapse и обновления узлов по стабильным
id. `requestSelectNode()`, `requestToggleNode()` и `requestUpdateNode()`
отправляют owner-routed command с `meta.target` и runtime room; без sender
используют локальный root API `selectNodeById()` / `toggleNodeById()` /
`updateNodeById()`. Renderer context может вызвать `updateNode(patch)`,
`selectNode()` или `toggleNode()`. `patch.id` запрещен по той же причине, что и
у `List`: identity node-а не должна меняться внутри update command.

`Table` применяет тот же подход к табличным данным: columns, rows и cell values
живут в `TableModel`, а DOM header/body/cell остаются UI projection. Ячейка
адресуется парой `{rowId, columnId}`. `Table` объявляет `TABLE_SELECT_CELL` и
`TABLE_UPDATE_CELL` как semantic component commands для выбора и обновления
cell value. `requestSelectCell()` и `requestUpdateCell()` отправляют
owner-routed command с `meta.target` и runtime room; без sender используют
локальный root API `selectCell()` / `updateCellById()`. Renderer context
получает `updateCell(value)` и `selectCell()`, чтобы пользовательские checkbox,
input или dropdown внутри ячейки меняли canonical state через root API, а не
через DOM. Inline editing у `Table` является UI interaction state:
`startCellEdit()` открывает editor для ячейки, `commitCellEdit(value)` закрывает
editor и отправляет/выполняет тот же `TABLE_UPDATE_CELL`, а `cancelCellEdit()`
сбрасывает editing без изменения модели. Default editor - text input; custom
editor задается через `setCellEditor()` и получает context с `commitCell()`,
`cancelEdit()`, `updateCell()` и `selectCell()`.

`SplitPane` объявляет `SPLIT_PANE_RESIZE`, `SPLIT_PANE_SET_ORIENTATION`,
`SPLIT_PANE_INSERT_PANE` и `SPLIT_PANE_REMOVE_PANE` для layout-разделителей и
динамики pane-ов. Live divider drag остается локальной rendering interaction, а
итоговые размеры соседних pane фиксируются через `requestResizeDivider()` и
могут записываться/replay-иться как semantic command. В pane-ы монтируются
только полезные root components через роли `pane:<id>`; `SplitPane` не
обращается к внутренностям вложенных компонентов. Двухпанельный layout является
частным случаем `panes[]` с id `start`/`end`, но config должен описывать размеры
через `state.panes: [{id, sizePx, minSizePx, maxSizePx}]`. Resize command
использует `meta.paneSizes: [{paneId, sizePx}]`; insert command использует
`meta.pane` и опциональный `meta.index`; remove command использует
`meta.paneId`. При живом drag divider стартует от фактически видимого размера
pane-а, чтобы изменения соседних layout/panel компонентов не создавали
невидимый "пустой ход".
Если pane содержит ровно один `TabbedPane`, `SplitPane` может работать как
владелец tab group: `moveTabbedPaneContextToNewGroup()` создает соседнюю pane с
новым `TabbedPane`, а `moveTabbedPaneContextToAdjacentGroup()` переносит
context в уже существующую соседнюю группу. Если исходная группа после
переноса стала пустой, `SplitPane` удаляет ее pane; последняя pane layout-а не
удаляется. По умолчанию временный вложенный split с одной оставшейся pane
схлопывается обратно в родительский split. Конфиговый layout-boundary, который
должен оставаться владельцем следующих tab-group операций даже с одной pane,
задает `state.collapseSinglePane: false`. При создании соседней tab group без
явного `pane.sizePx` `SplitPane` делит фактически видимую область исходной pane
пополам между старой и новой группой; явный `pane.sizePx` остается ручным
override.

`ExternalPluginHost` поддерживает request-layer для host visibility:
`requestShow()`, `requestHide()` и `requestToggle()` отправляют
`EXTERNAL_PLUGIN_HOST_SHOW/HIDE/TOGGLE` с owner `meta.target` и runtime room;
без sender они используют локальный idempotent root API
`setHostVisible(...)` / `toggleHostVisibility()`. Сам hosted plugin target при
этом остается состоянием host-а, а не routing identity команды.

Menu/Instruments free-command является transport bridge к command descriptor
целевого plugin. Если command не задает `family`, `room`, `semantic` или
`transient` явно, `MenuBarTransportAdapter`/`InstrumentsTransportAdapter` берет
эти поля из accepted descriptor целевого plugin definition. Это сохраняет
semantic/replay policy при запуске команды из меню или tool-кнопки и не
превращает UI host в отдельного владельца доменной команды. Target команды
всегда идет в `meta.target` исходящего job message; если `command.data` уже
содержит `target`, он обязан совпадать с command spec target.

LLM или другой planner в будущем должен предлагать не сырые browser events, а
intent-level цепочку, которую платформа сможет преобразовать в допустимые
сообщения шины.

Replay поддерживает базовые remap rules в `automation.recordReplay.replay.remap`:
`contextIds` заменяет recorded context ids в `meta.contextId`, `meta.id` и
`meta.tabId`, `instanceIds` заменяет `meta.source.instanceId` и
`meta.target.instanceId`. Top-level `meta.instanceId` не является canonical
runtime target и replay remap его не переписывает. Remap config строгий:
поддерживаются только `contextIds`, `instanceIds` и `rules`; singular
`pluginId`/`instanceId`, `instanceName`, `contextAlias` и неизвестные поля
отклоняются как ambiguous или legacy input. Remap применяется до route
validation и send. Workspace `contextAlias` остается более высоким policy
layer: его продолжает обслуживать workspace replay contribution pack.
Generic remap не принимает alias как config; workspace replay runtime резолвит
записанный alias в live `contextId` на `prepareEnvelope`, уже после preflight
route validation и перед send. Этот path покрыт для open/select/set-view/close
workspace logs.
Для plugin/group policy есть scoped rules:

```json
{
    "remap": {
        "rules": [{
            "id": "vector-editor-room",
            "match": {
                "rooms": ["editor.vector"],
                "target": {
                    "pluginIds": ["VectorEditor"]
                }
            },
            "contextIds": {
                "ctx-recorded": "ctx-live"
            },
            "instanceIds": {
                "editor-recorded": "editor-live"
            }
        }]
    }
}
```

`match.rooms` работает через тот же room matcher, что и record/replay filters:
plain rule `editor.vector` остается branch и применится к
`editor.vector.selection`; `=editor.vector` / `exact:editor.vector` ограничит
rule точной room, `editor.vector/**` оставит глубокую ветку, а
`editor.vector/*` совпадет только с прямыми дочерними rooms. `match.source` и
`match.target` проверяют
`meta.source`/`meta.target` по `pluginIds` и `instanceIds`; эти поля намеренно
plural, чтобы config не выглядел как runtime target. `rules[].id` после
нормализации должен быть уникальным, иначе replay config отклоняется до
preflight/replay. Если несколько matched rules переписывают один и тот же
`contextId` или `instanceId` в разные значения, preflight блокирует replay через
`remapPolicyErrors`. Осознанный override задается явно:
`overrides: ["base-rule-id"]` на более позднем rule. Preflight возвращает
`remapDiagnostics`: active rules, matched rule ids, фактически примененные
подстановки, explicit overrides, matched room branch для каждого rule, агрегат
`roomMatches`, unused mappings/rules и warnings. `summary.remap` поднимает
matched/applied rule counters, conflict/override counters и room branch matches,
чтобы проверять remap policy без ручного обхода plan items. Debug API дает тот же снимок через
`recordReplay.getRemapDiagnostics(records, options)`.
Replay policy pack может добавить remap программно через
`getReplayRemapConfig({bus, options})`. Возвращается тот же shape, что и
`replay.remap`. Runtime сначала сливает remap из selected policy packs, затем
явный remap из env/options; scoped rules применяются после global maps, поэтому
plugin/group pack может задавать default policy, а конкретная сборка может
переопределить ее своим rule.
Replay policy pack также может добавить фильтры и causality defaults через
`getRecorderPolicyConfig({cfg, bus})` и `getReplayPolicyConfig({bus, options})`,
а replay-only allowlist - через `getDefaultMacroReplayAllowlist()`. Старый
`getDefaultMacroRecordAllowlist()` остается совместимым fallback для replay
packs, где отдельный replay allowlist еще не объявлен.

Worker не должен становиться владельцем доменной логики. Он переносит,
координирует, записывает и воспроизводит цепочки, но смысл изменения остается у
плагинов, models, capabilities и adapters.

## Lazy и surrogate plugins

Плагинов может быть много, и не все нужно загружать сразу.

Для отложенного плагина может существовать surrogate runtime participant. Его
задача - представлять еще не загруженный `instanceId` и работать с сообщениями по
явной политике:
- `buffer` - сохранить сообщение и активировать plugin
- `reject` - активировать plugin, но отклонить текущее сообщение ошибкой
- `drop` - тихо отбросить текущее сообщение без активации plugin
- `deferredTtlMs` - ограничить lifetime buffered message
- `deferredBufferLimit` - ограничить число buffered messages с этим message name
- `deferredOverflowPolicy` - выбрать поведение при переполнении: `drop-oldest`,
  `drop-newest` или `reject`

Для `buffer` переполнение управляет только тем, попадет ли конкретное сообщение в
replay backlog. Activation все равно запрашивается. Значение
`deferredBufferLimit: 0` означает activation без replay backlog для этого message
name, если overflow policy не `reject`.

Surrogate/deferred endpoint не получает отдельный параллельный контракт. Система
знает его по тому же manifest/definition descriptor, что и будущий реальный
plugin: `pluginId`, canonical `runtime.instanceId`, `room`,
`transport.accept`, `transport.publish`, `transport.subscribe` и capabilities.
Именно этот descriptor заранее регистрирует accepted routes, subscribe scopes,
deferred policy и debug identity до загрузки кода плагина.

Если lazy plugin объявляет `transport.accept`, endpoint становится временным
owner route для этих сообщений. Если lazy plugin объявляет `transport.subscribe`,
endpoint подписывается как обычный observer по тем же `scope` правилам
`exact/branch/global` и может буферизовать fan-out события до handoff.
Debug descriptor surrogate-а показывает top-level `room` из definition runtime,
а buffered message diagnostics сохраняет `name`, `family`, `room` и `meta`.
При handoff buffered messages повторно отправляются с теми же `family`,
`room`, `meta.target`, `correlationId` и `causationId`, чтобы deferred plugin не
ломал room routing и causality chain.

После загрузки реальный plugin instance должен получить только те buffered
messages, которые еще допустимы. Устаревшие сообщения не должны выполняться
случайно.

Surrogate должен быть привязан к `instanceId`, а не только к `pluginId`, иначе
несколько экземпляров одного типа снова начнут конфликтовать.

При handoff deferred runtime должен передавать `instanceId` в provisioning meta.
Loader и external plugin entry runtime должны назначить этот `instanceId` живому
plugin instance до регистрации/replace, чтобы registry/router заменили именно тот
surrogate endpoint, который был активирован.

PluginId-only activation допустим только для единственного deferred instance.
Если lazy plugin объявлен несколько раз под одним `pluginId`, activation,
inspection, capability resolution и presentation/reference resolution должны идти
через конкретный `instanceId`.

Provisioning messages для lazy lifecycle должны понимать тот же target envelope,
что и runtime/component messages:

```json
{
    "target": {
        "pluginId": "LazyInspector",
        "instanceId": "rightLazyInspector"
    }
}
```

Provisioning identity передается только через `meta.target.pluginId` и
`meta.target.instanceId`. Top-level `pluginId`/`instanceId` не является входным
fallback для provisioning messages. Это правило действует для
`ACTIVATE_DEFERRED_PLUGIN`, `REGISTER_PLUGIN`, `REGISTER_START`,
`REGISTER_COMPLETE` и `LOAD_ERROR`. `normalizeProvisioningMeta()` сохраняет
identity только в `meta.target`. Любой top-level identity в provisioning meta
отклоняется, даже если `meta.target` отсутствует.
Runtime-created `REGISTER_PLUGIN` handoff строится из normalized
`definition.registerMeta.target` и не переносит старые top-level identity поля.
Diagnostic payloads внутри lifecycle messages, например `loadError`, тоже должны
использовать `target`, если им нужно сослаться на runtime participant.

Deferred debug descriptor должен показывать `transportDescriptors`,
`deferredMessages`, capability `requirements`, компактный `requirementSummary`,
counters буфера, `activationDiagnostics` и состояние activation/handoff
конкретного surrogate instance.
`requirementSummary` нужен для list/detail views: он показывает счетчики
ready/deferred/not-ready/missing/ambiguous/unknown без раскрытия providers.
Подробная диагностика providers остается в
`getRequirementDiagnostics({ pluginId, instanceId })`. Быстрый список unresolved
required requirements доступен через `listRequirementIssues()`. Быстрый список
lazy definitions, которые не смогут быть загружены из-за activation descriptor,
доступен через `listActivationIssues()`. Общий health snapshot доступен через
`getHealth()`. Для repeated `pluginId` нужно использовать `listByPluginId`,
`getByInstanceId`,
`getMessageDiagnostics({ pluginId, instanceId })`,
`getActivationDiagnostics({ pluginId, instanceId })` или
`getRequirementDiagnostics({ pluginId, instanceId })`.

## Что нельзя закреплять

Нельзя считать component type singleton-плагином.

Нельзя привязывать workspace/editor смысл к базовому `TabbedPane`. `TabbedPane` -
generic tab component. Workspace-host должен быть ролью, profile, adapter или
capability конкретного экземпляра.
В текущей реализации workspace-host API для `TabbedPane` живет в runtime adapter
contribution: сам компонент хранит generic contexts/tabs/content API, а
конкретный зарегистрированный runtime participant выдает workspace capability
только если она явно объявлена в runtime contract instance.
Визуальный editor surface должен идти через отдельную полезную единицу,
например `EditorShell`, которая может лежать внутри tab context и владеть
непосредственным editor host-ом.
Planning/replay не ищут `TabbedPane` по имени. Они резолвят `workspace-host`
через capability query. По умолчанию это `scope: "global"`; если в системе
появятся несколько workspace-like hosts, caller должен уточнить query через
`room`, `preferPluginId` или `preferInstanceId`.

Нельзя строить кооперацию через глубокое доставание дочерних компонентов.

Нельзя оставлять алиасы, мертвый compatibility-код и локально удобные обходы,
которые закрепляют старую жесткость runtime.

Нельзя смешивать визуальную привязку popup/menu с доменным владением компонентом.
Popup может быть прикреплен к UI-элементу для позиционирования, но это не делает
этот UI-элемент владельцем popup в component/runtime иерархии.

## Текущий фокус

Сейчас приоритет такой:
- считать runtime identity/config foundation закрытым по текущему audit:
  `pluginId`, `instanceId`, layout `runtime.instanceId`, repeated component
  instances и canonical `meta.target` уже являются базовым contract
- rooms/routing, causality и record/replay room filtering считать foundation
  закрытым; новые изменения здесь должны быть regression/use-case guards, а не
  новым fallback-форматом маршрутизации
- component command replay foundation закрыт для текущего базового набора:
  `TabbedPane`, `Palettes`, `Instruments`, `List`, `Tree`, `Table`,
  `SplitPane`, `ModalDialog`, `HtmlSurface`, `HtmlSelectionInspector`;
  `Frame` operation notices являются
  transient и не попадают в macro record/replay
- component authoring API считать достаточным для разработки своих компонентов:
  root/model/UI boundaries, runtime command/fact helpers, role target lookup,
  data-role template helper, direct-child runtime target lookup,
  renderer/editor hooks, DnD Program hooks, value component helpers
  (`ComponentValueSupport`) и executable reference уже являются базовым
  contract; новые helper-ы должны появляться от конкретного component или
  product scenario
- продолжать конфигурируемое дерево полезных компонентов из `examples/env` через
  `layout.children`, theme templates и component public API, не возвращая
  старые top-level identity fallback-и
- product shell не должен быть hardcoded редакторским workbench-ом: альтернативный
  layout может собрать `Frame` без `MenuBar`, с `SplitPane`, несколькими
  независимыми `TabbedPane` и inspector panels через тот же `layout.children`
- desktop markdown/Monaco reference-срез считать baseline-ом поверх
  `ExternalPluginHost` lifecycle context: `npm run smoke:markdown` закрепляет
  `TabbedPane -> EditorShell -> ExternalPluginHost -> Monaco wrapper`,
  multi-instance routing, ownerContext resource update и save-request command;
  реальные изменения дальше должны идти от desktop app integration, при этом
  React/Monaco не должны становиться hardcoded core dependency
- DnD вести отдельным контрактом (`docs/dnd-contract.md`), не смешивая pointer
  noise с plugin runtime/replay; author-facing recipes и
  `createDndTemplateDiagnostics(component)` являются первым входом перед
  отладкой `DragEngine`
