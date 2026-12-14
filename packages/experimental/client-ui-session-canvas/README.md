---
description: "Optional Web session canvas: workspace-grouped live session windows and deliver the last assistant response to another session."
kind: "package-bundle"
---

# @deepseek-ai/dsh-client-ui-session-canvas

English | [中文](README.zh.md)

## Summary

Adds a **Canvas** entry to the Web sidebar. The main panel shows one live window per visible session, grouped like the session list, and can hand the current turn’s final assistant response to another session with a `来自会话「…」` / `From session “…”` prefix. Default profiles do not install this plugin.

## Table of Contents

- [Use this package](#use-this-package)
- [Observe the plugin](#observe-the-plugin)
- [Understand the implementation](#understand-the-implementation)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)

-----

<a id="use-this-package"></a>
## Use this package

### Install into a Web profile

From a built / linked checkout (after `pnpm install` and a Client build that includes this package):

```sh
pnpm dsh plugin --profile web add @deepseek-ai/dsh-client-ui-session-canvas
```

The [patch](cordis.patch.yml) inserts `ui-session-canvas` after the shipped Web layers. Remove with:

```sh
pnpm dsh plugin --profile web remove @deepseek-ai/dsh-client-ui-session-canvas
```

### One-shot overlay (no durable profile change)

When developing from source, pass the patch as an overlay:

```sh
pnpm dsh web --patch packages/experimental/client-ui-session-canvas/cordis.patch.yml
```

Or, after `pnpm run build:artifacts` / `make web`, the same `--patch` path works with `pnpm run start:web` / `pnpm dsh --profile web` as documented for other experimental Client plugins.

### Local path install

```sh
pnpm dsh plugin --profile web add file:packages/experimental/client-ui-session-canvas
```

-----

<a id="observe-the-plugin"></a>
## Observe the plugin

1. Start Web with the plugin installed or `--patch` as above (needs a normal Web Host + `DEEPSEEK_API_KEY` for real turns).
2. Confirm the sidebar shows **Canvas** / **画布** and does **not** add a second **Session** entry.
3. Open Canvas: each visible (non-subagent, non-side, non-default-archived) session appears as a window under its workspace; bodies scroll inside a fixed max height.
4. On a window whose turn has a final assistant reply, use **Deliver to another session**, click a target window, confirm. Idle targets run; busy targets queue. Open the target session to see the prefixed user message.
5. Click a window title to return to the conversation main panel on that session.

Business cases: `mai-specs/999-conversation-replay-eval/test/TEST_PLAN.md` (TC-10–TC-19).

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

Host `apply` is empty. The Client half registers locale, `main` key `session-canvas`, `sidebar.panellist` (order 25), and child `session-canvas.window`. Windows `retain` with `source: 'sessionCanvas'` and `facets: { conversation: true }`, then render `conversation.content` `variant: 'embedded'`. Delivery always calls `session.prompt(..., 'queue')` with the localized prefix. Grouping is implemented in `project-groups.ts` (does not import `ui-workspace` `tree.ts`).

</details>

-----

<a id="model-experience"></a>
## Model Experience

Delivery writes an ordinary user message into the target Session (Host `source.kind: 'user'`) with a human-readable source prefix. The plugin registers no tool, prompt section, or other model-facing surface.

-----

<a id="known-limitations-and-deferred-work"></a>
## Known Limitations and Deferred Work

- Viewports narrower than 768px are unsupported (panel `min-width: 768px`).
- No window-count cap; many simultaneous retains can use substantial memory.
- v1 orders windows by recency inside each workspace; sidebar manual order is not read from the private browser preference store yet.
