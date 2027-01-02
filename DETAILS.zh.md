# dsh-fast-get-model — 详细说明

## 插件功能

`dsh-fast-get-model` 为 DeepSeek Harness (DSH) 的输入框添加快速切换模型的功能。将鼠标悬停在自带的模型选择按钮上时，会显示一个横向浮层，列出最近使用过的三个模型（不含当前模型）。点击列表中的模型即可切换当前会话的模型。

双击自带的访问级别选择器，即可在当前会话的 `danger-full-access` 与上一次普通模式之间切换，无需单独确认对话框。普通单击仍保留宿主原有行为：打开菜单，并可在其中选择其他访问级别。

## 功能特性

- 在模型选择器上方以横向浮层显示最多三个最近使用的模型（MRU）。
- 列表中不显示当前模型。
- 历史记录全局保存在 `localStorage` 的 `dsh-fast-get-model:history:v1` 键下，最多 20 条。
- 不允许重复：同一个模型（包括带 `Fast` 后缀的变体，例如 `DeepSeek V4.1 Flash 1214` 和 `DeepSeek V4.1 Flash 1214 Fast`）只保留一条记录。再次选择时会删除旧记录，并把新记录放到列表开头。
- 切换到其他模型后，当前模型会自动进入历史记录。
- 浮层绑定到输入框中真实的模型选择按钮，因此在普通会话和新建会话的起始页都可以使用。
- 切换通过共享的客户端服务 `modelDirectories` 完成，因此状态与自带的模型菜单和 `/model` 命令保持同步。
- 在另一个 DSH 标签页中选择模型时，历史记录会通过 `storage` 事件同步。
- 双击自带的访问级别选择器会切换到 `danger-full-access`，无需在菜单中选择项目或经过确认对话框。
- 已启用完全权限时再次双击，会恢复该会话上一次的普通模式；如果无法得知上一次的值（例如在该标签页首次打开会话时已经处于完全权限），则使用宿主机目录中的普通默认模式。
- 普通单击仍会打开自带的访问级别菜单，可在其中选择任意模式。选择器不会被锁定或替换。
- 悬停在选择器上时，其原生提示会追加“双击可启用完全权限”；处于完全权限时则追加“双击可退出完全权限”（保存宿主原有说明）。
- 双击通过 800 毫秒内、相距不超过 10 像素的两次普通单击来识别。即使浏览器未生成原生 `dblclick` 事件也能工作，并且不受 React 替换自带按钮的影响。切换失败时会显示包含错误代码和错误信息的浮动提示。

## 技术细节

- 客户端代码位于 `client.js`，宿主占位入口位于 `index.js`（用于 bundle 的加载器行），bundle 补丁位于 `cordis.patch.yml`。
- 插件在 `conversation.input.left` 插槽注册一个元素，其中包含两个不可见锚点：一个用于模型浮层，另一个用于访问输入框。插件在 `[data-composer-card]` 内分别通过 `button[aria-haspopup="menu"] [data-model-id]` 查找模型选择按钮、通过 `[data-slot="conversation.input.permission"] button` 查找访问级别按钮；提示与模型浮层所用的绑定会在 DOM 变化时由 `MutationObserver` 刷新。
- 快捷键由 `document` 捕获阶段的委托 `click` 监听器处理：它检查两次主键单击是否都落在同一个输入框的访问级别按钮上，并比较两次单击的时间和坐标。插件通过标准 `useProjection` 钩子读取会话的 `permissions` 投影，并记住成功 `/permission` 命令确认的预设（`sessionStorage` 键 `dsh-fast-get-model:permission-commanded:v1:<id>`）：在种子会话中，客户端投影可能滞后于宿主、仍显示种子预设，而命令确认的预设在投影自行变化之前视为当前值，避免每次双击重复发送同一命令。插件并忽略非主按钮、修饰键、键盘激活、宿主自身的 `disabled` 状态和正在执行的切换请求。自带单击处理不会被拦截：第一次单击打开菜单，第二次关闭菜单，随后由插件执行切换。
- 切换通过 `sessions` 服务执行 `/permission <preset>` 命令，与自带输入框走同一路径，但不经过宿主的确认对话框。启用完全权限时使用 `danger-full-access`；退出时恢复该会话上一次的普通预设。插件以会话 ID 为键将其保存在 `sessionStorage` 中（存储不可用时退回模块内存），因此该记录可跨会话切换和标签页重新加载保留。恢复前会依据当前 `permissionPresets` 目录校验该预设；如果已不存在或不再提供，则使用目录中的普通 `defaultPreset`，目录不可用时回退到 `workspace-write`。派生值 `custom` 和实验性的 `auto` 不会被选作恢复目标。
- 如果在命令发送前访问模式已经发生变化（例如插件正在读取目录），待处理的切换会被取消，不会覆盖用户更新的选择。
- 插件会在按钮的 `title` 属性后追加双击提示，同时保留宿主原有文本。完全权限状态下显示退出提示；若 React 覆盖了 `title`，`MutationObserver` 会重新应用当前提示。
- 切换失败时会在访问级别按钮上方显示浮动提示；滚动页面或调整窗口大小会将其关闭。
- 浮层通过 `ReactDOM.createPortal` 渲染到 `document.body`，显示在按钮上方（空间不足时显示在下方），并根据窗口宽度限制位置。
- 隐藏带有 160 毫秒延迟，方便将鼠标移到浮层上并点击模型；点击选择器按钮本身、滚动或调整窗口大小时会立即隐藏浮层。
- 切换过程中浮层内的按钮会被禁用；切换错误会直接在浮层中显示。
- 插件没有第三方依赖。

## 安装

需要先安装 DeepSeek Harness (DSH) `>=0.3.0-rc.1 <0.4.0`（已在 `0.3.0-rc.5` 上测试；范围见 `package.json` 中的 `engines.dsh` 与 `dsh.compatibility.dsh`），并确保 `dsh` 命令在 `PATH` 中可用：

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
