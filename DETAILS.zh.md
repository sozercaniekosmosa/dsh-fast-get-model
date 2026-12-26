# dsh-fast-get-model — 详细说明

## 插件功能

`dsh-fast-get-model` 为 DeepSeek Harness (DSH) 的输入框添加快速切换模型的功能。将鼠标悬停在自带的模型选择按钮上时，会显示一个横向浮层，列出最近使用过的三个模型（不含当前模型）。点击列表中的模型即可切换当前会话的模型。

## 功能特性

- 在模型选择器上方以横向浮层显示最多三个最近使用的模型（MRU）。
- 列表中不显示当前模型。
- 历史记录全局保存在 `localStorage` 的 `dsh-fast-get-model:history:v1` 键下，最多 20 条。
- 不允许重复：同一个模型（包括带 `Fast` 后缀的变体，例如 `DeepSeek V4.1 Flash 1214` 和 `DeepSeek V4.1 Flash 1214 Fast`）只保留一条记录。再次选择时会删除旧记录，并把新记录放到列表开头。
- 切换到其他模型后，当前模型会自动进入历史记录。
- 浮层绑定到输入框中真实的模型选择按钮，因此在普通会话和新建会话的起始页都可以使用。
- 切换通过共享的客户端服务 `modelDirectories` 完成，因此状态与自带的模型菜单和 `/model` 命令保持同步。
- 在另一个 DSH 标签页中选择模型时，历史记录会通过 `storage` 事件同步。

## 技术细节

- 客户端代码位于 `client.js`，宿主占位入口位于 `index.js`（用于 bundle 的加载器行），bundle 补丁位于 `cordis.patch.yml`。
- 插件在 `conversation.input.left` 插槽注册一个不可见元素，并在 `[data-composer-card]` 内通过 `button[aria-haspopup="menu"] [data-model-id]` 查找选择器按钮。DOM 变化时通过 `MutationObserver` 重新绑定。
- 浮层通过 `ReactDOM.createPortal` 渲染到 `document.body`，显示在按钮上方（空间不足时显示在下方），并根据窗口宽度限制位置。
- 隐藏带有 160 毫秒延迟，方便将鼠标移到浮层上并点击模型；点击选择器按钮本身、滚动或调整窗口大小时会立即隐藏浮层。
- 切换过程中浮层内的按钮会被禁用；切换错误会直接在浮层中显示。
- 插件没有第三方依赖。

## 安装

需要先安装 DeepSeek Harness (DSH)，并确保 `dsh` 命令在 `PATH` 中可用：

```sh
dsh --version
```

在仓库根目录下安装到 `web` 配置：

```sh
dsh plugin --profile web add ./
```

安装完成后请重启 DSH；如果宿主已经加载了该插件，则刷新界面即可。

## 卸载与清除历史

使用 DSH 的标准方式从配置中移除插件并重启 DSH。如需清除模型历史，请在浏览器/DSH 窗口的 `localStorage` 中删除 `dsh-fast-get-model:history:v1` 键。

## 更新记录

参见 [CHANGES.md](https://github.com/sozercaniekosmosa/dsh-fast-get-model/blob/main/CHANGES.md)。
