# 原型基线

静态原型放在 `mai-specs/<feature>/spec/prototype/index.html`。引用：

```html
<link rel="stylesheet" href="../../../_ui/base.css">
```

单文件外发时内联 `base.css`。

已核验来源：`packages/client/web/src/base.css` 字体栈；`packages/client/ui-theme/src/styles/design-platform.css` 的 `--dsw-static-neutral-bluish-1000`、`--dsw-alias-button-primary-fill`、`--dsw-alias-border-l2`、`--dsw-static-deepseek-500`；插件页栏宽 960px、顶距 28px 来自 `packages/client/ui-plugin-manager/src/client/PluginManagerPage.module.css`。无系统截图。原型未在浏览器中点击。

页面栏：

```html
<main class="page">
  <h1>页面标题</h1>
</main>
```

状态栏与业务页分离，贴在页面顶部：

```html
<div class="proto-bar">
  <span>静态演示，未接通模型</span>
  <button type="button" aria-pressed="true">可提交</button>
</div>
```

主按钮近黑底白字。标题和字段名能说明的内容不另写介绍。回合指用户可见的对话回合锚点。展示模型指该对话当前展示的模型。
