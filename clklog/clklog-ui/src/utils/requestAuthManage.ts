import { createBizService, wrapService } from '@/utils/http'
import { isProjectSwitching } from '@/utils/project-switching'

const service = createBizService({
  // 删减版账号接口走 manage，与 clklog-v2 的 requestManage 一致
  channel: 'manage',
  onHttpError() {
    return isProjectSwitching()
  },
})

export default wrapService(service)
