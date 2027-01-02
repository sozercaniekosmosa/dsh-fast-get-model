# dsh-fast-get-model

**版本：0.2.3**

**DSH：`>=0.3.0-rc.1 <0.4.0`**（已在 `0.3.0-rc.5` 上测试；见 `package.json` 中的 `engines.dsh` 与 `dsh.compatibility`）。

[Русский](README.md) | **中文** | [English](README.en.md)

DeepSeek Harness 插件：将鼠标悬停在编辑器输入框的模型选择器上时，会显示一个横向浮层，列出最近选择的三个模型（不含当前模型）。点击某个模型即可立即切换当前会话的模型。

在输入框中双击自带的访问级别选择器，即可在当前会话的 `danger-full-access` 与上一次普通模式之间切换，
无需额外确认对话框。普通单击仍会打开访问级别菜单，可在其中选择其他模式。

## 功能

- **快速选择模型：**将鼠标悬停在模型选择器上，点击最近使用的三个模型之一即可切换。
- **访问级别：**双击选择器可开启/关闭完全权限；单击打开菜单。

详细说明、更新记录与技术细节：
[中文](https://github.com/sozercaniekosmosa/dsh-fast-get-model/blob/main/DETAILS.zh.md)。

## 安装

请先安装 DeepSeek Harness (DSH) `>=0.3.0-rc.1 <0.4.0`（已在 `0.3.0-rc.5` 上测试），并确认 `dsh` 命令在 `PATH` 中可用：

```sh
dsh --version
```

然后在仓库根目录下将插件安装到所需配置（例如 `web`）：

```sh
dsh plugin --profile web add ./
```

安装完成后请重启 DSH（如果宿主已经加载了该插件，则刷新界面即可）。

## 截图

![模型选择器上方显示最近三个模型的浮层](https://raw.githubusercontent.com/sozercaniekosmosa/dsh-fast-get-model/main/assets/screenshot-2-tooltip-hover.png)
