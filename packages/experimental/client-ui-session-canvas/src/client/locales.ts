/** Localized session canvas panel, delivery, and status copy (PRD COPY-32–COPY-48). */
export const NS = 'sessionCanvas'

/** Chinese session canvas copy. */
export const zh = {
  'panel': '画布',
  'title': '画布',
  'empty': '没有可显示的会话',
  'deliver': '投递到其他会话',
  'noLastResponse': '当前回合还没有最后响应',
  'picking.hint': '点另一个会话窗口作为目标',
  'picking.cancel': '取消选择',
  'confirm.title': '把最后响应交给这个会话',
  'confirm.body.idle': '将把「{source}」当前回合的最后响应交给「{target}」执行。来源会话内容保持不变。',
  'confirm.body.busy': '将把「{source}」当前回合的最后响应交给「{target}」排队执行。来源会话内容保持不变。',
  'confirm.start': '开始执行',
  'confirm.cancel': '取消',
  'delivering': '正在把最后响应交给「{target}」…',
  'failed': '没能把最后响应交给「{target}」',
  'retry': '重新投递',
  'queued': '已排队',
  'delivery.prefix': '来自会话「{source}」',
  'ungrouped': '未分组',
  'status.running': '进行中',
  'status.failed': '运行出错',
  'status.waitingApproval': '等待审批',
  'status.planReview': '计划待审',
  'status.waitingAnswer': '等待回答',
}

/** English session canvas copy. */
export const en: Record<keyof typeof zh, string> = {
  'panel': 'Canvas',
  'title': 'Canvas',
  'empty': 'No sessions to show',
  'deliver': 'Deliver to another session',
  'noLastResponse': 'This turn has no final response yet',
  'picking.hint': 'Click another session window as the target',
  'picking.cancel': 'Cancel selection',
  'confirm.title': 'Hand the final response to this session',
  'confirm.body.idle': 'The final response from “{source}” will run in “{target}”. The source session stays unchanged.',
  'confirm.body.busy': 'The final response from “{source}” will be queued for “{target}”. The source session stays unchanged.',
  'confirm.start': 'Start',
  'confirm.cancel': 'Cancel',
  'delivering': 'Handing the final response to “{target}”…',
  'failed': 'Could not hand the final response to “{target}”',
  'retry': 'Deliver again',
  'queued': 'Queued',
  'delivery.prefix': 'From session “{source}”',
  'ungrouped': 'Ungrouped',
  'status.running': 'Running',
  'status.failed': 'Run failed',
  'status.waitingApproval': 'Waiting for approval',
  'status.planReview': 'Plan awaiting review',
  'status.waitingAnswer': 'Waiting for answer',
}

/** Japanese session canvas copy. */
export const ja: Record<keyof typeof zh, string> = {
  'panel': 'キャンバス',
  'title': 'キャンバス',
  'empty': '表示できるセッションがありません',
  'deliver': '別のセッションに渡す',
  'noLastResponse': 'このターンにはまだ最終応答がありません',
  'picking.hint': '別のセッションウィンドウを目標としてクリック',
  'picking.cancel': '選択をキャンセル',
  'confirm.title': '最終応答をこのセッションに渡す',
  'confirm.body.idle': '「{source}」の最終応答を「{target}」で実行します。元のセッションは変わりません。',
  'confirm.body.busy': '「{source}」の最終応答を「{target}」にキューします。元のセッションは変わりません。',
  'confirm.start': '開始',
  'confirm.cancel': 'キャンセル',
  'delivering': '最終応答を「{target}」に渡しています…',
  'failed': '最終応答を「{target}」に渡せませんでした',
  'retry': '再送する',
  'queued': 'キュー済み',
  'delivery.prefix': 'セッション「{source}」から',
  'ungrouped': '未分類',
  'status.running': '実行中',
  'status.failed': '実行エラー',
  'status.waitingApproval': '承認待ち',
  'status.planReview': '計画レビュー待ち',
  'status.waitingAnswer': '回答待ち',
}

/** Spanish session canvas copy. */
export const es: Record<keyof typeof zh, string> = { ...en }
/** French session canvas copy. */
export const fr: Record<keyof typeof zh, string> = { ...en }
/** German session canvas copy. */
export const de: Record<keyof typeof zh, string> = { ...en }
/** Russian session canvas copy. */
export const ru: Record<keyof typeof zh, string> = { ...en }
/** Portuguese session canvas copy. */
export const pt: Record<keyof typeof zh, string> = { ...en }

/** Dictionary key of the session canvas locale namespace. */
export type SessionCanvasKey = keyof typeof zh
