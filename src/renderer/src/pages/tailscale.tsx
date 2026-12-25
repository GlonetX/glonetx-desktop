import React, { useState } from 'react'
import { Button } from '@heroui/react'
import { useNavigate } from 'react-router-dom'
import BasePage from '@renderer/components/base/base-page'
import SettingCard from '@renderer/components/base/base-setting-card'
import SettingItem from '@renderer/components/base/base-setting-item'
import { restartCore } from '@renderer/utils/ipc'

const TAILSCALE_TEMPLATE = `proxies:
  - name: tailscale
    type: tailscale
    hostname: glonetx-desktop
    # auth-key: tskey-auth-...
    # control-url: https://controlplane.tailscale.com
    accept-routes: true
    # exit-node: auto:any
    # exit-node-allow-lan-access: true
`

const Tailscale: React.FC = () => {
  const navigate = useNavigate()
  const [restarting, setRestarting] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleRestartCore = async (): Promise<void> => {
    setRestarting(true)
    try {
      await restartCore()
    } catch (error) {
      alert(error)
    } finally {
      setRestarting(false)
    }
  }

  const handleCopyTemplate = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(TAILSCALE_TEMPLATE)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch (error) {
      alert(error)
    }
  }

  return (
    <BasePage title="Tailscale">
      <SettingCard>
        <SettingItem title="内核状态与重试" divider>
          <Button
            size="sm"
            variant="primary"
            isPending={restarting}
            onPress={() => {
              void handleRestartCore()
            }}
          >
            重启内核
          </Button>
        </SettingItem>
        <SettingItem title="查看 Tailscale 登录与运行日志" divider>
          <Button size="sm" variant="secondary" onPress={() => navigate('/logs')}>
            打开日志
          </Button>
        </SettingItem>
        <SettingItem title="通过覆写配置 Tailscale 出站">
          <Button size="sm" variant="secondary" onPress={() => navigate('/override')}>
            打开覆写
          </Button>
        </SettingItem>
      </SettingCard>

      <SettingCard>
        <SettingItem title="Tailscale 出站配置模板" divider>
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              void handleCopyTemplate()
            }}
          >
            {copied ? '已复制' : '复制模板'}
          </Button>
        </SettingItem>
        <pre className="p-3 text-xs font-mono bg-content2 rounded-medium overflow-x-auto select-text">
          {TAILSCALE_TEMPLATE}
        </pre>
      </SettingCard>
    </BasePage>
  )
}

export default Tailscale
