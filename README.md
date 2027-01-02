# dsh-fast-get-model

**Версия: 0.2.3**

**DSH: `>=0.3.0-rc.1 <0.4.0`** (проверено на `0.3.0-rc.5`; см. `engines.dsh` и `dsh.compatibility` в `package.json`).

**Русский** | [中文](README.zh.md) | [English](README.en.md)

Плагин для DeepSeek Harness: при наведении на селектор модели в композере во
всплывающем тултипе показывается горизонтальный список из трёх последних
выбранных моделей (кроме текущей). Клик по модели сразу переключает сессию на неё.

Двойной клик по штатному селектору уровня доступа в композере переключает
`danger-full-access` и обратно в последний обычный режим без диалога
подтверждения. Обычный клик по-прежнему открывает меню: в нём можно выбрать
другой режим.

## Возможности

- **Быстрый выбор модели:** наведите курсор на селектор модели и кликните одну из трёх последних моделей.
- **Уровень доступа:** двойной клик по селектору включает/выключает полный доступ; обычный клик открывает меню.

Подробное описание, история изменений и технические детали:
[Русский](https://github.com/sozercaniekosmosa/dsh-fast-get-model/blob/main/DETAILS.md).

## Установка

Сначала установите DeepSeek Harness (DSH) версии `>=0.3.0-rc.1 <0.4.0`
(проверено на `0.3.0-rc.5`) и убедитесь, что команда `dsh` доступна в `PATH`:

```sh
dsh --version
```

Затем из корня репозитория установите плагин в нужный профиль, например `web`:

```sh
dsh plugin --profile web add ./
```

После установки перезапустите DSH (или обновите интерфейс, если плагин уже
загружен хостом).

## Скриншот

![Тултип с тремя последними моделями над селектором модели](https://raw.githubusercontent.com/sozercaniekosmosa/dsh-fast-get-model/main/assets/screenshot-2-tooltip-hover.png)

## 中文

DeepSeek Harness 插件：将鼠标悬停在编辑器输入框的模型选择器上时，会显示一个横向浮层，列出最近选择的三个模型（不含当前模型）。点击某个模型即可立即切换当前会话的模型。

## 功能

- **快速选择模型：**将鼠标悬停在模型选择器上，点击最近使用的三个模型之一即可切换。
- **访问级别：**双击选择器可开启/关闭完全权限；单击打开菜单。

详细说明与更新记录：[中文](https://github.com/sozercaniekosmosa/dsh-fast-get-model/blob/main/DETAILS.zh.md)。

## English

A DeepSeek Harness plugin: hovering over the composer's model selector shows a horizontal tooltip with the three most recently selected models (excluding the current one). Clicking a model immediately switches the session to it.

## Features

- **Quick model selection:** hover over the model selector and click one of the three most recent models.
- **Access level:** double-click the selector to toggle Full access on/off; a single click opens the menu.

Detailed notes: [English](https://github.com/sozercaniekosmosa/dsh-fast-get-model/blob/main/DETAILS.en.md).
