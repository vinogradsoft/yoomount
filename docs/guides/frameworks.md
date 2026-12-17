# Yoomount в JavaScript, React и Vue

В приложении уже есть навигация, шапка и страница проекта. Отдайте редактору один пустой блок. Страница решает, когда его показать и убрать. Yoomount отвечает за вкладки, панели и сообщения внутри блока.

## Подготовьте контейнер

Установите [собранный пакет](../getting-started.md) в приложение. В примерах ниже сборщик понимает импорт CSS. Положите рядом файл [layout.json](../../tests/fixtures/hosts/layout.json) с двумя вкладками и задайте высоту контейнера.

```css
.editor { height: 360px; min-width: 0; }
```

## Верните функцию закрытия сразу

`app.mount` возвращает промис. Пока загружается конфигурация, пользователь может уйти с экрана. Поэтому [connectEditor](../../tests/fixtures/hosts/connect.js) сразу возвращает функцию закрытия. Если окно успело открыться, она вызовет `destroy()`. Если ответ придёт позже, обработчик закроет опоздавший экземпляр. Запущенный сетевой запрос при этом может завершиться.

```js
import {app} from "yoomount";
import "yoomount/yoomount.css";

export function connectEditor(host, source) {
    let closed = false;
    let editor;

    app.mount(host, source)
        .then(instance => {
            if (closed) instance.destroy();
            else editor = instance;
        })
        .catch(error => {
            if (!closed) host.textContent = error.message;
        });

    return () => {
        closed = true;
        editor?.destroy();
    };
}
```

Положите эту функцию в `connect.js`. Передайте вторым аргументом объект настроек или источник из `app.createYoomountApp().createUrlProvider({url: "./layout.json"})`. Ниже используем обычный импорт JSON.

## Обычный JavaScript

Для страницы с `<div id="editor" class="editor"></div>` и кнопкой `<button id="close">Закрыть</button>` хватит двух вызовов.

```js
import {connectEditor} from "./connect.js";
import source from "./layout.json";

const close = connectEditor(document.querySelector("#editor"), source);
document.querySelector("#close").onclick = close;
```

После закрытия можно снова вызвать `connectEditor`. Чтобы запомнить открытый документ, сохраните [снимок окна](embedding.md) перед `destroy()`.

## React

`useEffect` запускает редактор после вставки элемента. React вызовет возвращённую функцию перед повторным запуском эффекта и при удалении компонента. Передавайте стабильный объект `source`. Если собирать его заново при каждой отрисовке, редактор тоже будет создаваться заново.

```jsx
import {useEffect, useRef} from "react";
import {connectEditor} from "./connect.js";
import source from "./layout.json";

export default function Editor() {
    const host = useRef(null);
    useEffect(() => connectEditor(host.current, source), [source]);
    return <div ref={host} className="editor" />;
}
```

В [тестовом проекте React](../../tests/fixtures/hosts/react/main.js) включён `StrictMode`. Даже если первый запуск ещё не завершился к моменту очистки, на странице остаётся один редактор.

## Vue

В `onMounted` уже доступна ссылка на контейнер. Закройте окно в `onBeforeUnmount`, пока элемент ещё находится в документе.

```vue
<script setup>
import {onBeforeUnmount, onMounted, ref} from "vue";
import {connectEditor} from "./connect.js";
import source from "./layout.json";

const host = ref(null);
let close;
onMounted(() => { close = connectEditor(host.value, source); });
onBeforeUnmount(() => close?.());
</script>

<template>
    <div ref="host" class="editor"></div>
</template>
```

В [проекте Vue](../../tests/fixtures/hosts/vue/main.js) тот же компонент записан через `h`, чтобы запускать его без компилятора шаблонов. Хранить весь объект редактора в реактивном состоянии не требуется.

## Проверьте переходы между страницами

В корне Yoomount выполните `npm run test:hosts`. Скрипт упакует библиотеку и установит архив в три временных проекта. В каждом Chrome закроет окно во время загрузки JSON, затем несколько раз откроет редактор, переключит вкладку и закроет окно. Проверка отслеживает число редакторов и работающих Worker.

В своём приложении проверьте тот же сценарий при медленной сети. Если видите два редактора, проверьте очистку эффекта. Если блок пуст, посмотрите высоту контейнера, путь к CSS и ответ на запрос конфигурации.

[Две независимые книжки](embedding.md) · [Очередь в Worker](queue.md) · [Сохранение состояния](state.md)
