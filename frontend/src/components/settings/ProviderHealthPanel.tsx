import { CheckCircle2, Circle, HeartPulse } from 'lucide-react'
import { useSettingsStore } from '../../stores/settingsStore'
import { useSessionStore } from '../../stores/sessionStore'
import { useUIStore } from '../../stores/uiStore'
import { buildProviderConnectConfig, isProviderConfigured } from '../../utils/providerConfig'
import { getProviderName } from '../../utils/providerI18n'

type Pick = (zh: string, en: string, ko: string) => string

export function ProviderHealthPanel() {
  const { t, language } = useUIStore()
  const { settings, availableProviders } = useSettingsStore()
  const recordingState = useSessionStore((s) => s.recordingState)
  const connectionHealth = useSessionStore((s) => s.connectionHealth)
  const pick: Pick = (zh, en, ko) => (language === 'ko' ? ko : language === 'zh' ? zh : en)

  const currentVendor = settings.currentVendor || 'soniox'
  const currentProvider = availableProviders.find((p) => p.id === currentVendor)
  const configuredCount = availableProviders.filter((provider) => (
    isProviderConfigured(
      provider,
      buildProviderConnectConfig(provider, settings.providerConfigs?.[provider.id], settings),
    )
  )).length

  const healthLabel = connectionHealth === 'reconnecting'
    ? pick('重连中', 'Reconnecting', '재연결 중')
    : connectionHealth === 'degraded'
      ? pick('连接不稳定', 'Degraded', '연결 불안정')
      : pick('正常', 'Healthy', '정상')

  return (
    <div className="space-y-3">
      {configuredCount === 0 && (
        <section className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">{pick('首次配置', 'First-time setup', '첫 설정')}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {pick('三步开始使用 DeLive', 'Three steps to start DeLive', '세 단계로 DeLive 시작하기')}
            </p>
          </div>
          <ol className="space-y-2 text-sm">
            {[
              [
                pick('选择 ASR Provider', 'Choose an ASR provider', 'ASR 제공자 선택'),
                pick('在下方选择适合你的语音识别服务', 'Pick the speech recognition service below', '아래에서 음성 인식 서비스를 선택하세요'),
              ],
              [
                pick('填写配置并测试连接', 'Fill in credentials and test', '설정을 입력하고 연결 테스트'),
                pick('保存 API Key 后点击“测试连接”', 'Save the API key then use “Test connection”', 'API 키를 저장한 뒤 “연결 테스트”를 누르세요'),
              ],
              [
                pick('开始录制', 'Start recording', '녹음 시작'),
                pick('回到录制页，点击开始录制即可使用', 'Return to the recording page and start', '녹음 페이지로 돌아가 시작하세요'),
              ],
            ].map(([title, description], index) => (
              <li key={title} className="flex gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                  {index + 1}
                </span>
                <span>
                  <span className="block font-medium text-foreground">{title}</span>
                  <span className="block text-xs text-muted-foreground">{description}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="workspace-panel-muted p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">{pick('Provider 健康', 'Provider health', 'Provider 상태')}</h3>
          </div>
          <span className="text-xs text-muted-foreground">
            {pick(`已配置 ${configuredCount}/${availableProviders.length}`, `${configuredCount}/${availableProviders.length} configured`, `${configuredCount}/${availableProviders.length} 구성됨`)}
          </span>
        </div>

        {currentProvider && recordingState === 'recording' && (
          <p className={`text-xs ${connectionHealth === 'healthy' ? 'text-muted-foreground' : 'text-warning'}`}>
            {getProviderName(currentProvider, t)} · {healthLabel}
          </p>
        )}

        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {availableProviders.map((provider) => {
            const configured = isProviderConfigured(
              provider,
              buildProviderConnectConfig(provider, settings.providerConfigs?.[provider.id], settings),
            )
            return (
              <div
                key={provider.id}
                className="flex items-center gap-2 rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5 text-xs"
              >
                {configured
                  ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                  : <Circle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                <span className="min-w-0 flex-1 truncate text-foreground">{getProviderName(provider, t)}</span>
                {provider.id === currentVendor && (
                  <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">
                    {pick('当前', 'Current', '현재')}
                  </span>
                )}
                <span className="shrink-0 text-[10px] text-muted-foreground">
                  {configured ? pick('已配置', 'Configured', '구성됨') : pick('未配置', 'Not configured', '미구성')}
                </span>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
