import { useState } from 'react'
import { Webhook } from 'lucide-react'
import { useSettingsStore } from '../../stores/settingsStore'
import { useUIStore } from '../../stores/uiStore'
import { Switch } from '../ui'
import { dispatchSessionWebhook } from '../../utils/sessionWebhook'
import type { TranscriptSession } from '../../types'

export function WebhookPanel() {
  const { t, language } = useUIStore()
  const { settings, updateSettings } = useSettingsStore()
  const [testResult, setTestResult] = useState<string>('')
  const pick = (zh: string, en: string, ko: string) => (language === 'ko' ? ko : language === 'zh' ? zh : en)
  const webhook = settings.webhook || { enabled: false, url: '' }

  const patch = (value: Partial<typeof webhook>) => updateSettings({ webhook: { ...webhook, ...value } })

  const handleTest = async () => {
    const sample = {
      id: 'webhook-test',
      title: 'DeLive webhook test',
      date: new Date().toISOString().slice(0, 10),
      time: new Date().toTimeString().slice(0, 5),
      transcript: 'This is a DeLive webhook test event.',
      postProcess: { summary: 'Webhook test' },
    } as TranscriptSession
    setTestResult(pick('发送中...', 'Sending...', '전송 중...'))
    const ok = await dispatchSessionWebhook(sample, { ...settings, webhook: { ...webhook, enabled: true } })
    setTestResult(ok
      ? pick('测试事件已发送', 'Test event sent', '테스트 이벤트 전송됨')
      : pick('发送失败，请检查 URL / 网络', 'Send failed. Check URL / network', '전송 실패. URL/네트워크 확인'))
  }

  return (
    <section className="workspace-panel-muted p-4 space-y-3">
      <label className="text-sm font-medium leading-none flex items-center gap-2">
        <Webhook className="w-3.5 h-3.5 text-muted-foreground" />
        {pick('会话完成 Webhook', 'Session completion webhook', '세션 완료 웹훅')}
      </label>
      <p className="text-xs text-muted-foreground">
        {pick('录制结束后向指定 URL POST 会话 JSON，用于自动化集成。', 'POST a session JSON payload to a URL after recording ends for automation.', '녹음이 끝난 뒤 세션 JSON을 URL로 POST해 자동화에 사용합니다.')}
      </p>
      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
        <p className="text-sm font-medium">{t.settings.openApiEnable}</p>
        <Switch
          checked={!!webhook.enabled}
          onChange={(enabled) => patch({ enabled })}
          aria-label={pick('启用 Webhook', 'Enable webhook', '웹훅 사용')}
        />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="url"
          value={webhook.url || ''}
          onChange={(event) => patch({ url: event.target.value })}
          placeholder="https://example.com/delive-webhook"
          className="flex h-10 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        />
        <button
          type="button"
          onClick={() => void handleTest()}
          disabled={!webhook.url?.trim()}
          className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
        >
          {pick('发送测试事件', 'Send test event', '테스트 이벤트 보내기')}
        </button>
      </div>
      {testResult && <p className="text-xs text-muted-foreground">{testResult}</p>}
    </section>
  )
}
